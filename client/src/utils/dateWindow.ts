import type { EditableWindow } from "../types";

export const MAX_NOTE_WORDS = 200;
export const GRACE_CUTOFF_HOUR = 3;

const DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface CalendarCell {
  date: string; // YYYY-MM-DD
  dayOfMonth: number;
  inCurrentMonth: boolean;
}

export function getLocalTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function getZonedDateAndHour(
  now: Date,
  timeZone: string
): { date: string; hour: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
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

export function getEditableWindow(now: Date = new Date()): EditableWindow {
  const timeZone = getLocalTimeZone();
  const { date: today, hour } = getZonedDateAndHour(now, timeZone);
  const gracePeriodActive = hour < GRACE_CUTOFF_HOUR;
  const graceDate = gracePeriodActive ? shiftDateString(today, -1) : null;
  const editableDates = graceDate ? [graceDate, today] : [today];

  return {
    today,
    graceDate,
    gracePeriodActive,
    editableDates,
    timeZone,
  };
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function parseYearMonth(dateStr: string): { year: number; month: number } {
  const [y, m] = dateStr.split("-").map(Number);
  return { year: y, month: m };
}

export function getMonthRange(year: number, month: number): { from: string; to: string } {
  const mm = String(month).padStart(2, "0");
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    from: `${year}-${mm}-01`,
    to: `${year}-${mm}-${String(lastDay).padStart(2, "0")}`,
  };
}

export function getYearRange(year: number): { from: string; to: string } {
  return {
    from: `${year}-01-01`,
    to: `${year}-12-31`,
  };
}

export function formatMonthName(month: number): string {
  const dt = new Date(Date.UTC(2026, month - 1, 15));
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    timeZone: "UTC",
  }).format(dt);
}

/** Builds a Monday-first calendar grid (35 or 42 cells) for the given year and 1-indexed month. */
export function buildMonthGrid(year: number, month: number): CalendarCell[] {
  const firstDayUtc = new Date(Date.UTC(year, month - 1, 1));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  // Convert Sunday(0)..Saturday(6) into Monday(0)..Sunday(6)
  const leadingEmpty = (firstDayUtc.getUTCDay() + 6) % 7;
  const totalCells = Math.ceil((leadingEmpty + daysInMonth) / 7) * 7;

  const firstVisibleDate = shiftDateString(
    `${year}-${String(month).padStart(2, "0")}-01`,
    -leadingEmpty
  );

  const cells: CalendarCell[] = [];
  for (let i = 0; i < totalCells; i++) {
    const date = shiftDateString(firstVisibleDate, i);
    const [cellYear, cellMonth, cellDay] = date.split("-").map(Number);
    cells.push({
      date,
      dayOfMonth: cellDay,
      inCurrentMonth: cellYear === year && cellMonth === month,
    });
  }
  return cells;
}

export function formatMonthHeading(year: number, month: number): string {
  const dt = new Date(Date.UTC(year, month - 1, 15));
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

export function formatFullDate(dateStr: string): string {
  const [year, month, day] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(dt);
}
