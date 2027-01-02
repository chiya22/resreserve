import { describe, expect, it } from "vitest";

import type { ReservationWithTable } from "@/types";

import {
  shouldSyncReservationToGoogleCalendar,
  toGoogleCalendarEvent,
  toGoogleCalendarEventId,
} from "./reservation-event";

const reservation = {
  id: "123E4567-e89b-12d3-a456-426614174000",
  customer_name: "田中様",
  customer_phone: "090-0000-0000",
  party_size: 4,
  seating_style: "seated",
  status: "confirmed",
  start_at: "2027-01-10T18:00:00+09:00",
  end_at: "2027-01-10T20:00:00+09:00",
  notes: null,
  table: null,
  reservation_categories: { label: "メイン" },
} as unknown as ReservationWithTable;

describe("toGoogleCalendarEventId", () => {
  it("UUID を Google カレンダーで使える予定 ID に変換する", () => {
    const id = toGoogleCalendarEventId(reservation.id);
    expect(id).toBe("123e4567e89b12d3a456426614174000");
    expect(id).toMatch(/^[0-9a-v]{5,1024}$/);
  });
});

describe("shouldSyncReservationToGoogleCalendar", () => {
  it("確定の予約は同期する", () => {
    expect(shouldSyncReservationToGoogleCalendar("confirmed")).toBe(true);
  });

  it("キャンセルと来店なしの予約は同期しない", () => {
    expect(shouldSyncReservationToGoogleCalendar("cancelled")).toBe(false);
    expect(shouldSyncReservationToGoogleCalendar("no_show")).toBe(false);
  });
});

describe("toGoogleCalendarEvent", () => {
  it("タイトル先頭に ◆ を付け、形式・人数・顧客名を続ける", () => {
    expect(toGoogleCalendarEvent(reservation).summary).toBe(
      "◆着席 4名 田中様",
    );
  });

  it("開始・終了時刻を東京のタイムゾーン付きで設定する", () => {
    const event = toGoogleCalendarEvent(reservation);
    expect(event.start).toEqual({
      dateTime: "2027-01-10T09:00:00.000Z",
      timeZone: "Asia/Tokyo",
    });
    expect(event.end.dateTime).toBe("2027-01-10T11:00:00.000Z");
  });

  it("未入力の項目は説明に含めない", () => {
    const { description } = toGoogleCalendarEvent(reservation);
    expect(description).toContain("カテゴリ: メイン");
    expect(description).toContain("電話番号: 090-0000-0000");
    expect(description).not.toContain("備考");
    expect(description).not.toContain("テーブル");
  });
});
