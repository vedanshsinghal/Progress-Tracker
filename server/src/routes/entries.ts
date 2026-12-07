import { Router, type Request, type Response } from "express";
import { getAuth } from "@clerk/express";
import { DayStatus, type Entry } from "../generated/prisma/client.js";
import { prisma } from "../db.js";
import {
  calculateCurrentStreak,
  countWords,
  getEditableWindow,
  getMonthBounds,
  isDateEditable,
  isValidDateString,
  MAX_NOTE_WORDS,
  resolveTimeZone,
} from "../utils/dateWindow.js";

export const entriesRouter = Router();

interface SerializedEntry {
  id: string;
  date: string;
  status: "green" | "red";
  note: string;
  updatedAt: string;
}

function serializeEntry(entry: Entry): SerializedEntry {
  return {
    id: entry.id,
    date: entry.date,
    status: entry.status === DayStatus.GREEN ? "green" : "red",
    note: entry.note,
    updatedAt: entry.updatedAt.toISOString(),
  };
}

function getRequestTimeZone(req: Request): string {
  const header = req.header("x-timezone");
  return resolveTimeZone(header);
}

function requireUserId(req: Request, res: Response): string | null {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return null;
  }
  return userId;
}

entriesRouter.get("/", async (req: Request, res: Response, next) => {
  try {
    const userId = requireUserId(req, res);
    if (!userId) return;

    const now = new Date();
    const timeZone = getRequestTimeZone(req);
    const window = getEditableWindow(now, timeZone);

    const rawFrom = typeof req.query.from === "string" ? req.query.from : null;
    const rawTo = typeof req.query.to === "string" ? req.query.to : null;
    const defaultBounds = getMonthBounds(window.today);

    const from = rawFrom ?? defaultBounds.from;
    const to = rawTo ?? defaultBounds.to;

    if (!isValidDateString(from) || !isValidDateString(to) || from > to) {
      res.status(400).json({
        error: "Invalid date range. Use YYYY-MM-DD for 'from' and 'to' with from <= to.",
      });
      return;
    }

    const [entries, greenEntries] = await Promise.all([
      prisma.entry.findMany({
        where: {
          userId,
          date: { gte: from, lte: to },
        },
        orderBy: { date: "asc" },
      }),
      prisma.entry.findMany({
        where: {
          userId,
          status: DayStatus.GREEN,
          date: { lte: window.today },
        },
        select: { date: true },
        orderBy: { date: "desc" },
        take: 400,
      }),
    ]);

    const currentStreak = calculateCurrentStreak(
      greenEntries.map((e) => e.date),
      window.today
    );

    res.json({
      entries: entries.map(serializeEntry),
      window,
      stats: {
        currentStreak,
      },
    });
  } catch (err) {
    next(err);
  }
});

entriesRouter.put("/:date", async (req: Request, res: Response, next) => {
  try {
    const userId = requireUserId(req, res);
    if (!userId) return;

    const date = req.params.date;
    if (!isValidDateString(date)) {
      res.status(400).json({ error: "Invalid date format. Expected YYYY-MM-DD." });
      return;
    }

    const now = new Date();
    const timeZone = getRequestTimeZone(req);
    if (!isDateEditable(date, now, timeZone)) {
      res.status(403).json({
        error:
          "This day is locked. Only today (and yesterday before 3:00 AM local time) can be edited.",
      });
      return;
    }

    const body = req.body as { status?: unknown; note?: unknown };
    if (body.status !== "green" && body.status !== "red") {
      res.status(400).json({ error: "Status must be 'green' or 'red'." });
      return;
    }

    if (body.note !== undefined && typeof body.note !== "string") {
      res.status(400).json({ error: "Note must be a string." });
      return;
    }

    const note = (body.note ?? "").trim();
    const words = countWords(note);
    if (words > MAX_NOTE_WORDS) {
      res.status(400).json({
        error: `Note cannot exceed ${MAX_NOTE_WORDS} words (received ${words}).`,
      });
      return;
    }

    const status = body.status === "green" ? DayStatus.GREEN : DayStatus.RED;

    const entry = await prisma.entry.upsert({
      where: {
        userId_date: { userId, date },
      },
      create: {
        userId,
        date,
        status,
        note,
      },
      update: {
        status,
        note,
      },
    });

    res.json({
      entry: serializeEntry(entry),
      window: getEditableWindow(now, timeZone),
    });
  } catch (err) {
    next(err);
  }
});

entriesRouter.delete("/:date", async (req: Request, res: Response, next) => {
  try {
    const userId = requireUserId(req, res);
    if (!userId) return;

    const date = req.params.date;
    if (!isValidDateString(date)) {
      res.status(400).json({ error: "Invalid date format. Expected YYYY-MM-DD." });
      return;
    }

    const now = new Date();
    const timeZone = getRequestTimeZone(req);
    if (!isDateEditable(date, now, timeZone)) {
      res.status(403).json({
        error:
          "This day is locked. Only today (and yesterday before 3:00 AM local time) can be cleared.",
      });
      return;
    }

    await prisma.entry.deleteMany({
      where: { userId, date },
    });

    res.json({
      deleted: true,
      date,
      window: getEditableWindow(now, timeZone),
    });
  } catch (err) {
    next(err);
  }
});
