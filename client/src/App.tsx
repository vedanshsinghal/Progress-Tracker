import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Show,
  SignInButton,
  SignUpButton,
  UserButton,
  useAuth,
} from "@clerk/react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
} from "lucide-react";
import { Analytics } from "@vercel/analytics/react";
import { deleteEntry, fetchEntries, saveEntry } from "./api/entries";
import { CalendarGrid } from "./components/CalendarGrid";
import { DayPopup } from "./components/DayPopup";
import { StatsBar } from "./components/StatsBar";
import { YearGrid } from "./components/YearGrid";
import type { DayStatus, EditableWindow, Entry } from "./types";
import {
  buildMonthGrid,
  formatMonthHeading,
  getEditableWindow,
  getMonthRange,
  getYearRange,
  parseYearMonth,
} from "./utils/dateWindow";

type ViewMode = "month" | "year";

function TrackerWorkspace() {
  const { getToken } = useAuth();
  const [windowInfo, setWindowInfo] = useState<EditableWindow>(() =>
    getEditableWindow()
  );

  const initialYm = useMemo(
    () => parseYearMonth(windowInfo.today),
    // Initialize once from current local date
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const [viewMode, setViewMode] = useState<ViewMode>("month");
  const [viewYear, setViewYear] = useState(initialYm.year);
  const [viewMonth, setViewMonth] = useState(initialYm.month);

  const [entries, setEntries] = useState<Entry[]>([]);
  const [currentStreak, setCurrentStreak] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const loadEntries = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { from, to } =
        viewMode === "year"
          ? getYearRange(viewYear)
          : getMonthRange(viewYear, viewMonth);
      const data = await fetchEntries(getToken, from, to);
      setEntries(data.entries);
      setWindowInfo(data.window);
      setCurrentStreak(data.stats.currentStreak);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load calendar entries."
      );
    } finally {
      setLoading(false);
    }
  }, [getToken, viewMode, viewYear, viewMonth]);

  useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  // Keep the 3:00 AM edit window accurate even if the tab stays open overnight
  useEffect(() => {
    const syncWindow = () => setWindowInfo(getEditableWindow());
    const interval = window.setInterval(syncWindow, 60_000);
    window.addEventListener("focus", syncWindow);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", syncWindow);
    };
  }, []);

  const entriesByDate = useMemo(() => {
    const map = new Map<string, Entry>();
    for (const entry of entries) {
      map.set(entry.date, entry);
    }
    return map;
  }, [entries]);

  const cells = useMemo(
    () => buildMonthGrid(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  function goToPrev() {
    if (viewMode === "year") {
      setViewYear((y) => y - 1);
      return;
    }
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function goToNext() {
    if (viewMode === "year") {
      setViewYear((y) => y + 1);
      return;
    }
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function goToToday() {
    const fresh = getEditableWindow();
    setWindowInfo(fresh);
    const { year, month } = parseYearMonth(fresh.today);
    setViewYear(year);
    setViewMonth(month);
  }

  async function handleSave(date: string, status: DayStatus, note: string) {
    await saveEntry(getToken, date, { status, note });
    await loadEntries();
  }

  async function handleDelete(date: string) {
    await deleteEntry(getToken, date);
    await loadEntries();
  }

  const todayYm = parseYearMonth(windowInfo.today);
  const isViewingCurrentPeriod =
    viewMode === "year"
      ? viewYear === todayYm.year
      : viewYear === todayYm.year && viewMonth === todayYm.month;

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand">
          <div className="brand-mark">
            <CalendarDays size={20} />
          </div>
          <div>
            <h1>Progress Tracker</h1>
            <p className="brand-subtitle">
              Green for progressive days, red otherwise
            </p>
          </div>
        </div>

        <div className="top-bar-right">
          <UserButton />
        </div>
      </header>

      {windowInfo.gracePeriodActive && windowInfo.graceDate && (
        <div className="grace-banner" role="status">
          <Clock size={16} />
          <span>
            <strong>Late-night grace window active:</strong> Both yesterday (
            {windowInfo.graceDate}) and today ({windowInfo.today}) are editable
            until <strong>3:00 AM</strong>.
          </span>
        </div>
      )}

      <StatsBar
        entries={entries}
        currentStreak={currentStreak}
        viewMode={viewMode}
      />

      <section className="calendar-card">
        <div className="calendar-toolbar">
          <div className="month-nav">
            <button
              type="button"
              className="icon-btn"
              onClick={goToPrev}
              aria-label={viewMode === "year" ? "Previous year" : "Previous month"}
            >
              <ChevronLeft size={18} />
            </button>
            <h2 className="month-heading">
              {viewMode === "year"
                ? String(viewYear)
                : formatMonthHeading(viewYear, viewMonth)}
            </h2>
            <button
              type="button"
              className="icon-btn"
              onClick={goToNext}
              aria-label={viewMode === "year" ? "Next year" : "Next month"}
            >
              <ChevronRight size={18} />
            </button>
          </div>

          <div className="toolbar-right">
            {loading && (
              <span className="sync-indicator">
                <Loader2 size={14} className="spin" /> Syncing
              </span>
            )}
            <div className="view-toggle" role="group" aria-label="Calendar view">
              <button
                type="button"
                className={`view-toggle-btn ${
                  viewMode === "month" ? "is-active" : ""
                }`}
                onClick={() => setViewMode("month")}
              >
                Month
              </button>
              <button
                type="button"
                className={`view-toggle-btn ${
                  viewMode === "year" ? "is-active" : ""
                }`}
                onClick={() => setViewMode("year")}
              >
                Year
              </button>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={goToToday}
              disabled={isViewingCurrentPeriod}
            >
              {viewMode === "year" ? "This Year" : "Today"}
            </button>
          </div>
        </div>

        <div className="legend-row">
          <span className="legend-item">
            <span className="legend-swatch swatch-green" /> Progressive
          </span>
          <span className="legend-item">
            <span className="legend-swatch swatch-red" /> Not Progressive
          </span>
          <span className="legend-item">
            <span className="legend-swatch swatch-grey" /> Unedited / Future
          </span>
        </div>

        {error && (
          <div className="error-banner" role="alert">
            <span>{error}</span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void loadEntries()}
            >
              Retry
            </button>
          </div>
        )}

        {viewMode === "year" ? (
          <YearGrid
            year={viewYear}
            entriesByDate={entriesByDate}
            windowInfo={windowInfo}
            onSelectDate={(date) => setSelectedDate(date)}
            onOpenMonth={(month) => {
              setViewMonth(month);
              setViewMode("month");
            }}
          />
        ) : (
          <CalendarGrid
            cells={cells}
            entriesByDate={entriesByDate}
            windowInfo={windowInfo}
            onSelectDate={(date) => setSelectedDate(date)}
          />
        )}
      </section>

      {selectedDate && (
        <DayPopup
          date={selectedDate}
          entry={entriesByDate.get(selectedDate)}
          windowInfo={windowInfo}
          onClose={() => setSelectedDate(null)}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
}

export function App() {
  return (
    <>
      <Show when="signed-in">
        <TrackerWorkspace />
      </Show>
      <Show when="signed-out">
        <main className="auth-landing">
          <div className="auth-card">
            <div className="brand-mark brand-mark-lg">
              <CalendarDays size={26} />
            </div>
            <h1>Progress Tracker</h1>
            <p>
              Mark each day green when you moved forward or red when you didn’t,
              with a short daily note. Days lock at 3:00 AM so your history stays
              honest.
            </p>
            <div className="auth-actions">
              <SignInButton mode="modal">
                <button type="button" className="btn btn-primary">
                  Sign in
                </button>
              </SignInButton>
              <SignUpButton mode="modal">
                <button type="button" className="btn btn-secondary">
                  Create account
                </button>
              </SignUpButton>
            </div>
          </div>
        </main>
      </Show>
      <Analytics />
    </>
  );
}

export default App;
