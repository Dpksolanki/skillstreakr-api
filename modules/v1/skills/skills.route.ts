import express from "express";
import { dispatcher } from "../../../middleware/index.js";
import { listSkills } from "./skills.controller.js";

const router = express.Router();

// Mounted at /v1/skills behind currentUser (modules/v1/index.ts).
router.get("/", (req, res, next) => dispatcher(req, res, next, listSkills));

export default router;
