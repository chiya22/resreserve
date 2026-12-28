"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { getCurrentStaff } from "@/lib/data/auth";
import {
  resolvePrimaryCategoryId,
  syncReservationCategoryAssignments,
} from "@/lib/data/reservation-category-assignments";
import {
  checkBusinessRules,
  reservationInputSchema,
  reservationPartialSchema,
  reservationSelectWithTable,
  rowToInput,
  type ReservationInput,
} from "@/lib/data/reservation-shared";
import {
  notifyReservationCancelled,
  notifyReservationCreated,
  notifyReservationUpdated,
} from "@/lib/email/send-reservation-owner-notification";
import { syncReservationToGoogleCalendarNow } from "@/lib/google-calendar/sync-reservation";
import { err, ok, type Result } from "@/types/result";
import type { ReservationUpdate, ReservationWithTable } from "@/types";

function queueOwnerNotify(p: Promise<void>): void {
  void p.catch((e) =>
    console.error("オーナー向け予約通知メール送信でエラー:", e),
  );
}

export type { ReservationInput } from "@/lib/data/reservation-shared";

export async function createReservation(
  input: ReservationInput,
): Promise<Result<ReservationWithTable, string>> {
  const parsed = reservationInputSchema.safeParse(input);
  if (!parsed.success) {
    const first =
      Object.values(parsed.error.flatten().fieldErrors)[0]?.[0] ??
      parsed.error.flatten().formErrors[0] ??
      "入力内容に問題があります";
    return err(first);
  }

  const rules = await checkBusinessRules(parsed.data);
  if (!rules.success) return rules;

  const supabase = await createClient();
  const primaryCategoryId = await resolvePrimaryCategoryId(
    supabase,
    parsed.data.category_ids,
  );
  if (!primaryCategoryId) {
    return err("カテゴリが無効です");
  }

  const values: Record<string, unknown> = {
    table_id: parsed.data.table_id,
    customer_name: parsed.data.customer_name,
    customer_phone: parsed.data.customer_phone ?? null,
    party_size: parsed.data.party_size,
    seating_style: parsed.data.seating_style,
    category_id: primaryCategoryId,
    start_at: parsed.data.start_at,
    end_at: parsed.data.end_at,
    notes: parsed.data.notes ?? null,
  };

  // DB に amount 列がある環境では予約金額も保存する（型定義更新前でも動くように動的に付与）
  if (parsed.data.amount !== undefined) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    (values as { amount?: number | null }).amount = parsed.data.amount ?? null;
  }

  const { data, error } = await supabase
    .from("reservations")
    .insert(values as never)
    .select(reservationSelectWithTable)
    .single();

  if (error) {
    console.error("Failed to create reservation:", error);
    if (error.code === "23P01") {
      return err("この時間帯はすでに予約が入っています");
    }
    if (error.code === "42501") {
      return err(
        "予約を登録する権限がありません。ログインしているか、staff テーブルに自分の user_id の行があるか Supabase で確認してください。",
      );
    }
    return err("予約の作成に失敗しました");
  }

  const created = data as ReservationWithTable;
  const syncResult = await syncReservationCategoryAssignments(
    supabase,
    created.id,
    parsed.data.category_ids,
  );
  // カテゴリ同期が失敗しても予約自体は作成済みのため、ここで同期する
  await syncReservationToGoogleCalendarNow(created.id);
  if (!syncResult.ok) {
    return err(syncResult.error);
  }

  const { data: refetched, error: refetchError } = await supabase
    .from("reservations")
    .select(reservationSelectWithTable)
    .eq("id", created.id)
    .single();

  if (refetchError || !refetched) {
    console.error("Failed to refetch reservation after category sync:", refetchError);
    revalidatePath("/calendar");
    return ok(created);
  }

  revalidatePath("/calendar");
  const typed = refetched as ReservationWithTable;
  const actor = await getCurrentStaff();
  queueOwnerNotify(notifyReservationCreated(typed, actor));
  return ok(typed);
}

export async function updateReservation(
  id: string,
  input: Partial<ReservationInput>,
): Promise<Result<ReservationWithTable, string>> {
  const supabase = await createClient();

  const existing = await supabase
    .from("reservations")
    .select(reservationSelectWithTable)
    .eq("id", id)
    .maybeSingle();

  if (existing.error) {
    console.error("Failed to load reservation for update:", existing.error);
    return err("予約の取得に失敗しました");
  }

  if (!existing.data) {
    return err("予約が見つかりません");
  }

  const row = existing.data as ReservationWithTable;

  const partialParsed = reservationPartialSchema.safeParse(input);
  if (!partialParsed.success) {
    const first =
      Object.values(partialParsed.error.flatten().fieldErrors)[0]?.[0] ??
      partialParsed.error.flatten().formErrors[0] ??
      "入力内容に問題があります";
    return err(first);
  }

  const merged = { ...rowToInput(row), ...partialParsed.data };
  const fullParsed = reservationInputSchema.safeParse(merged);
  if (!fullParsed.success) {
    const first =
      Object.values(fullParsed.error.flatten().fieldErrors)[0]?.[0] ??
      fullParsed.error.flatten().formErrors[0] ??
      "入力内容に問題があります";
    return err(first);
  }

  const rules = await checkBusinessRules(fullParsed.data, {
    excludeReservationId: id,
  });
  if (!rules.success) return rules;

  const patch: Record<string, unknown> = {};
  const p = partialParsed.data;
  if (p.table_id !== undefined) patch.table_id = p.table_id;
  if (p.customer_name !== undefined) patch.customer_name = p.customer_name;
  if (p.customer_phone !== undefined) patch.customer_phone = p.customer_phone;
  if (p.party_size !== undefined) patch.party_size = p.party_size;
  if (p.seating_style !== undefined) patch.seating_style = p.seating_style;
  if (p.category_ids !== undefined) {
    const primaryCategoryId = await resolvePrimaryCategoryId(
      supabase,
      p.category_ids,
    );
    if (!primaryCategoryId) {
      return err("カテゴリが無効です");
    }
    patch.category_id = primaryCategoryId;
  }
  if (p.start_at !== undefined) patch.start_at = p.start_at;
  if (p.end_at !== undefined) patch.end_at = p.end_at;
  if (p.notes !== undefined) patch.notes = p.notes;
  if (p.amount !== undefined) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    (patch as { amount?: number | null }).amount = p.amount ?? null;
  }

  const categoryIdsToSync = p.category_ids;

  if (Object.keys(patch).length === 0 && categoryIdsToSync === undefined) {
    return ok(row);
  }

  if (Object.keys(patch).length > 0) {
    const { data, error } = await supabase
      .from("reservations")
      .update(patch as never)
      .eq("id", id)
      .select(reservationSelectWithTable)
      .single();

    if (error) {
      console.error("Failed to update reservation:", error);
      if (error.code === "23P01") {
        return err("この時間帯はすでに予約が入っています");
      }
      return err("予約の更新に失敗しました");
    }

    if (!categoryIdsToSync) {
      await syncReservationToGoogleCalendarNow(id);
      revalidatePath("/calendar");
      const typed = data as ReservationWithTable;
      const actor = await getCurrentStaff();
      queueOwnerNotify(notifyReservationUpdated(row, typed, actor));
      return ok(typed);
    }
  }

  if (categoryIdsToSync) {
    const syncResult = await syncReservationCategoryAssignments(
      supabase,
      id,
      categoryIdsToSync,
    );
    if (syncResult.ok || Object.keys(patch).length > 0) {
      await syncReservationToGoogleCalendarNow(id);
    }
    if (!syncResult.ok) {
      return err(syncResult.error);
    }
  }

  const { data: refetched, error: refetchError } = await supabase
    .from("reservations")
    .select(reservationSelectWithTable)
    .eq("id", id)
    .single();

  if (refetchError || !refetched) {
    console.error("Failed to refetch reservation after update:", refetchError);
    return err("予約の更新に失敗しました");
  }

  revalidatePath("/calendar");
  const typed = refetched as ReservationWithTable;
  const actor = await getCurrentStaff();
  queueOwnerNotify(notifyReservationUpdated(row, typed, actor));
  return ok(typed);
}

export async function cancelReservation(
  id: string,
): Promise<Result<void, string>> {
  const supabase = await createClient();

  const snapshot = await supabase
    .from("reservations")
    .select(reservationSelectWithTable)
    .eq("id", id)
    .maybeSingle();

  if (snapshot.error || !snapshot.data) {
    if (snapshot.error) {
      console.error("cancelReservation snapshot failed:", snapshot.error);
    }
    return err("予約が見つかりません");
  }

  const before = snapshot.data as ReservationWithTable;

  const { error } = await supabase
    .from("reservations")
    .update({ status: "cancelled" })
    .eq("id", id);

  if (error) {
    console.error("Failed to cancel reservation:", error);
    return err("キャンセルに失敗しました");
  }

  revalidatePath("/calendar");
  await syncReservationToGoogleCalendarNow(id);
  const actor = await getCurrentStaff();
  queueOwnerNotify(notifyReservationCancelled(before, actor));
  return ok(undefined);
}
