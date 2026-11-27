import express from "express";
import { CREATED } from "../../../helper/index.js";
import { dispatcher } from "../../../middleware/index.js";
import {
  archiveSkill,
  createSkill,
  getSkill,
  listSkills,
  restoreSkill,
  updateSkill,
} from "./skills.controller.js";

const router = express.Router();

// Mounted at /v1/skills behind currentUser (modules/v1/index.ts).
router.get("/", (req, res, next) => dispatcher(req, res, next, listSkills));
router.get("/:id", (req, res, next) => dispatcher(req, res, next, getSkill));
router.post("/", (req, res, next) =>
  dispatcher(req, res, next, createSkill, CREATED)
);
// PATCH, not PUT: only the fields sent change (PUT would mean "replace the whole skill").
router.patch("/:id", (req, res, next) =>
  dispatcher(req, res, next, updateSkill)
);
// POST: archive is an action ("do this"), not an edit of fields the client sends.
router.post("/:id/archive", (req, res, next) =>
  dispatcher(req, res, next, archiveSkill)
);
router.post("/:id/restore", (req, res, next) =>
  dispatcher(req, res, next, restoreSkill)
);

export default router;
