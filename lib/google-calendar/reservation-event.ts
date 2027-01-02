import { CALENDAR_DISPLAY_TIMEZONE } from "@/lib/calendar/calendar-constants";
import { reservationCategoryLabelsText } from "@/lib/calendar/reservation-category-labels";
import { formatSeatingStyleJa } from "@/lib/reservation/seating-style";
import type { ReservationStatus, ReservationWithTable } from "@/types";

type GoogleCalendarDateTime = {
  dateTime: string;
  timeZone: string;
};

export type GoogleCalendarEvent = {
  id: string;
  status: "confirmed";
  summary: string;
  description: string;
  start: GoogleCalendarDateTime;
  end: GoogleCalendarDateTime;
  extendedProperties: { private: { reservationId: string } };
};

/** Google カレンダーの予定 ID は base32hex のみ許可されるため、UUID からハイフンを除いて使う */
export function toGoogleCalendarEventId(reservationId: string): string {
  return reservationId.replaceAll("-", "").toLowerCase();
}

export function shouldSyncReservationToGoogleCalendar(
  status: ReservationStatus,
): boolean {
  return status !== "cancelled" && status !== "no_show";
}

function toDateTime(iso: string): GoogleCalendarDateTime {
  return {
    dateTime: new Date(iso).toISOString(),
    timeZone: CALENDAR_DISPLAY_TIMEZONE,
  };
}

function buildDescription(row: ReservationWithTable): string {
  const lines = [
    `顧客名: ${row.customer_name}`,
    `人数: ${row.party_size}名`,
    `形式: ${formatSeatingStyleJa(row.seating_style)}`,
    `カテゴリ: ${reservationCategoryLabelsText(row)}`,
  ];
  const phone = row.customer_phone?.trim();
  if (phone) lines.push(`電話番号: ${phone}`);
  if (row.table?.name) lines.push(`テーブル: ${row.table.name}`);
  const notes = row.notes?.trim();
  if (notes) lines.push(`備考: ${notes}`);
  return lines.join("\n");
}

export function toGoogleCalendarEvent(
  row: ReservationWithTable,
): GoogleCalendarEvent {
  const seating = formatSeatingStyleJa(row.seating_style);
  return {
    id: toGoogleCalendarEventId(row.id),
    status: "confirmed",
    summary: `◆${seating} ${row.party_size}名 ${row.customer_name}`,
    description: buildDescription(row),
    start: toDateTime(row.start_at),
    end: toDateTime(row.end_at),
    extendedProperties: { private: { reservationId: row.id } },
  };
}
