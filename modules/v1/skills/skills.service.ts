import type { Logger } from "pino";
import type { Skill } from "../../../db/schema/index.js";
import { ErrorHandler, NOT_FOUND } from "../../../helper/index.js";
import type { ListSkillsQuery } from "./skills.schema.js";
import SkillsRepository from "./skills.repository.js";

class SkillsService {
  private readonly repository: SkillsRepository;

  constructor(repository: SkillsRepository = new SkillsRepository()) {
    this.repository = repository;
  }

  async list(userId: string, query: ListSkillsQuery, log: Logger): Promise<Skill[]> {
    const baseLog = { service: "skills", module: "list_skills", userId, status: query.status };

    try {
      const userSkills = await this.repository.listByUser(userId, query.status);
      log.info(
        {
          ...baseLog,
          step: "FETCH_SKILLS_FROM_DB",
          count: userSkills.length,
        },
        "Skills fetched",
      );
      return userSkills;
    } catch (error) {
      log.error({ ...baseLog, step: "FETCH_SKILLS_FROM_DB", error }, "Failed to fetch skills");
      // Re-throw the same error so handleError keeps its status (e.g. a Postgres 23505 -> 409).
      throw error;
    }
  }

  async getById(userId: string, skillId: string, log: Logger): Promise<Skill> {
    const baseLog = { service: "skills", module: "get_skill", userId, skillId };

    // try/catch only around what can really fail: the database call.
    let skill: Skill | undefined;
    try {
      skill = await this.repository.findByIdForUser(userId, skillId);
    } catch (error) {
      log.error({ ...baseLog, step: "FETCH_SKILL_FROM_DB", error }, "Failed to fetch skill");
      throw error;
    }

    // Same 404 for "doesn't exist" and "belongs to someone else", so ids can't be probed.
    // A 404 is an expected answer, not a failure, so it's a warning.
    if (!skill) {
      log.warn({ ...baseLog, step: "SKILL_NOT_FOUND" }, "Skill not found");
      throw new ErrorHandler(NOT_FOUND, "Skill not found");
    }

    log.info({ ...baseLog, step: "FETCH_SKILL_FROM_DB" }, "Skill fetched");
    return skill;
  }
}

export default SkillsService;
