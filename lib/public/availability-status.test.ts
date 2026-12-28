import { describe, expect, it } from "vitest";

import {
  getPublicBookingEarliestYmd,
  isExternalBookingPausedYearMonth,
  isExternalBookingPausedYmd,
  isPublicBookingTooSoonYmd,
} from "./availability-status";

describe("isExternalBookingPausedYearMonth", () => {
  it("2026年12月は受付停止対象外", () => {
    expect(isExternalBookingPausedYearMonth({ year: 2026, month: 12 })).toBe(
      false,
    );
  });

  it("2027年1月以降は受付停止対象", () => {
    expect(isExternalBookingPausedYearMonth({ year: 2027, month: 1 })).toBe(
      true,
    );
    expect(isExternalBookingPausedYearMonth({ year: 2027, month: 2 })).toBe(
      true,
    );
    expect(isExternalBookingPausedYearMonth({ year: 2028, month: 1 })).toBe(
      true,
    );
  });
});

describe("isExternalBookingPausedYmd", () => {
  it("2026-12-31 は受付停止対象外", () => {
    expect(isExternalBookingPausedYmd("2026-12-31")).toBe(false);
  });

  it("2027-01-01 以降は受付停止対象", () => {
    expect(isExternalBookingPausedYmd("2027-01-01")).toBe(true);
    expect(isExternalBookingPausedYmd("2027-06-15")).toBe(true);
  });
});

describe("公開予約のリードタイム", () => {
  const now = new Date("2026-12-28T12:00:00+09:00");

  it("当日を含む1週間先の翌日が最早受付日", () => {
    expect(getPublicBookingEarliestYmd(now)).toBe("2027-01-05");
  });

  it("当日を含む1週間先までは予約不可", () => {
    expect(isPublicBookingTooSoonYmd("2026-12-28", now)).toBe(true);
    expect(isPublicBookingTooSoonYmd("2027-01-04", now)).toBe(true);
  });

  it("1週間先の翌日以降は予約可", () => {
    expect(isPublicBookingTooSoonYmd("2027-01-05", now)).toBe(false);
    expect(isPublicBookingTooSoonYmd("2027-01-06", now)).toBe(false);
  });
});
