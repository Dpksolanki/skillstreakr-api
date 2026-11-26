import express from "express";
import { CREATED } from "../../../helper/index.js";
import { dispatcher } from "../../../middleware/index.js";
import { createSkill, getSkill, listSkills } from "./skills.controller.js";

const router = express.Router();

// Mounted at /v1/skills behind currentUser (modules/v1/index.ts).
router.get("/", (req, res, next) => dispatcher(req, res, next, listSkills));
router.get("/:id", (req, res, next) => dispatcher(req, res, next, getSkill));
router.post("/", (req, res, next) => dispatcher(req, res, next, createSkill, CREATED));

export default router;
