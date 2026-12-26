import { describe, expect, it } from "vitest";

import {
  EXTERNAL_BOOKING_PAUSE_ENABLED,
  isExternalBookingPausedYearMonth,
  isExternalBookingPausedYmd,
} from "./availability-status";

describe("isExternalBookingPausedYearMonth", () => {
  it("受付停止が無効な場合は 2027年1月以降も対象外", () => {
    expect(EXTERNAL_BOOKING_PAUSE_ENABLED).toBe(false);
    expect(isExternalBookingPausedYearMonth({ year: 2026, month: 12 })).toBe(
      false,
    );
    expect(isExternalBookingPausedYearMonth({ year: 2027, month: 1 })).toBe(
      false,
    );
    expect(isExternalBookingPausedYearMonth({ year: 2028, month: 1 })).toBe(
      false,
    );
  });
});

describe("isExternalBookingPausedYmd", () => {
  it("受付停止が無効な場合は 2027-01-01 以降も対象外", () => {
    expect(EXTERNAL_BOOKING_PAUSE_ENABLED).toBe(false);
    expect(isExternalBookingPausedYmd("2026-12-31")).toBe(false);
    expect(isExternalBookingPausedYmd("2027-01-01")).toBe(false);
    expect(isExternalBookingPausedYmd("2027-06-15")).toBe(false);
  });
});
