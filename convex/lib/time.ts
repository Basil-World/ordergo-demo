// Calendar days in the restaurant's own time zone. Convex runs in UTC, so
// `new Date().setHours(0, 0, 0, 0)` would start an Indian shop's day at
// 05:30 local time.

// Used when a restaurant has no timeZone set. Override per deployment with
//   npx convex env set DEFAULT_TIME_ZONE Asia/Dubai
export const DEFAULT_TIME_ZONE = "Asia/Kolkata";

export function isValidTimeZone(timeZone: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function restaurantTimeZone(restaurant: { timeZone?: string } | null | undefined) {
  for (const candidate of [restaurant?.timeZone, process.env.DEFAULT_TIME_ZONE]) {
    if (candidate && isValidTimeZone(candidate)) return candidate;
  }
  return DEFAULT_TIME_ZONE;
}

function localParts(timestamp: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(timestamp));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute"), second: get("second") };
}

// Milliseconds the zone is ahead of UTC at this instant.
function offsetAt(timestamp: number, timeZone: string) {
  const p = localParts(timestamp, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(timestamp / 1000) * 1000;
}

// "2026-12-03": the local calendar day, used as a key.
export function dayKey(timestamp: number, timeZone: string) {
  const p = localParts(timestamp, timeZone);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

// The instant local midnight started the day that contains `timestamp`.
export function startOfDay(timestamp: number, timeZone: string) {
  const p = localParts(timestamp, timeZone);
  const midnightAsUtc = Date.UTC(p.year, p.month - 1, p.day);
  let start = midnightAsUtc - offsetAt(timestamp, timeZone);
  // Re-check with the offset at midnight itself (differs on DST days).
  start = midnightAsUtc - offsetAt(start, timeZone);
  return start;
}

// Start of the local day `days` days after the one containing `timestamp`
// (negative for earlier days).
export function addDays(dayStart: number, days: number, timeZone: string) {
  // Midday avoids landing on the wrong side of a DST change.
  return startOfDay(dayStart + days * 24 * 60 * 60 * 1000 + 12 * 60 * 60 * 1000, timeZone);
}
