import express from "express";
import { dispatcher } from "../../../middleware/index.js";
import { getSkill, listSkills } from "./skills.controller.js";

const router = express.Router();

// Mounted at /v1/skills behind currentUser (modules/v1/index.ts).
router.get("/", (req, res, next) => dispatcher(req, res, next, listSkills));
router.get("/:id", (req, res, next) => dispatcher(req, res, next, getSkill));

export default router;
