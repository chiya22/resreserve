import { describe, expect, it } from "vitest";

import {
  isExternalBookingPausedYearMonth,
  isExternalBookingPausedYmd,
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
