import { afterEach, describe, expect, it } from "vitest";
import { addDays, dayKey, restaurantTimeZone, startOfDay } from "../convex/lib/time";

const KOLKATA = "Asia/Kolkata";

describe("startOfDay", () => {
  it("starts an Indian day at local midnight (18:30 UTC the day before)", () => {
    // 2026-12-03 09:00 in India
    const morning = Date.UTC(2026, 11, 3, 3, 30);
    expect(new Date(startOfDay(morning, KOLKATA)).toISOString()).toBe("2026-12-02T18:30:00.000Z");
  });

  it("keeps an order placed at 00:10 local time on the new day", () => {
    const justAfterMidnight = Date.UTC(2026, 11, 2, 18, 40); // 00:10 on 3 Dec in India
    expect(dayKey(justAfterMidnight, KOLKATA)).toBe("2026-12-03");
    expect(startOfDay(justAfterMidnight, KOLKATA)).toBe(Date.UTC(2026, 11, 2, 18, 30));
  });

  it("handles daylight saving days", () => {
    // New York springs forward on 2026-03-08; that day is 23 hours long.
    const zone = "America/New_York";
    const start = startOfDay(Date.UTC(2026, 2, 8, 18), zone);
    expect(new Date(start).toISOString()).toBe("2026-03-08T05:00:00.000Z");
    expect(addDays(start, 1, zone) - start).toBe(23 * 60 * 60 * 1000);
  });
});

describe("addDays", () => {
  it("moves whole local days", () => {
    const today = startOfDay(Date.UTC(2026, 11, 3, 6), KOLKATA);
    expect(dayKey(addDays(today, -1, KOLKATA), KOLKATA)).toBe("2026-12-02");
    expect(dayKey(addDays(today, -30, KOLKATA), KOLKATA)).toBe("2026-11-03");
    expect(addDays(today, 1, KOLKATA) - today).toBe(24 * 60 * 60 * 1000);
  });
});

describe("restaurantTimeZone", () => {
  afterEach(() => {
    delete process.env.DEFAULT_TIME_ZONE;
  });

  it("prefers the shop's own zone, then the deployment default, then India", () => {
    process.env.DEFAULT_TIME_ZONE = "Asia/Dubai";
    expect(restaurantTimeZone({ timeZone: "Europe/London" })).toBe("Europe/London");
    expect(restaurantTimeZone({})).toBe("Asia/Dubai");
    delete process.env.DEFAULT_TIME_ZONE;
    expect(restaurantTimeZone(null)).toBe(KOLKATA);
  });

  it("ignores an invalid zone", () => {
    expect(restaurantTimeZone({ timeZone: "Not/AZone" })).toBe(KOLKATA);
  });
});
