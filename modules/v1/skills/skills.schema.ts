import { z } from "zod";
import { SKILL_TEMPLATES } from "../../../db/schema/index.js";

// The ?status= values for GET /v1/skills, written once and shared with the repository.
export const SKILL_LIST_STATUSES = ["active", "archived", "all"] as const;

export const listSkillsQuerySchema = z.object({
  status: z.enum(SKILL_LIST_STATUSES).default("active"),
});

export type ListSkillsQuery = z.output<typeof listSkillsQuerySchema>;

// /v1/skills/:id — the id must be a UUID, so "abc" is a 400 before any database query.
export const skillIdParamsSchema = z.object({
  id: z.uuid(),
});

export type SkillIdParams = z.output<typeof skillIdParamsSchema>;

// POST /v1/skills body. No userId on purpose: unknown keys are dropped, the owner comes from the login.
// Limits match the database CHECK rules in db/schema/skills.ts.
export const createSkillBodySchema = z.object({
  name: z.string().trim().min(1, "Skill name cannot be empty").max(60, "Skill name cannot exceed 60 characters"),
  template: z.enum(SKILL_TEMPLATES).default("general"),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Color must be a hex code like #22c55e")
    .nullable()
    .default(null),
  dailyGoalMinutes: z.number().int().min(1).max(1440).nullable().default(null),
  details: z.record(z.string(), z.unknown()).default({}),
});

export type CreateSkillBody = z.output<typeof createSkillBodySchema>;
