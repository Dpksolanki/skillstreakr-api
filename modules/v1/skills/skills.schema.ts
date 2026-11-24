import { z } from "zod";

// The ?status= values for GET /v1/skills, written once and shared with the repository.
export const SKILL_LIST_STATUSES = ["active", "archived", "all"] as const;

export const listSkillsQuerySchema = z.object({
  status: z.enum(SKILL_LIST_STATUSES).default("active"),
});

export type ListSkillsQuery = z.output<typeof listSkillsQuerySchema>;
