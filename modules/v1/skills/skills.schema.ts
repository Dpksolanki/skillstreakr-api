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

// Rules for each editable field, written once. Limits match the database CHECK rules in db/schema/skills.ts.
// No defaults here: create adds them; update must not, or a PATCH would wipe the fields it didn't send.
const skillFields = {
  name: z
    .string()
    .trim()
    .min(1, "Skill name cannot be empty")
    .max(60, "Skill name cannot exceed 60 characters"),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Color must be a hex code like #22c55e")
    .nullable(),
  dailyGoalMinutes: z.number().int().min(1).max(1440).nullable(),
  details: z.record(z.string(), z.unknown()),
};
// POST /v1/skills body. No userId on purpose: unknown keys are dropped, the owner comes from the login.
export const createSkillBodySchema = z.object({
  name: skillFields.name,
  template: z.enum(SKILL_TEMPLATES).default("general"),
  color: skillFields.color.default(null),
  dailyGoalMinutes: skillFields.dailyGoalMinutes.default(null),
  details: skillFields.details.default({}),
});
export type CreateSkillBody = z.output<typeof createSkillBodySchema>;

// PATCH /v1/skills/:id body: only the fields that were sent. No template (it can't change), at least one field.
export const updateSkillBodySchema = z
  .object(skillFields)
  .partial()
  .refine((body) => Object.keys(body).length > 0, {
    message: "Send at least one field to update",
  });

export type UpdateSkillBody = z.output<typeof updateSkillBodySchema>;
