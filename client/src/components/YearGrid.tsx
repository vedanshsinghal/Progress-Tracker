import type { EditableWindow, Entry } from "../types";
import { buildMonthGrid, formatMonthName } from "../utils/dateWindow";

const MINI_WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

interface YearGridProps {
  year: number;
  entriesByDate: Map<string, Entry>;
  windowInfo: EditableWindow;
  onSelectDate: (date: string) => void;
  onOpenMonth: (month: number) => void;
}

export function YearGrid({
  year,
  entriesByDate,
  windowInfo,
  onSelectDate,
  onOpenMonth,
}: YearGridProps) {
  const editableSet = new Set(windowInfo.editableDates);

  return (
    <div className="year-grid">
      {MONTHS.map((month) => {
        const cells = buildMonthGrid(year, month);
        let greenCount = 0;
        let redCount = 0;

        for (const cell of cells) {
          if (!cell.inCurrentMonth) continue;
          const entry = entriesByDate.get(cell.date);
          if (entry?.status === "green") greenCount += 1;
          if (entry?.status === "red") redCount += 1;
        }

        return (
          <div key={month} className="mini-month-card">
            <div className="mini-month-header">
              <button
                type="button"
                className="mini-month-title"
                onClick={() => onOpenMonth(month)}
                title={`Open ${formatMonthName(month)} ${year}`}
              >
                {formatMonthName(month)}
              </button>
              {(greenCount > 0 || redCount > 0) && (
                <span className="mini-month-counts">
                  <span className="mini-count-green">{greenCount}G</span>
                  <span className="mini-count-red">{redCount}R</span>
                </span>
              )}
            </div>

            <div className="mini-weekday-row" aria-hidden="true">
              {MINI_WEEKDAYS.map((label, idx) => (
                <span key={idx} className="mini-weekday-cell">
                  {label}
                </span>
              ))}
            </div>

            <div className="mini-days-grid">
              {cells.map((cell) => {
                if (!cell.inCurrentMonth) {
                  return (
                    <span
                      key={cell.date}
                      className="mini-day-spacer"
                      aria-hidden="true"
                    />
                  );
                }

                const entry = entriesByDate.get(cell.date);
                const isToday = cell.date === windowInfo.today;
                const isGrace = cell.date === windowInfo.graceDate;
                const isEditable = editableSet.has(cell.date);

                const toneClass =
                  entry?.status === "green"
                    ? "mini-day-green"
                    : entry?.status === "red"
                      ? "mini-day-red"
                      : "mini-day-grey";

                const statusLabel = entry
                  ? entry.status === "green"
                    ? "Progressive"
                    : "Not progressive"
                  : "Unedited";

                return (
                  <button
                    key={cell.date}
                    type="button"
                    onClick={() => onSelectDate(cell.date)}
                    className={[
                      "mini-day-tile",
                      toneClass,
                      isToday ? "mini-day-today" : "",
                      isGrace ? "mini-day-grace" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    title={`${cell.date} · ${statusLabel}${
                      isEditable ? " (Editable)" : ""
                    }${entry?.note ? `\n${entry.note}` : ""}`}
                    aria-label={`${cell.date}, ${statusLabel}`}
                  >
                    <span>{cell.dayOfMonth}</span>
                    {entry?.note ? <span className="mini-note-dot" /> : null}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
