import { generateKeyPairSync } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { GoogleCalendarEvent } from "./reservation-event";

const { privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});

const event: GoogleCalendarEvent = {
  id: "abc123",
  status: "confirmed",
  summary: "◆着席 2名 田中様",
  description: "",
  start: { dateTime: "2027-01-10T09:00:00.000Z", timeZone: "Asia/Tokyo" },
  end: { dateTime: "2027-01-10T11:00:00.000Z", timeZone: "Asia/Tokyo" },
  extendedProperties: { private: { reservationId: "r1" } },
};

function tokenResponse(): Response {
  return Response.json({ access_token: "token", expires_in: 3600 });
}

async function loadClient() {
  vi.resetModules();
  return import("./client");
}

describe("Google カレンダークライアント", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubEnv("GOOGLE_CALENDAR_ID", "cal@example.com");
    vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_EMAIL", "sa@example.com");
    vi.stubEnv(
      "GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY",
      privateKey.replace(/\n/g, "\\n"),
    );
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("環境変数が欠けていれば未設定と判定する", async () => {
    vi.stubEnv("GOOGLE_CALENDAR_ID", "");
    const { isGoogleCalendarConfigured } = await loadClient();
    expect(isGoogleCalendarConfigured()).toBe(false);
  });

  it("同じ ID の予定が既にあれば更新する", async () => {
    fetchMock
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(new Response(null, { status: 409 }))
      .mockResolvedValueOnce(new Response("{}", { status: 200 }));
    const { upsertGoogleCalendarEvent } = await loadClient();

    await upsertGoogleCalendarEvent(event);

    expect(fetchMock.mock.calls[1]?.[1].method).toBe("POST");
    expect(fetchMock.mock.calls[2]?.[0]).toContain(
      "/cal%40example.com/events/abc123",
    );
    expect(fetchMock.mock.calls[2]?.[1].method).toBe("PUT");
  });

  it("存在しない予定の削除は成功扱いにする", async () => {
    fetchMock
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(new Response(null, { status: 410 }));
    const { deleteGoogleCalendarEvent } = await loadClient();

    await expect(deleteGoogleCalendarEvent("abc123")).resolves.toBeUndefined();
  });

  it("API エラー時は例外を投げる", async () => {
    fetchMock
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(new Response("forbidden", { status: 403 }));
    const { upsertGoogleCalendarEvent } = await loadClient();

    await expect(upsertGoogleCalendarEvent(event)).rejects.toThrow("403");
  });
});
