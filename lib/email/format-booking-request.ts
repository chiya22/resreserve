import {
  formatBookingRequestSeatingStyleLabel,
  getBookingRequestPlanOptions,
  type BookingRequestInput,
} from "@/lib/data/booking-request-shared";
import { formatBookingRequestNoticesEmailText } from "@/lib/public/booking-request-notices";

function formatReservationDateJa(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return ymd;
  return `${y}年${m}月${d}日`;
}

function formatBookingRequestDetailsText(input: BookingRequestInput): string[] {
  const company = input.company_name?.trim() || "—";
  const notes = input.notes?.trim() || "—";
  const plan = getBookingRequestPlanOptions(input.seating_style).find(
    (o) => o.value === input.course,
  );

  return [
    `予約年月日：${formatReservationDateJa(input.reservation_date)}`,
    `希望開始時間：${input.start_time}`,
    `提供形態：${formatBookingRequestSeatingStyleLabel(input.seating_style)}`,
    plan ? `プラン：${plan.titleLine}` : `プラン：${input.course}`,
    plan ? `　${plan.drinkNote}` : "",
    `希望人数：${input.party_size}名`,
    `氏名：${input.customer_name}`,
    `氏名（ふりがな）：${input.customer_name_furigana}`,
    `会社名：${company}`,
    `メールアドレス：${input.email}`,
    `携帯TEL：${input.mobile_phone}`,
    "備考（他ご希望の場合はこちらにご記入ください）：",
    notes,
  ];
}

/** 店舗向け：予約依頼の到着通知 */
export function formatBookingRequestEmailText(
  input: BookingRequestInput,
): string {
  return [
    "公開予約状況ページより予約依頼が届きました。",
    "",
    ...formatBookingRequestDetailsText(input),
    "",
  ].join("\n");
}

export function formatBookingRequestEmailSubject(
  input: BookingRequestInput,
): string {
  return `【予約依頼】神田無垢食堂 ${formatReservationDateJa(input.reservation_date)}`;
}

/** お客様向け：予約依頼の受付確認 */
export function formatBookingRequestCustomerEmailText(
  input: BookingRequestInput,
): string {
  return [
    `${input.customer_name} 様`,
    "",
    "このたびは神田無垢食堂へご予約依頼をいただき、ありがとうございます。",
    "以下の内容で予約依頼を受け付けました。",
    "※この時点では、ご予約はまだ確定しておりません。",
    "内容を確認のうえ、担当者よりご連絡いたします。担当者からの連絡をもって予約確定となります。",
    "",
    "【ご依頼内容】",
    ...formatBookingRequestDetailsText(input),
    "",
    formatBookingRequestNoticesEmailText(),
    "",
  ].join("\n");
}

export function formatBookingRequestCustomerEmailSubject(
  input: BookingRequestInput,
): string {
  return `【予約依頼受付】神田無垢食堂 ${formatReservationDateJa(input.reservation_date)}`;
}
