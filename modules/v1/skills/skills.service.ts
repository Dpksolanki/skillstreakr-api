import type { Logger } from "pino";
import type { Skill } from "../../../db/schema/index.js";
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
}

export default SkillsService;
