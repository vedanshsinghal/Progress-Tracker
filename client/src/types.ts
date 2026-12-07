export type DayStatus = "green" | "red";

export interface Entry {
  id: string;
  date: string; // YYYY-MM-DD
  status: DayStatus;
  note: string;
  updatedAt: string;
}

export interface EditableWindow {
  today: string;
  graceDate: string | null;
  gracePeriodActive: boolean;
  editableDates: string[];
  timeZone: string;
}

export interface EntriesResponse {
  entries: Entry[];
  window: EditableWindow;
  stats: {
    currentStreak: number;
  };
}
