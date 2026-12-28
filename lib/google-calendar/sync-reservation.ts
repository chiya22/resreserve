import { getReservationById } from "@/lib/data/reservations";
import type { ReservationWithTable } from "@/types";

import {
  deleteGoogleCalendarEvent,
  isGoogleCalendarConfigured,
  upsertGoogleCalendarEvent,
} from "./client";
import {
  shouldSyncReservationToGoogleCalendar,
  toGoogleCalendarEvent,
  toGoogleCalendarEventId,
} from "./reservation-event";

export async function syncReservationToGoogleCalendar(
  row: ReservationWithTable,
  shouldRetry = false,
): Promise<void> {
  if (!shouldSyncReservationToGoogleCalendar(row.status)) {
    await deleteGoogleCalendarEvent(toGoogleCalendarEventId(row.id), shouldRetry);
    return;
  }
  await upsertGoogleCalendarEvent(toGoogleCalendarEvent(row), shouldRetry);
}

/** 予約操作の完了前に同期する。失敗しても予約操作自体は成功扱いのままログのみ残す */
export async function syncReservationToGoogleCalendarNow(
  reservationId: string,
): Promise<void> {
  if (!isGoogleCalendarConfigured()) return;

  try {
    const latest = await getReservationById(reservationId);
    if (!latest) return;
    await syncReservationToGoogleCalendar(latest);
  } catch (error) {
    console.error("Google カレンダー同期でエラー:", {
      reservationId,
      message: error instanceof Error ? error.message : String(error),
    });
  }
}
