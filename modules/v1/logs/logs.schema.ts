import { z } from "zod";
import { LOG_ENTRY_KINDS } from "../../../db/schema/index.js";

// POST /v1/logs/entries body. No userId or logDate on purpose: unknown keys are
// dropped; the user comes from the login and the day from the user's timezone.
// Limits match the database CHECK rules in db/schema/log-entries.ts.
export const createLogEntryBodySchema = z.object({
  skillId: z.uuid("Skill id must be a valid id"),
  minutes: z
    .number()
    .int("Minutes must be a whole number")
    .min(1, "Minutes must be at least 1")
    .max(1440, "Minutes cannot exceed 1440 (24 hours)"),
  kind: z.enum(LOG_ENTRY_KINDS).default("study"),
  // An empty note box becomes null, so the database never stores "".
  note: z
    .string()
    .trim()
    .max(2000, "Note cannot exceed 2000 characters")
    .transform((value) => (value === "" ? null : value))
    .nullable()
    .default(null),
});

export type CreateLogEntryBody = z.output<typeof createLogEntryBodySchema>;
