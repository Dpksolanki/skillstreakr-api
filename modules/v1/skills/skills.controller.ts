import type { Request } from "express";
import { requireUser } from "../../../middleware/index.js";
import { parseInput } from "../../../utils/validate.js";
import { createSkillBodySchema, listSkillsQuerySchema, skillIdParamsSchema } from "./skills.schema.js";
import SkillsService from "./skills.service.js";

const skillsService = new SkillsService();

// No try/catch here: the dispatcher catches every error (including a 400 from parseInput) and passes it to handleError.

/** GET /v1/skills?status=active|archived|all — my skills, active by default. */
const listSkills = (req: Request) => {
  const user = requireUser(req);
  const query = parseInput(listSkillsQuerySchema, req.query);
  return skillsService.list(user.id, query, req.log);
};

/** GET /v1/skills/:id — one of my skills (archived ones too); 404 if it isn't mine. */
const getSkill = (req: Request) => {
  const user = requireUser(req);
  const params = parseInput(skillIdParamsSchema, req.params);
  return skillsService.getById(user.id, params.id, req.log);
};

/** POST /v1/skills — create a skill for the current user; 201 with the new skill. */
const createSkill = (req: Request) => {
  const user = requireUser(req);
  const body = parseInput(createSkillBodySchema, req.body);
  return skillsService.create(user.id, body, req.log);
};

export { listSkills, getSkill, createSkill };
