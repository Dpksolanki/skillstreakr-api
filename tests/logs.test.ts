import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import app from "../app.js";
import type { LogEntry, Skill, User } from "../db/schema/index.js";
import { ErrorHandler, NOT_FOUND } from "../helper/index.js";
import LogsRepository from "../modules/v1/logs/logs.repository.js";
import SkillsService from "../modules/v1/skills/skills.service.js";
import UsersRepository from "../modules/v1/users/users.repository.js";
import { getLocalDate } from "../utils/date.js";

// Repositories and the skills service are replaced with fakes, so these tests need no database.
const devUser: User = {
  id: "0193a1c2-0000-7000-8000-000000000001",
  email: "dev@skillstreakr.local",
  emailVerifiedAt: null,
  passwordHash: null,
  name: "Dev User",
  timezone: "Asia/Kolkata",
  dailyGoalMinutes: 120,
  role: "user",
  plan: "free",
  createdAt: new Date("2026-11-24T00:00:00Z"),
  updatedAt: new Date("2026-11-24T00:00:00Z"),
};

const dsa: Skill = {
  id: "0193a1c2-0000-7000-8000-0000000000a1",
  userId: devUser.id,
  name: "DSA",
  template: "practice",
  color: "#22c55e",
  dailyGoalMinutes: 60,
  details: {},
  archivedAt: null,
  createdAt: new Date("2026-11-24T00:00:00Z"),
  updatedAt: new Date("2026-11-24T00:00:00Z"),
};

const entry: LogEntry = {
  id: "0193a1c2-0000-7000-8000-0000000000e1",
  dailyLogId: "0193a1c2-0000-7000-8000-0000000000d1",
  userId: devUser.id,
  skillId: dsa.id,
  minutes: 60,
  kind: "practice",
  note: "sliding window",
  createdAt: new Date("2026-11-28T04:00:00Z"),
  updatedAt: new Date("2026-11-28T04:00:00Z"),
};

const post = (body: object) => request(app).post("/v1/logs/entries").send(body);

beforeEach(() => {
  vi.spyOn(UsersRepository.prototype, "findByEmail").mockResolvedValue(devUser);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("POST /v1/logs/entries", () => {
  it("logs a session for my local today and answers 201", async () => {
    vi.spyOn(SkillsService.prototype, "getById").mockResolvedValue(dsa);
    const createEntry = vi
      .spyOn(LogsRepository.prototype, "createEntry")
      .mockResolvedValue(entry);

    const res = await post({
      skillId: dsa.id,
      minutes: 60,
      kind: "practice",
      note: "sliding window",
    });

    const today = getLocalDate(devUser.timezone);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      id: entry.id,
      minutes: 60,
      logDate: today,
    });
    // The day comes from the user's timezone; the body is the cleaned one.
    expect(createEntry).toHaveBeenCalledWith(devUser.id, today, {
      skillId: dsa.id,
      minutes: 60,
      kind: "practice",
      note: "sliding window",
    });
  });

  it("ignores userId and logDate sent in the body", async () => {
    vi.spyOn(SkillsService.prototype, "getById").mockResolvedValue(dsa);
    const createEntry = vi
      .spyOn(LogsRepository.prototype, "createEntry")
      .mockResolvedValue(entry);

    await post({
      skillId: dsa.id,
      minutes: 30,
      userId: "0193a1c2-0000-7000-8000-000000000999",
      logDate: "2026-11-01",
    });

    expect(createEntry).toHaveBeenCalledWith(
      devUser.id,
      getLocalDate(devUser.timezone),
      { skillId: dsa.id, minutes: 30, kind: "study", note: null }
    );
  });

  it("returns 400 for bad input, without touching the database", async () => {
    const getById = vi.spyOn(SkillsService.prototype, "getById");
    const createEntry = vi.spyOn(LogsRepository.prototype, "createEntry");

    for (const body of [
      { skillId: dsa.id, minutes: 0 },
      { skillId: dsa.id, minutes: 2000 },
      { skillId: dsa.id, minutes: "60" },
      { skillId: "abc", minutes: 60 },
      { minutes: 60 },
      { skillId: dsa.id, minutes: 60, kind: "dance" },
    ]) {
      const res = await post(body);
      expect(res.status).toBe(400);
    }
    expect(getById).not.toHaveBeenCalled();
    expect(createEntry).not.toHaveBeenCalled();
  });

  it("returns 404 when the skill doesn't exist or isn't mine", async () => {
    vi.spyOn(SkillsService.prototype, "getById").mockRejectedValue(
      new ErrorHandler(NOT_FOUND, "Skill not found")
    );
    const createEntry = vi.spyOn(LogsRepository.prototype, "createEntry");

    const res = await post({ skillId: dsa.id, minutes: 30 });

    expect(res.status).toBe(404);
    expect(res.body.message).toBe("Skill not found");
    expect(createEntry).not.toHaveBeenCalled();
  });

  it("returns 409 when the skill is archived, without creating an entry", async () => {
    vi.spyOn(SkillsService.prototype, "getById").mockResolvedValue({
      ...dsa,
      archivedAt: new Date("2026-11-01T09:00:00Z"),
    });
    const createEntry = vi.spyOn(LogsRepository.prototype, "createEntry");

    const res = await post({ skillId: dsa.id, minutes: 30 });

    expect(res.status).toBe(409);
    expect(res.body.message).toBe("Skill is archived. Restore it first.");
    expect(createEntry).not.toHaveBeenCalled();
  });

  it("returns 409 when the database rejects the entry (skill deleted meanwhile)", async () => {
    vi.spyOn(SkillsService.prototype, "getById").mockResolvedValue(dsa);
    vi.spyOn(LogsRepository.prototype, "createEntry").mockRejectedValue(
      Object.assign(new Error("Failed query"), { cause: { code: "23503" } })
    );

    const res = await post({ skillId: dsa.id, minutes: 30 });

    expect(res.status).toBe(409);
  });

  it("returns 500 with a safe message when the database fails", async () => {
    vi.spyOn(SkillsService.prototype, "getById").mockResolvedValue(dsa);
    vi.spyOn(LogsRepository.prototype, "createEntry").mockRejectedValue(
      new Error("connection lost")
    );

    const res = await post({ skillId: dsa.id, minutes: 30 });

    expect(res.status).toBe(500);
    expect(res.body.message).toBe("Something went wrong");
  });
});
