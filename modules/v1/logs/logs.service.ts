import type { Logger } from "pino";
import type { LogEntry } from "../../../db/schema/index.js";
import {
  CONFLICT,
  ErrorHandler,
  mapDatabaseError,
} from "../../../helper/index.js";
import type { AuthUser } from "../../../middleware/index.js";
import { getLocalDate } from "../../../utils/date.js";
import SkillsService from "../skills/skills.service.js";
import LogsRepository from "./logs.repository.js";
import type { CreateLogEntryBody } from "./logs.schema.js";

// The entry plus the day it belongs to (the day lives in daily_logs, not on the entry).
export type LogEntryWithDate = LogEntry & { logDate: string };

class LogsService {
  private readonly repository: LogsRepository;
  private readonly skillsService: SkillsService;

  constructor(
    repository: LogsRepository = new LogsRepository(),
    skillsService: SkillsService = new SkillsService()
  ) {
    this.repository = repository;
    this.skillsService = skillsService;
  }

  async createEntry(
    user: AuthUser,
    body: CreateLogEntryBody,
    log: Logger
  ): Promise<LogEntryWithDate> {
    // No note: it's the user's own text, which never goes into logs.
    const baseLog = {
      service: "logs",
      module: "create_log_entry",
      userId: user.id,
      skillId: body.skillId,
      minutes: body.minutes,
      kind: body.kind,
    };

    // Through the skills module, not its table. No try/catch: getById already
    // logs and throws 404 when the skill is missing or someone else's.
    const skill = await this.skillsService.getById(user.id, body.skillId, log);

    if (skill.archivedAt) {
      log.warn({ ...baseLog, step: "SKILL_ARCHIVED" }, "Skill is archived");
      throw new ErrorHandler(CONFLICT, "Skill is archived. Restore it first.");
    }

    // "Today" in the user's timezone, not the server's (UTC).
    const logDate = getLocalDate(user.timezone);

    // try/catch only around the database call.
    let entry: LogEntry;
    try {
      entry = await this.repository.createEntry(user.id, logDate, body);
    } catch (error) {
      // A known constraint error (e.g. the skill was deleted meanwhile -> 409) is not a failure.
      if (mapDatabaseError(error)) {
        log.warn(
          { ...baseLog, logDate, step: "CREATE_LOG_ENTRY_IN_DB", error },
          "Log entry rejected by a database rule"
        );
      } else {
        log.error(
          { ...baseLog, logDate, step: "CREATE_LOG_ENTRY_IN_DB", error },
          "Failed to create log entry"
        );
      }
      throw error;
    }

    log.info(
      {
        ...baseLog,
        logDate,
        step: "CREATE_LOG_ENTRY_IN_DB",
        entryId: entry.id,
      },
      "Log entry created"
    );
    return { ...entry, logDate };
  }
}

export default LogsService;
