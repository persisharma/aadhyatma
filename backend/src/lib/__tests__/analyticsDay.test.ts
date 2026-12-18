import { isValidDayKey } from "@/lib/analyticsDay";

describe("isValidDayKey", () => {
  it.each([
    ["an ordinary date", "2026-12-07"],
    ["the first supported year", "0001-01-01"],
    ["the last supported year", "9999-12-31"],
    ["a three-digit year padded to four", "0999-06-15"],
    ["a leap day in a leap year", "2024-02-29"],
    ["a leap day in a 400-divisible century", "2000-02-29"],
    ["a proleptic Gregorian leap day", "0004-02-29"],
    ["the last day of a 30-day month", "2026-04-30"],
    ["the last day of a 31-day month", "2026-01-31"],
    ["the last day of a common February", "2026-02-28"],
  ])("accepts %s", (_label, value) => {
    expect(isValidDayKey(value)).toBe(true);
  });

  it.each([
    // Year zero is the regression this validator exists for: `new Date(
    // "0000-01-01T00:00:00.000Z")` round-trips cleanly, so the old
    // regex + Date check let it through to Prisma and the alias upsert.
    ["year zero", "0000-01-01"],
    ["year zero on a leap day", "0000-02-29"],
    ["year zero at the end of the year", "0000-12-31"],
    // Impossible calendar values.
    ["February 29 in a common year", "2026-02-29"],
    ["February 29 in a non-400 century", "2100-02-29"],
    ["February 29 in year 1900", "1900-02-29"],
    ["February 30", "2024-02-30"],
    ["April 31", "2026-04-31"],
    ["month zero", "2026-00-10"],
    ["month 13", "2026-13-01"],
    ["day zero", "2026-12-00"],
    ["day 32", "2026-01-32"],
    // Shape: must be exactly ten ASCII characters.
    ["day-first order", "07-12-2026"],
    ["an unpadded day", "2026-12-7"],
    ["an unpadded month", "2026-1-07"],
    ["no separators", "20261207"],
    ["slash separators", "2026/12/07"],
    ["an en dash separator", "2026–12-07"],
    ["a minus-sign separator", "2026−12-07"],
    ["separators in the wrong columns", "202-612-07"],
    ["an eleven-character date", "2026-12-007"],
    ["a six-digit expanded year", "+02026-12-07"],
    ["a leading plus", "+026-12-07"],
    ["a leading minus", "-026-12-07"],
    ["an appended time", "2026-12-07T00:00:00.000Z"],
    ["an empty string", ""],
    // Whitespace and control characters are never trimmed away for us.
    ["a leading space", " 2026-12-07"],
    ["a trailing space", "2026-12-07 "],
    ["a trailing newline", "2026-12-07\n"],
    ["a leading newline", "\n2026-12-07"],
    ["an embedded tab", "2026\t12-07"],
    ["a trailing NUL", "2026-12-0\u0000"],
    ["a leading byte-order mark", "﻿2026-12-0"],
    // Non-ASCII digits must not be read as numbers.
    ["Arabic-Indic digits", "٢٠٢٦-١٢-٠٧"],
    ["full-width digits", "２０２６-１２-０７"],
    ["one Devanagari digit", "2026-12-0७"],
  ])("rejects %s", (_label, value) => {
    expect(isValidDayKey(value)).toBe(false);
  });

  it.each([
    ["undefined", undefined],
    ["null", null],
    ["a number", 20261207],
    ["a Date", new Date("2026-12-07T00:00:00.000Z")],
    ["an array", ["2026-12-07"]],
    ["an object that stringifies to a date", { toString: () => "2026-12-07" }],
    ["a boxed String", new String("2026-12-07")],
    ["a boolean", true],
    ["NaN", NaN],
  ])("rejects %s", (_label, value) => {
    expect(isValidDayKey(value)).toBe(false);
  });

  it("accepts the last day of every month and rejects the day after, leap and common", () => {
    const lengths: Record<number, number[]> = {
      2024: [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31],
      2026: [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31],
    };
    for (const [year, months] of Object.entries(lengths)) {
      months.forEach((length, index) => {
        const month = String(index + 1).padStart(2, "0");
        expect(isValidDayKey(`${year}-${month}-${String(length).padStart(2, "0")}`)).toBe(true);
        expect(isValidDayKey(`${year}-${month}-${String(length + 1).padStart(2, "0")}`)).toBe(false);
      });
    }
  });

  it("applies the Gregorian leap rule to the full supported range", () => {
    for (const year of [1, 4, 100, 400, 1600, 1700, 2000, 2100, 9996, 9999]) {
      const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
      expect(isValidDayKey(`${String(year).padStart(4, "0")}-02-29`)).toBe(leap);
    }
  });
});
