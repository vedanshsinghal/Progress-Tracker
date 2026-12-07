import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  calculateCurrentStreak,
  countWords,
  getEditableWindow,
  getMonthBounds,
  isDateEditable,
  isValidDateString,
  resolveTimeZone,
  shiftDateString,
} from "./dateWindow.js";

describe("dateWindow", () => {
  it("validates calendar date strings strictly", () => {
    assert.equal(isValidDateString("2026-12-08"), true);
    assert.equal(isValidDateString("2024-02-29"), true);
    assert.equal(isValidDateString("2026-02-29"), false);
    assert.equal(isValidDateString("2026-13-01"), false);
    assert.equal(isValidDateString("12-08-2026"), false);
  });

  it("shifts dates across month and year boundaries", () => {
    assert.equal(shiftDateString("2026-01-01", -1), "2025-12-31");
    assert.equal(shiftDateString("2026-03-01", -1), "2026-02-28");
    assert.equal(shiftDateString("2024-03-01", -1), "2024-02-29");
  });

  it("allows both yesterday and today between 00:00 and 02:59 local time", () => {
    // 2026-12-08 02:59:00+05:30 === 2026-12-07T21:29:00Z
    const beforeCutoff = new Date("2026-12-07T21:29:00Z");
    const win = getEditableWindow(beforeCutoff, "Asia/Kolkata");
    assert.equal(win.today, "2026-12-08");
    assert.equal(win.gracePeriodActive, true);
    assert.equal(win.graceDate, "2026-12-07");
    assert.deepEqual(win.editableDates, ["2026-12-07", "2026-12-08"]);

    assert.equal(isDateEditable("2026-12-07", beforeCutoff, "Asia/Kolkata"), true);
    assert.equal(isDateEditable("2026-12-08", beforeCutoff, "Asia/Kolkata"), true);
    assert.equal(isDateEditable("2026-12-06", beforeCutoff, "Asia/Kolkata"), false);
    assert.equal(isDateEditable("2026-12-09", beforeCutoff, "Asia/Kolkata"), false);
  });

  it("locks yesterday at 03:00 local time sharp", () => {
    // 2026-12-08 03:00:00+05:30 === 2026-12-07T21:30:00Z
    const atCutoff = new Date("2026-12-07T21:30:00Z");
    const win = getEditableWindow(atCutoff, "Asia/Kolkata");
    assert.equal(win.today, "2026-12-08");
    assert.equal(win.gracePeriodActive, false);
    assert.equal(win.graceDate, null);
    assert.deepEqual(win.editableDates, ["2026-12-08"]);

    assert.equal(isDateEditable("2026-12-07", atCutoff, "Asia/Kolkata"), false);
    assert.equal(isDateEditable("2026-12-08", atCutoff, "Asia/Kolkata"), true);
  });

  it("resolves invalid time zones safely to UTC", () => {
    assert.equal(resolveTimeZone("Asia/Kolkata"), "Asia/Kolkata");
    assert.equal(resolveTimeZone("Mars/Olympus"), "UTC");
    assert.equal(resolveTimeZone(""), "UTC");
  });

  it("counts words accurately", () => {
    assert.equal(countWords(""), 0);
    assert.equal(countWords("   \n\t  "), 0);
    assert.equal(countWords("one two   three\nfour"), 4);
    assert.equal(countWords(Array(200).fill("word").join(" ")), 200);
  });

  it("computes month bounds and streaks", () => {
    assert.deepEqual(getMonthBounds("2024-02-15"), {
      from: "2024-02-01",
      to: "2024-02-29",
    });

    assert.equal(
      calculateCurrentStreak(["2026-12-07", "2026-12-06", "2026-12-04"], "2026-12-08"),
      2
    );
    assert.equal(
      calculateCurrentStreak(["2026-12-08", "2026-12-07", "2026-12-06"], "2026-12-08"),
      3
    );
    assert.equal(
      calculateCurrentStreak(["2026-12-05", "2026-12-04"], "2026-12-08"),
      0
    );
  });
});
