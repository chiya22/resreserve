import { createSign } from "node:crypto";

import type { GoogleCalendarEvent } from "./reservation-event";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const CALENDAR_API_BASE = "https://www.googleapis.com/calendar/v3/calendars";
const SCOPE = "https://www.googleapis.com/auth/calendar.events";
const TOKEN_LIFETIME_SECONDS = 3600;
const TOKEN_REFRESH_MARGIN_MS = 60_000;
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_RETRIES = 3;
const RETRY_BASE_DELAY_MS = 1_000;

type GoogleCalendarConfig = {
  calendarId: string;
  clientEmail: string;
  privateKey: string;
};

let cachedToken: { value: string; expiresAt: number } | null = null;

function getConfig(): GoogleCalendarConfig | null {
  const calendarId = process.env.GOOGLE_CALENDAR_ID?.trim();
  const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
  const privateKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.trim();
  if (!calendarId || !clientEmail || !privateKey) return null;
  return {
    calendarId,
    clientEmail,
    // 環境変数では改行が \n のまま入ることがある
    privateKey: privateKey.replace(/\\n/g, "\n"),
  };
}

export function isGoogleCalendarConfigured(): boolean {
  return getConfig() !== null;
}

function requireConfig(): GoogleCalendarConfig {
  const config = getConfig();
  if (!config) throw new Error("Google カレンダー連携の環境変数が未設定です");
  return config;
}

function encodeJson(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function createAssertion(config: GoogleCalendarConfig): string {
  const iat = Math.floor(Date.now() / 1000);
  const header = encodeJson({ alg: "RS256", typ: "JWT" });
  const claims = encodeJson({
    iss: config.clientEmail,
    scope: SCOPE,
    aud: TOKEN_URL,
    iat,
    exp: iat + TOKEN_LIFETIME_SECONDS,
  });
  const unsigned = `${header}.${claims}`;
  const signature = createSign("RSA-SHA256")
    .update(unsigned)
    .sign(config.privateKey, "base64url");
  return `${unsigned}.${signature}`;
}

async function getAccessToken(config: GoogleCalendarConfig): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now()) {
    return cachedToken.value;
  }

  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: createAssertion(config),
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`Google 認証に失敗しました (${response.status})`);
  }

  const body = (await response.json()) as {
    access_token?: string;
    expires_in?: number;
  };
  if (!body.access_token) {
    throw new Error("Google 認証のアクセストークンを取得できませんでした");
  }
  const lifetimeMs = (body.expires_in ?? TOKEN_LIFETIME_SECONDS) * 1000;
  cachedToken = {
    value: body.access_token,
    expiresAt: Date.now() + lifetimeMs - TOKEN_REFRESH_MARGIN_MS,
  };
  return body.access_token;
}

async function isRetryable(response: Response): Promise<boolean> {
  if (response.status === 429 || response.status >= 500) return true;
  if (response.status !== 403) return false;
  const detail = await response.clone().text();
  return /rateLimitExceeded|userRateLimitExceeded/.test(detail);
}

async function requestEvents(
  method: "POST" | "PUT" | "DELETE",
  eventId: string | undefined,
  body: GoogleCalendarEvent | undefined,
  shouldRetry: boolean,
): Promise<Response> {
  const maxRetries = shouldRetry ? MAX_RETRIES : 0;
  for (let attempt = 0; ; attempt += 1) {
    const response = await sendEventsRequest(method, eventId, body);
    if (attempt >= maxRetries || !(await isRetryable(response))) {
      return response;
    }
    await new Promise((resolve) =>
      setTimeout(resolve, RETRY_BASE_DELAY_MS * 2 ** attempt),
    );
  }
}

async function sendEventsRequest(
  method: "POST" | "PUT" | "DELETE",
  eventId?: string,
  body?: GoogleCalendarEvent,
): Promise<Response> {
  const config = requireConfig();
  const token = await getAccessToken(config);
  const base = `${CALENDAR_API_BASE}/${encodeURIComponent(config.calendarId)}/events`;
  const url = eventId ? `${base}/${encodeURIComponent(eventId)}` : base;

  const response = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (response.status === 401) cachedToken = null;
  return response;
}

async function ensureOk(response: Response, action: string): Promise<void> {
  if (response.ok) return;
  const detail = (await response.text()).slice(0, 300);
  throw new Error(
    `Google カレンダーの${action}に失敗しました (${response.status}): ${detail}`,
  );
}

export async function upsertGoogleCalendarEvent(
  event: GoogleCalendarEvent,
  shouldRetry = false,
): Promise<void> {
  const inserted = await requestEvents("POST", undefined, event, shouldRetry);
  if (inserted.status !== 409) {
    await ensureOk(inserted, "予定作成");
    return;
  }
  // 削除済みの予定も同じ ID が残るため、status: confirmed で上書きして復元する
  await ensureOk(
    await requestEvents("PUT", event.id, event, shouldRetry),
    "予定更新",
  );
}

export async function deleteGoogleCalendarEvent(
  eventId: string,
  shouldRetry = false,
): Promise<void> {
  const response = await requestEvents("DELETE", eventId, undefined, shouldRetry);
  if (response.status === 404 || response.status === 410) return;
  await ensureOk(response, "予定削除");
}
