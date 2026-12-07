export const MAX_NOTE_WORDS = 200;
export const GRACE_CUTOFF_HOUR = 3;

const DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface EditableWindow {
  today: string;
  graceDate: string | null;
  gracePeriodActive: boolean;
  editableDates: string[];
  timeZone: string;
}

/** Validates a YYYY-MM-DD calendar date string without timezone shifting. */
export function isValidDateString(dateStr: string): boolean {
  const match = DATE_REGEX.exec(dateStr);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() + 1 === month &&
    dt.getUTCDate() === day
  );
}

/** Validates an IANA time zone string and falls back to UTC if invalid. */
export function resolveTimeZone(tz?: string | null): string {
  if (!tz || typeof tz !== "string") return "UTC";
  const trimmed = tz.trim();
  if (!trimmed) return "UTC";

  try {
    new Intl.DateTimeFormat("en-US", { timeZone: trimmed });
    return trimmed;
  } catch {
    return "UTC";
  }
}

/** Returns local YYYY-MM-DD and 24h hour (0-23) in the given IANA time zone. */
export function getZonedDateAndHour(
  now: Date,
  timeZone: string
): { date: string; hour: number } {
  const tz = resolveTimeZone(timeZone);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);

  const map = new Map(parts.map((p) => [p.type, p.value]));
  const year = map.get("year") ?? "1970";
  const month = map.get("month") ?? "01";
  const day = map.get("day") ?? "01";
  const rawHour = Number(map.get("hour") ?? "0");
  const hour = rawHour === 24 ? 0 : rawHour;

  return {
    date: `${year}-${month}-${day}`,
    hour,
  };
}

/** Adds or subtracts whole calendar days from a valid YYYY-MM-DD string. */
export function shiftDateString(dateStr: string, deltaDays: number): string {
  const match = DATE_REGEX.exec(dateStr);
  if (!match) {
    throw new Error(`Invalid date string: ${dateStr}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Returns { from, to } YYYY-MM-DD bounds for the month containing dateStr. */
export function getMonthBounds(dateStr: string): { from: string; to: string } {
  const match = DATE_REGEX.exec(dateStr);
  if (!match) {
    throw new Error(`Invalid date string: ${dateStr}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const mm = String(month).padStart(2, "0");

  return {
    from: `${year}-${mm}-01`,
    to: `${year}-${mm}-${String(lastDay).padStart(2, "0")}`,
  };
}

/**
 * Computes which dates are editable at `now` in `timeZone`.
 * Rule: Today is always editable; before 03:00 AM local time, yesterday is also editable.
 */
export function getEditableWindow(now: Date, timeZone: string): EditableWindow {
  const tz = resolveTimeZone(timeZone);
  const { date: today, hour } = getZonedDateAndHour(now, tz);
  const gracePeriodActive = hour < GRACE_CUTOFF_HOUR;
  const graceDate = gracePeriodActive ? shiftDateString(today, -1) : null;
  const editableDates = graceDate ? [graceDate, today] : [today];

  return {
    today,
    graceDate,
    gracePeriodActive,
    editableDates,
    timeZone: tz,
  };
}

/** Returns true when dateStr is currently editable in the given time zone. */
export function isDateEditable(
  dateStr: string,
  now: Date,
  timeZone: string
): boolean {
  if (!isValidDateString(dateStr)) return false;
  const window = getEditableWindow(now, timeZone);
  return window.editableDates.includes(dateStr);
}

/** Counts whitespace-delimited words in a note. */
export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

/** Computes consecutive green days ending on today or yesterday. */
export function calculateCurrentStreak(
  greenDates: string[],
  today: string
): number {
  if (greenDates.length === 0) return 0;
  const greenSet = new Set(greenDates.filter((d) => d <= today));
  const yesterday = shiftDateString(today, -1);

  let cursor = greenSet.has(today)
    ? today
    : greenSet.has(yesterday)
      ? yesterday
      : null;

  if (!cursor) return 0;

  let streak = 0;
  while (greenSet.has(cursor)) {
    streak += 1;
    cursor = shiftDateString(cursor, -1);
  }
  return streak;
}
