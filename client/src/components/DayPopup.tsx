import { useEffect, useState } from "react";
import { Check, Clock, Lock, Trash2, X } from "lucide-react";
import type { DayStatus, EditableWindow, Entry } from "../types";
import {
  countWords,
  formatFullDate,
  MAX_NOTE_WORDS,
} from "../utils/dateWindow";

interface DayPopupProps {
  date: string;
  entry: Entry | undefined;
  windowInfo: EditableWindow;
  onClose: () => void;
  onSave: (date: string, status: DayStatus, note: string) => Promise<void>;
  onDelete: (date: string) => Promise<void>;
}

export function DayPopup({
  date,
  entry,
  windowInfo,
  onClose,
  onSave,
  onDelete,
}: DayPopupProps) {
  const isEditable = windowInfo.editableDates.includes(date);
  const isToday = date === windowInfo.today;
  const isGrace = date === windowInfo.graceDate;
  const isFuture = date > windowInfo.today;

  const [status, setStatus] = useState<DayStatus | null>(
    entry?.status ?? null
  );
  const [note, setNote] = useState<string>(entry?.note ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setStatus(entry?.status ?? null);
    setNote(entry?.note ?? "");
    setError(null);
  }, [date, entry]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, saving]);

  const wordCount = countWords(note);
  const overLimit = wordCount > MAX_NOTE_WORDS;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!isEditable) return;

    if (!status) {
      setError("Please select Green (Progressive) or Red (Not Progressive).");
      return;
    }
    if (overLimit) {
      setError(`Note must be ${MAX_NOTE_WORDS} words or fewer.`);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave(date, status, note.trim());
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save entry.");
    } finally {
      setSaving(false);
    }
  }

  async function handleClear() {
    if (!isEditable || !entry) return;
    setSaving(true);
    setError(null);
    try {
      await onDelete(date);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to clear entry.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="popup-backdrop"
      role="presentation"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className="popup-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="popup-date-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="popup-header">
          <div>
            <h2 id="popup-date-title" className="popup-title">
              {formatFullDate(date)}
            </h2>
            <div className="popup-subtitle-row">
              {isToday && (
                <span className="pill pill-editable">
                  <Clock size={12} /> Today &middot; Editable
                </span>
              )}
              {isGrace && (
                <span className="pill pill-grace">
                  <Clock size={12} /> Grace window &middot; Editable until 3:00 AM
                </span>
              )}
              {!isEditable && (
                <span className="pill pill-locked">
                  <Lock size={12} /> {isFuture ? "Future day · Locked" : "Past day · Read-only"}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={saving}
            aria-label="Close popup"
          >
            <X size={18} />
          </button>
        </div>

        {isEditable ? (
          <form onSubmit={handleSubmit} className="popup-body">
            <div className="status-picker">
              <button
                type="button"
                className={`status-choice status-choice-green ${
                  status === "green" ? "is-selected" : ""
                }`}
                onClick={() => setStatus("green")}
                disabled={saving}
              >
                <span className="status-dot status-dot-green" />
                <span>
                  <strong>Progressive</strong>
                  <small>Day moved forward</small>
                </span>
                {status === "green" && <Check size={16} className="choice-check" />}
              </button>

              <button
                type="button"
                className={`status-choice status-choice-red ${
                  status === "red" ? "is-selected" : ""
                }`}
                onClick={() => setStatus("red")}
                disabled={saving}
              >
                <span className="status-dot status-dot-red" />
                <span>
                  <strong>Not Progressive</strong>
                  <small>Off track today</small>
                </span>
                {status === "red" && <Check size={16} className="choice-check" />}
              </button>
            </div>

            <div className="note-field">
              <div className="note-label-row">
                <label htmlFor="day-note-input">Daily Note</label>
                <span className={`word-counter ${overLimit ? "is-over" : ""}`}>
                  {wordCount} / {MAX_NOTE_WORDS} words
                </span>
              </div>
              <textarea
                id="day-note-input"
                rows={6}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Write a brief reflection on your day (up to 200 words)..."
                disabled={saving}
              />
            </div>

            {error && <p className="popup-error">{error}</p>}

            <div className="popup-actions">
              {entry ? (
                <button
                  type="button"
                  className="btn btn-ghost-danger"
                  onClick={handleClear}
                  disabled={saving}
                >
                  <Trash2 size={15} /> Reset to Grey
                </button>
              ) : (
                <span />
              )}

              <div className="popup-actions-right">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={onClose}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={saving || !status || overLimit}
                >
                  {saving ? "Saving..." : "Save Day"}
                </button>
              </div>
            </div>
          </form>
        ) : (
          <div className="popup-body">
            <div className="readonly-status-box">
              {entry ? (
                <div
                  className={`readonly-badge ${
                    entry.status === "green"
                      ? "readonly-badge-green"
                      : "readonly-badge-red"
                  }`}
                >
                  <span
                    className={`status-dot ${
                      entry.status === "green"
                        ? "status-dot-green"
                        : "status-dot-red"
                    }`}
                  />
                  {entry.status === "green" ? "Progressive" : "Not Progressive"}
                </div>
              ) : (
                <div className="readonly-badge readonly-badge-grey">
                  <span className="status-dot status-dot-grey" />
                  Unedited (Grey)
                </div>
              )}
            </div>

            <div className="readonly-note-box">
              {entry?.note ? (
                <p>{entry.note}</p>
              ) : (
                <p className="muted-text">
                  {isFuture
                    ? "Future days stay grey and cannot be logged in advance."
                    : "No note was logged for this day before the 3:00 AM cutoff."}
                </p>
              )}
            </div>

            <div className="popup-actions">
              <span />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
