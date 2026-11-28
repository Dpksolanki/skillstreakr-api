import type { Request } from "express";
import { requireUser } from "../../../middleware/index.js";
import { parseInput } from "../../../utils/validate.js";
import {
  createSkillBodySchema,
  listSkillsQuerySchema,
  skillIdParamsSchema,
  updateSkillBodySchema,
} from "./skills.schema.js";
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

/** PATCH /v1/skills/:id — change the name, color, goal or details of one of my active skills. */
const updateSkill = (req: Request) => {
  const user = requireUser(req);
  const params = parseInput(skillIdParamsSchema, req.params);
  const body = parseInput(updateSkillBodySchema, req.body);
  return skillsService.update(user.id, params.id, body, req.log);
};

/** POST /v1/skills/:id/archive — hide one of my skills, keeping its history; archiving twice is fine. */
const archiveSkill = (req: Request) => {
  const user = requireUser(req);
  const params = parseInput(skillIdParamsSchema, req.params);
  return skillsService.archive(user.id, params.id, req.log);
};

/** POST /v1/skills/:id/restore — bring back one of my archived skills; 409 if an active one has its name. */
const restoreSkill = (req: Request) => {
  const user = requireUser(req);
  const params = parseInput(skillIdParamsSchema, req.params);
  return skillsService.restore(user.id, params.id, req.log);
};

export {
  listSkills,
  getSkill,
  createSkill,
  updateSkill,
  archiveSkill,
  restoreSkill,
};
