"use client";

import { useState } from "react";

import { syncReservationsChunkToGoogleCalendar } from "@/lib/data/google-calendar-actions";
import type { GoogleCalendarSyncScope } from "@/lib/google-calendar/sync-scope";

type GoogleCalendarSyncPanelProps = {
  isConfigured: boolean;
};

const SYNC_BUTTONS: { scope: GoogleCalendarSyncScope; label: string }[] = [
  { scope: "upcoming", label: "今日以降の予定を同期" },
  { scope: "all", label: "すべての予定を同期" },
];

export function GoogleCalendarSyncPanel({
  isConfigured,
}: GoogleCalendarSyncPanelProps) {
  const [syncingScope, setSyncingScope] =
    useState<GoogleCalendarSyncScope | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSync(scope: GoogleCalendarSyncScope) {
    setSyncingScope(scope);
    setMessage(null);
    setError(null);
    let synced = 0;
    let failed = 0;
    let offset: number | null = 0;

    try {
      while (offset !== null) {
        const result = await syncReservationsChunkToGoogleCalendar(
          offset,
          scope,
        );
        if (!result.success) {
          setError(
            synced > 0
              ? `${result.error}（${synced}件まで同期済み）`
              : result.error,
          );
          return;
        }
        synced += result.data.synced;
        failed += result.data.failed;
        offset = result.data.nextOffset;
        setProgress(`${synced + failed} / ${result.data.total}件`);
      }
      setMessage(
        failed > 0
          ? `${synced}件を同期しました（失敗 ${failed}件）`
          : `${synced}件を同期しました`,
      );
    } catch {
      setError("同期中に通信エラーが発生しました。もう一度お試しください。");
    } finally {
      setSyncingScope(null);
      setProgress(null);
    }
  }

  return (
    <section className="mt-8 rounded-[10px] border-[0.5px] border-border p-4">
      <h2 className="text-sm font-medium text-text-primary">
        Google カレンダー連携
      </h2>
      <p className="mt-2 text-xs leading-relaxed text-text-secondary">
        {isConfigured
          ? "予約の追加・変更・キャンセルは即時に同期されます。既存の予約を反映する場合は下のボタンを押してください。"
          : "連携は未設定です。サーバーの環境変数を設定すると有効になります。"}
      </p>
      {isConfigured ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {SYNC_BUTTONS.map(({ scope, label }) => (
            <button
              key={scope}
              type="button"
              onClick={() => handleSync(scope)}
              disabled={syncingScope !== null}
              className="min-h-11 rounded-lg bg-accent px-5 py-2 text-[13px] text-white transition-colors hover:bg-[#3B7DE8] disabled:opacity-60"
            >
              {syncingScope === scope
                ? `同期中…${progress ? ` ${progress}` : ""}`
                : label}
            </button>
          ))}
        </div>
      ) : null}
      {message ? (
        <p role="status" className="mt-2 text-xs text-text-secondary">
          {message}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-2 text-xs text-reservation-waitlist-text">
          {error}
        </p>
      ) : null}
    </section>
  );
}
