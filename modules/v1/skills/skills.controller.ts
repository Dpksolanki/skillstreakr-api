import type { Request } from "express";
import { requireUser } from "../../../middleware/index.js";
import { parseInput } from "../../../utils/validate.js";
import { listSkillsQuerySchema } from "./skills.schema.js";
import SkillsService from "./skills.service.js";

const skillsService = new SkillsService();

// No try/catch here: the dispatcher catches every error (including a 400 from parseInput) and passes it to handleError.

/** GET /v1/skills?status=active|archived|all — my skills, active by default. */
const listSkills = (req: Request) => {
  const user = requireUser(req);
  const query = parseInput(listSkillsQuerySchema, req.query);
  return skillsService.list(user.id, query, req.log);
};

export { listSkills };
