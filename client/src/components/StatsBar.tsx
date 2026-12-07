import { Flame, CheckCircle2, XCircle, TrendingUp } from "lucide-react";
import type { Entry } from "../types";

interface StatsBarProps {
  entries: Entry[];
  currentStreak: number;
  viewMode: "month" | "year";
}

export function StatsBar({ entries, currentStreak, viewMode }: StatsBarProps) {
  const greenCount = entries.filter((e) => e.status === "green").length;
  const redCount = entries.filter((e) => e.status === "red").length;
  const totalLogged = greenCount + redCount;
  const winRate =
    totalLogged > 0 ? Math.round((greenCount / totalLogged) * 100) : null;

  return (
    <section className="stats-bar" aria-label="Monthly progress summary">
      <div className="stat-card">
        <div className="stat-icon stat-icon-streak">
          <Flame size={18} />
        </div>
        <div>
          <span className="stat-label">Current Streak</span>
          <strong className="stat-value">
            {currentStreak} {currentStreak === 1 ? "day" : "days"}
          </strong>
        </div>
      </div>

      <div className="stat-card">
        <div className="stat-icon stat-icon-green">
          <CheckCircle2 size={18} />
        </div>
        <div>
          <span className="stat-label">Progressive</span>
          <strong className="stat-value">{greenCount}</strong>
        </div>
      </div>

      <div className="stat-card">
        <div className="stat-icon stat-icon-red">
          <XCircle size={18} />
        </div>
        <div>
          <span className="stat-label">Not Progressive</span>
          <strong className="stat-value">{redCount}</strong>
        </div>
      </div>

      <div className="stat-card">
        <div className="stat-icon stat-icon-rate">
          <TrendingUp size={18} />
        </div>
        <div>
          <span className="stat-label">
            {viewMode === "year" ? "Year Rate" : "Month Rate"}
          </span>
          <strong className="stat-value">
            {winRate !== null ? `${winRate}%` : "—"}
          </strong>
        </div>
      </div>
    </section>
  );
}
