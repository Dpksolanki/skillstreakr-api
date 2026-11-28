import express from "express";
import { CREATED } from "../../../helper/index.js";
import { dispatcher } from "../../../middleware/index.js";
import { createLogEntry } from "./logs.controller.js";

const router = express.Router();

// Mounted at /v1/logs behind currentUser (modules/v1/index.ts).
router.post("/entries", (req, res, next) =>
  dispatcher(req, res, next, createLogEntry, CREATED)
);

export default router;
