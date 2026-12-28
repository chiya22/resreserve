"use server";

import { z } from "zod";

import { getCurrentStaff } from "@/lib/data/auth";
import { reservationSelectWithTable } from "@/lib/data/reservation-shared";
import { isGoogleCalendarConfigured } from "@/lib/google-calendar/client";
import { syncReservationToGoogleCalendar } from "@/lib/google-calendar/sync-reservation";
import { createClient } from "@/lib/supabase/server";
import { err, ok, type Result } from "@/types/result";
import type { ReservationWithTable } from "@/types";

// 1回のリクエストがタイムアウトしないよう、少量ずつ同期する
const CHUNK_SIZE = 20;
const CONCURRENCY = 5;

const offsetSchema = z.number().int().min(0);

export type GoogleCalendarBulkSyncChunk = {
  synced: number;
  failed: number;
  total: number;
  nextOffset: number | null;
};

async function syncBatch(rows: ReservationWithTable[]): Promise<number> {
  const results = await Promise.allSettled(
    rows.map((row) => syncReservationToGoogleCalendar(row)),
  );
  let failed = 0;
  for (const result of results) {
    if (result.status === "fulfilled") continue;
    failed += 1;
    console.error("Google カレンダー一括同期でエラー:", result.reason);
  }
  return failed;
}

/** 過去分を含むすべての予約を、offset から一部ずつ Google カレンダーへ反映する（オーナーのみ） */
export async function syncReservationsChunkToGoogleCalendar(
  offset: number,
): Promise<Result<GoogleCalendarBulkSyncChunk, string>> {
  const me = await getCurrentStaff();
  if (!me || me.role !== "owner") {
    return err("オーナーのみ実行できます");
  }
  if (!isGoogleCalendarConfigured()) {
    return err("Google カレンダー連携の環境変数が設定されていません");
  }
  const parsed = offsetSchema.safeParse(offset);
  if (!parsed.success) {
    return err("同期の開始位置が不正です");
  }

  const supabase = await createClient();
  const { data, error, count } = await supabase
    .from("reservations")
    .select(reservationSelectWithTable, { count: "exact" })
    .order("created_at", { ascending: true })
    .order("id", { ascending: true })
    .range(parsed.data, parsed.data + CHUNK_SIZE - 1);

  if (error) {
    console.error("syncReservationsChunkToGoogleCalendar failed:", error);
    return err("予約の取得に失敗しました");
  }

  const rows = (data ?? []) as ReservationWithTable[];
  let failed = 0;
  for (let i = 0; i < rows.length; i += CONCURRENCY) {
    failed += await syncBatch(rows.slice(i, i + CONCURRENCY));
  }

  const synced = rows.length - failed;
  // 認証や権限の設定ミスで全件失敗し続けるのを防ぐ
  if (rows.length > 0 && synced === 0) {
    return err("Google カレンダーへの同期に失敗しました。設定を確認してください。");
  }

  const total = count ?? parsed.data + rows.length;
  const end = parsed.data + rows.length;
  return ok({
    synced,
    failed,
    total,
    nextOffset: rows.length > 0 && end < total ? end : null,
  });
}
