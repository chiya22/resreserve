import { after } from "next/server";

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
): Promise<void> {
  if (!shouldSyncReservationToGoogleCalendar(row.status)) {
    await deleteGoogleCalendarEvent(toGoogleCalendarEventId(row.id));
    return;
  }
  await upsertGoogleCalendarEvent(toGoogleCalendarEvent(row));
}

/** レスポンス後に同期する。失敗しても予約操作自体は成功扱いのままログのみ残す */
export function scheduleGoogleCalendarSync(reservationId: string): void {
  if (!isGoogleCalendarConfigured()) return;

  after(async () => {
    try {
      // 連続した変更で古い内容が後から書き込まれないよう、最新の予約を読み直す
      const latest = await getReservationById(reservationId);
      if (!latest) return;
      await syncReservationToGoogleCalendar(latest);
    } catch (error) {
      console.error("Google カレンダー同期でエラー:", {
        reservationId,
        message: error instanceof Error ? error.message : String(error),
      });
    }
  });
}
