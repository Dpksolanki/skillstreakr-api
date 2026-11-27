import type { Logger } from "pino";
import type { Skill } from "../../../db/schema/index.js";
import {
  CONFLICT,
  ErrorHandler,
  mapDatabaseError,
  NOT_FOUND,
} from "../../../helper/index.js";
import type {
  CreateSkillBody,
  ListSkillsQuery,
  UpdateSkillBody,
} from "./skills.schema.js";
import SkillsRepository from "./skills.repository.js";

class SkillsService {
  private readonly repository: SkillsRepository;

  constructor(repository: SkillsRepository = new SkillsRepository()) {
    this.repository = repository;
  }

  async list(
    userId: string,
    query: ListSkillsQuery,
    log: Logger
  ): Promise<Skill[]> {
    const baseLog = {
      service: "skills",
      module: "list_skills",
      userId,
      status: query.status,
    };

    try {
      const userSkills = await this.repository.listByUser(userId, query.status);
      log.info(
        {
          ...baseLog,
          step: "FETCH_SKILLS_FROM_DB",
          count: userSkills.length,
        },
        "Skills fetched"
      );
      return userSkills;
    } catch (error) {
      log.error(
        { ...baseLog, step: "FETCH_SKILLS_FROM_DB", error },
        "Failed to fetch skills"
      );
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
      log.error(
        { ...baseLog, step: "FETCH_SKILL_FROM_DB", error },
        "Failed to fetch skill"
      );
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

  async create(
    userId: string,
    body: CreateSkillBody,
    log: Logger
  ): Promise<Skill> {
    const baseLog = {
      service: "skills",
      module: "create_skill",
      userId,
      name: body.name,
      template: body.template,
    };

    // try/catch only around the database call.
    let skill: Skill;
    try {
      skill = await this.repository.createForUser(userId, body);
    } catch (error) {
      // A known constraint error (e.g. duplicate name -> 409) is the user's mistake, not a failure.
      if (mapDatabaseError(error)) {
        log.warn(
          { ...baseLog, step: "CREATE_SKILL_IN_DB", error },
          "Skill rejected by a database rule"
        );
      } else {
        log.error(
          { ...baseLog, step: "CREATE_SKILL_IN_DB", error },
          "Failed to create skill"
        );
      }
      throw error;
    }

    log.info(
      { ...baseLog, step: "CREATE_SKILL_IN_DB", skillId: skill.id },
      "Skill created"
    );
    return skill;
  }

  async update(
    userId: string,
    skillId: string,
    changes: UpdateSkillBody,
    log: Logger
  ): Promise<Skill> {
    // Log which fields changed, not their values (details may hold personal data later).
    const baseLog = {
      service: "skills",
      module: "update_skill",
      userId,
      skillId,
      fields: Object.keys(changes),
    };

    // The WHERE (mine + active) is enforced by the database in one statement, so there's no race.
    let updated: Skill | undefined;
    try {
      updated = await this.repository.updateForUser(userId, skillId, changes);
    } catch (error) {
      // A duplicate name (-> 409) is the user's mistake, not a failure.
      if (mapDatabaseError(error)) {
        log.warn(
          { ...baseLog, step: "UPDATE_SKILL_IN_DB", error },
          "Skill update rejected by a database rule"
        );
      } else {
        log.error(
          { ...baseLog, step: "UPDATE_SKILL_IN_DB", error },
          "Failed to update skill"
        );
      }
      throw error;
    }

    if (updated) {
      log.info({ ...baseLog, step: "UPDATE_SKILL_IN_DB" }, "Skill updated");
      return updated;
    }

    // Nothing matched: read once only to choose the right error.
    let existing: Skill | undefined;
    try {
      existing = await this.repository.findByIdForUser(userId, skillId);
    } catch (error) {
      log.error(
        { ...baseLog, step: "FETCH_SKILL_FROM_DB", error },
        "Failed to fetch skill"
      );
      throw error;
    }

    if (!existing) {
      log.warn({ ...baseLog, step: "SKILL_NOT_FOUND" }, "Skill not found");
      throw new ErrorHandler(NOT_FOUND, "Skill not found");
    }

    // It exists and is mine, but the update didn't match: it's archived.
    log.warn({ ...baseLog, step: "SKILL_ARCHIVED" }, "Skill is archived");
    throw new ErrorHandler(CONFLICT, "Skill is archived. Restore it first.");
  }

  async archive(userId: string, skillId: string, log: Logger): Promise<Skill> {
    const baseLog = {
      service: "skills",
      module: "archive_skill",
      userId,
      skillId,
    };

    let archived: Skill | undefined;
    try {
      archived = await this.repository.archiveForUser(userId, skillId);
    } catch (error) {
      log.error(
        { ...baseLog, step: "ARCHIVE_SKILL_IN_DB", error },
        "Failed to archive skill"
      );
      throw error;
    }

    if (archived) {
      log.info({ ...baseLog, step: "ARCHIVE_SKILL_IN_DB" }, "Skill archived");
      return archived;
    }

    // Nothing matched: read once only to choose the right error.
    let existing: Skill | undefined;
    try {
      existing = await this.repository.findByIdForUser(userId, skillId);
    } catch (error) {
      log.error(
        { ...baseLog, step: "FETCH_SKILL_FROM_DB", error },
        "Failed to fetch skill"
      );
      throw error;
    }

    if (!existing) {
      log.warn({ ...baseLog, step: "SKILL_NOT_FOUND" }, "Skill not found");
      throw new ErrorHandler(NOT_FOUND, "Skill not found");
    }

    // It exists and is mine, but the archive didn't match: it's already archived. The user already has
    // what they asked for, so answer 200 with it (idempotent), keeping the first archive time.
    log.info(
      { ...baseLog, step: "SKILL_ALREADY_ARCHIVED" },
      "Skill was already archived"
    );
    return existing;
  }

  async restore(userId: string, skillId: string, log: Logger): Promise<Skill> {
    const baseLog = {
      service: "skills",
      module: "restore_skill",
      userId,
      skillId,
    };

    let restored: Skill | undefined;
    try {
      restored = await this.repository.restoreForUser(userId, skillId);
    } catch (error) {
      // An active skill with the same name already exists (-> 409): the user's case, not a failure.
      if (mapDatabaseError(error)) {
        log.warn(
          { ...baseLog, step: "RESTORE_SKILL_IN_DB", error },
          "Skill restore rejected by a database rule"
        );
      } else {
        log.error(
          { ...baseLog, step: "RESTORE_SKILL_IN_DB", error },
          "Failed to restore skill"
        );
      }
      throw error;
    }

    if (restored) {
      log.info({ ...baseLog, step: "RESTORE_SKILL_IN_DB" }, "Skill restored");
      return restored;
    }

    // Nothing matched: read once only to choose the right answer.
    let existing: Skill | undefined;
    try {
      existing = await this.repository.findByIdForUser(userId, skillId);
    } catch (error) {
      log.error(
        { ...baseLog, step: "FETCH_SKILL_FROM_DB", error },
        "Failed to fetch skill"
      );
      throw error;
    }

    if (!existing) {
      log.warn({ ...baseLog, step: "SKILL_NOT_FOUND" }, "Skill not found");
      throw new ErrorHandler(NOT_FOUND, "Skill not found");
    }

    // It exists and is mine but is already active: the user already has what they asked for (idempotent).
    log.info(
      { ...baseLog, step: "SKILL_ALREADY_ACTIVE" },
      "Skill was already active"
    );
    return existing;
  }
}

export default SkillsService;
