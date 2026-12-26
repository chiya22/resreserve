"use client";

import { useState } from "react";

import {
  BOOKING_REQUEST_CONTACT_EMAIL,
  BOOKING_REQUEST_CONTACT_PHONE,
  BOOKING_REQUEST_CONTACT_PHONE_HOURS,
  BOOKING_REQUEST_NOTICE_CLOSING,
  BOOKING_REQUEST_NOTICE_SECTIONS,
  bookingRequestNoticeItemText,
} from "@/lib/public/booking-request-notices";

type BookingRequestNoticesStepProps = {
  reservationDateLabel: string;
  onAgree: () => void;
  onCancel: () => void;
};

export function BookingRequestNoticesStep({
  reservationDateLabel,
  onAgree,
  onCancel,
}: BookingRequestNoticesStepProps) {
  const [agreed, setAgreed] = useState(false);

  return (
    <div className="space-y-4">
      <div>
        <h2
          id="booking-request-notices-title"
          className="text-[17px] font-medium text-text-primary"
        >
          ご予約にあたっての注意事項
        </h2>
        <p className="mt-1 text-xs text-text-tertiary">{reservationDateLabel}</p>
      </div>

      <div className="max-h-[min(48dvh,24rem)] space-y-4 overflow-y-auto overscroll-contain rounded-lg border-[0.5px] border-border bg-bg-primary px-3 py-3">
        {BOOKING_REQUEST_NOTICE_SECTIONS.map((section) => (
          <section key={section.title}>
            <h3 className="text-[13px] font-medium text-text-primary">
              {section.title}
            </h3>
            {section.title === "ご連絡先" ? (
              <dl className="mt-2 space-y-1.5 text-xs leading-relaxed text-text-secondary">
                <div className="flex flex-wrap gap-x-1">
                  <dt>電話：</dt>
                  <dd>
                    <a
                      href={`tel:${BOOKING_REQUEST_CONTACT_PHONE}`}
                      className="text-text-primary underline-offset-2 hover:underline"
                    >
                      {BOOKING_REQUEST_CONTACT_PHONE}
                    </a>
                    （{BOOKING_REQUEST_CONTACT_PHONE_HOURS}）
                  </dd>
                </div>
                <div className="flex flex-wrap gap-x-1">
                  <dt>メール：</dt>
                  <dd>
                    <a
                      href={`mailto:${BOOKING_REQUEST_CONTACT_EMAIL}`}
                      className="text-text-primary underline-offset-2 hover:underline"
                    >
                      {BOOKING_REQUEST_CONTACT_EMAIL}
                    </a>
                  </dd>
                </div>
              </dl>
            ) : (
              <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-text-secondary">
                {section.items.map((item) => (
                  <li key={bookingRequestNoticeItemText(item)}>
                    {item.parts.map((part, index) =>
                      part.emphasize ? (
                        <strong
                          key={`${part.text}-${index}`}
                          className="font-medium text-text-primary"
                        >
                          {part.text}
                        </strong>
                      ) : (
                        <span key={`${part.text}-${index}`}>{part.text}</span>
                      ),
                    )}
                  </li>
                ))}
              </ul>
            )}
            {section.notes?.length ? (
              <ul className="mt-2 space-y-1 text-xs leading-relaxed text-text-secondary">
                {section.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </div>

      <p className="text-xs leading-relaxed text-text-primary">
        {BOOKING_REQUEST_NOTICE_CLOSING}
      </p>

      <label className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-lg border-[0.5px] border-border bg-bg-primary px-3 py-2.5 text-xs leading-relaxed text-text-primary touch-manipulation">
        <input
          type="checkbox"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 accent-[#4285F4]"
        />
        上記の注意事項を確認し、内容に同意します
      </label>

      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-border px-5 py-2.5 text-[13px] text-text-secondary transition-colors hover:bg-bg-hover"
        >
          キャンセル
        </button>
        <button
          type="button"
          onClick={onAgree}
          disabled={!agreed}
          className="rounded-lg bg-accent px-5 py-2.5 text-[13px] text-white transition-colors hover:bg-[#3B7DE8] disabled:opacity-50"
        >
          同意して予約入力へ
        </button>
      </div>
    </div>
  );
}
