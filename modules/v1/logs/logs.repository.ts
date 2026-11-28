import { and, eq } from "drizzle-orm";
import { db } from "../../../db/index.js";
import {
  dailyLogs,
  logEntries,
  type LogEntry,
} from "../../../db/schema/index.js";
import type { CreateLogEntryBody } from "./logs.schema.js";

// Queries only: no business rules. Every query is scoped to the user.
class LogsRepository {
  // The day and the entry are written in one transaction: if anything fails,
  // nothing is saved, so an empty day can never inflate the streak.
  async createEntry(
    userId: string,
    logDate: string,
    body: CreateLogEntryBody
  ): Promise<LogEntry> {
    return db.transaction(async (tx) => {
      // Create the day, or do nothing if it exists (safe even with two requests at once).
      await tx
        .insert(dailyLogs)
        .values({ userId, logDate })
        .onConflictDoNothing({ target: [dailyLogs.userId, dailyLogs.logDate] });

      // DO NOTHING returns no row when the day already existed, so read it.
      const [day] = await tx
        .select({ id: dailyLogs.id })
        .from(dailyLogs)
        .where(
          and(eq(dailyLogs.userId, userId), eq(dailyLogs.logDate, logDate))
        )
        .limit(1);
      if (!day) throw new Error("Daily log missing after upsert");

      // userId and dailyLogId after the spread, so the server's values always win.
      const [entry] = await tx
        .insert(logEntries)
        .values({ ...body, userId, dailyLogId: day.id })
        .returning();
      if (!entry) throw new Error("Insert into log_entries returned no row");

      return entry;
    });
  }
}

export default LogsRepository;
