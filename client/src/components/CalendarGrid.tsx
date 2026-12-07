import { Lock, Pencil } from "lucide-react";
import type { EditableWindow, Entry } from "../types";
import type { CalendarCell } from "../utils/dateWindow";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

interface CalendarGridProps {
  cells: CalendarCell[];
  entriesByDate: Map<string, Entry>;
  windowInfo: EditableWindow;
  onSelectDate: (date: string) => void;
}

export function CalendarGrid({
  cells,
  entriesByDate,
  windowInfo,
  onSelectDate,
}: CalendarGridProps) {
  const editableSet = new Set(windowInfo.editableDates);

  return (
    <div className="calendar-wrapper">
      <div className="weekday-row" role="row">
        {WEEKDAYS.map((day) => (
          <div key={day} className="weekday-cell" role="columnheader">
            {day}
          </div>
        ))}
      </div>

      <div className="calendar-grid" role="grid">
        {cells.map((cell) => {
          if (!cell.inCurrentMonth) {
            return (
              <div
                key={cell.date}
                className="day-tile day-tile-outside"
                aria-hidden="true"
              >
                <span className="day-number">{cell.dayOfMonth}</span>
              </div>
            );
          }

          const entry = entriesByDate.get(cell.date);
          const isEditable = editableSet.has(cell.date);
          const isToday = cell.date === windowInfo.today;
          const isGrace = cell.date === windowInfo.graceDate;

          const toneClass =
            entry?.status === "green"
              ? "day-tile-green"
              : entry?.status === "red"
                ? "day-tile-red"
                : "day-tile-grey";

          return (
            <button
              key={cell.date}
              type="button"
              onClick={() => onSelectDate(cell.date)}
              className={[
                "day-tile",
                toneClass,
                isEditable ? "day-tile-editable" : "day-tile-locked",
                isToday ? "day-tile-today" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              aria-label={`${cell.date}, ${
                entry ? entry.status : "unedited"
              }, ${isEditable ? "editable" : "locked"}`}
            >
              <div className="day-tile-header">
                <span className="day-number">{cell.dayOfMonth}</span>
                <span className="day-badges">
                  {isToday && <span className="badge-today">Today</span>}
                  {isGrace && (
                    <span className="badge-grace" title="Editable until 3:00 AM">
                      3AM
                    </span>
                  )}
                  {isEditable ? (
                    <Pencil size={12} className="icon-editable" />
                  ) : (
                    <Lock size={12} className="icon-locked" />
                  )}
                </span>
              </div>

              {entry?.note ? (
                <p className="day-note-preview">{entry.note}</p>
              ) : (
                <span className="day-status-hint">
                  {entry
                    ? entry.status === "green"
                      ? "Progressive"
                      : "Not progressive"
                    : isEditable
                      ? "Tap to log"
                      : "Unedited"}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
