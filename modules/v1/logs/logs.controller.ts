import type { Request } from "express";
import { requireUser } from "../../../middleware/index.js";
import { parseInput } from "../../../utils/validate.js";
import { createLogEntryBodySchema } from "./logs.schema.js";
import LogsService from "./logs.service.js";

const logsService = new LogsService();

// No try/catch here: the dispatcher catches every error (including a 400 from parseInput) and passes it to handleError.

/** POST /v1/logs/entries — log a practice session on one of my active skills, for my local "today"; 201. */
const createLogEntry = (req: Request) => {
  const user = requireUser(req);
  const body = parseInput(createLogEntryBodySchema, req.body);
  return logsService.createEntry(user, body, req.log);
};

export { createLogEntry };
