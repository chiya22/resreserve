/**
 * 公開予約申し込み前に表示する注意事項。
 */

export type BookingRequestNoticePart = {
  text: string;
  emphasize?: boolean;
};

export type BookingRequestNoticeItem = {
  parts: readonly BookingRequestNoticePart[];
};

export type BookingRequestNoticeSection = {
  title: string;
  items: readonly BookingRequestNoticeItem[];
  notes?: readonly string[];
};

export const BOOKING_REQUEST_NOTICE_CLOSING =
  "上記をご了承のうえ、ご予約をお願いいたします。";

export const BOOKING_REQUEST_CONTACT_PHONE = "03-5259-8051";
export const BOOKING_REQUEST_CONTACT_PHONE_HOURS = "11:30〜14:30";
export const BOOKING_REQUEST_CONTACT_EMAIL = "kandamuku@yamori.jp";

export function bookingRequestNoticeItemText(
  item: BookingRequestNoticeItem,
): string {
  return item.parts.map((part) => part.text).join("");
}

/** メール本文用：画面と同じ注意事項をプレーンテキストで返す */
export function formatBookingRequestNoticesEmailText(): string {
  const lines: string[] = ["ご予約にあたっての注意事項", ""];

  for (const section of BOOKING_REQUEST_NOTICE_SECTIONS) {
    lines.push(section.title);
    for (const item of section.items) {
      lines.push(`・${bookingRequestNoticeItemText(item)}`);
    }
    if (section.notes?.length) {
      for (const note of section.notes) {
        lines.push(note);
      }
    }
    lines.push("");
  }

  lines.push(BOOKING_REQUEST_NOTICE_CLOSING);
  return lines.join("\n");
}

function noticeItem(text: string): BookingRequestNoticeItem {
  return { parts: [{ text }] };
}

export const BOOKING_REQUEST_NOTICE_SECTIONS: readonly BookingRequestNoticeSection[] =
  [
    {
      title: "ご予約人数",
      items: [
        {
          parts: [
            { text: "コース料理は" },
            { text: "10名様", emphasize: true },
            { text: "から承ります。" },
          ],
        },
        noticeItem(
          "ご来店が10名様を下回る場合も、お料理は10名様分をご用意し、10名様分のお料理代を頂戴します。",
        ),
      ],
    },
    {
      title: "キャンセル料（全員分のお取り消し）",
      items: [
        noticeItem("2日前まで：無料"),
        {
          parts: [
            { text: "前日", emphasize: true },
            { text: "：お料理代の" },
            { text: "50%", emphasize: true },
          ],
        },
        {
          parts: [
            { text: "当日・無断キャンセル", emphasize: true },
            { text: "：お料理代の" },
            { text: "100%", emphasize: true },
          ],
        },
      ],
      notes: [
        "※ご予約時刻を30分過ぎてもご連絡がない場合は、無断キャンセルとして扱います。",
        "※災害や交通機関の運休などの場合は、キャンセル料をいただきません。",
      ],
    },
    {
      title: "人数の変更",
      items: [
        noticeItem(
          "前日まで：無料で承ります。10名様を下回る場合のお料理代は、10名様分です。",
        ),
        noticeItem(
          "当日に減る場合：お料理代は、ご予約の人数分を頂戴します。",
        ),
        noticeItem(
          "当日に増える場合：お席があれば承ります。お料理の追加はできません。",
        ),
      ],
      notes: [
        "※増える場合は、食材・席の状況により、ご希望に添えないことがあります。",
        "※飲み放題代は、ご来店の人数分を頂戴します。",
      ],
    },
    {
      title: "ご連絡先",
      items: [
        noticeItem(
          `電話：${BOOKING_REQUEST_CONTACT_PHONE}（${BOOKING_REQUEST_CONTACT_PHONE_HOURS}）`,
        ),
        noticeItem(`メール：${BOOKING_REQUEST_CONTACT_EMAIL}`),
      ],
      notes: ["※当日のご連絡は、お電話でお願いいたします。"],
    },
  ];
