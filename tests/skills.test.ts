import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import app from "../app.js";
import type { Skill, User } from "../db/schema/index.js";
import SkillsRepository from "../modules/v1/skills/skills.repository.js";
import UsersRepository from "../modules/v1/users/users.repository.js";

// Repositories are replaced with fakes, so these tests need no database.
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

const guitar: Skill = { ...dsa, id: "0193a1c2-0000-7000-8000-0000000000a2", name: "Guitar", archivedAt: new Date() };

beforeEach(() => {
  vi.spyOn(UsersRepository.prototype, "findByEmail").mockResolvedValue(devUser);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("GET /v1/skills", () => {
  it("returns my active skills by default", async () => {
    const listByUser = vi.spyOn(SkillsRepository.prototype, "listByUser").mockResolvedValue([dsa]);

    const res = await request(app).get("/v1/skills");

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toMatchObject({ id: dsa.id, name: "DSA" });
    expect(listByUser).toHaveBeenCalledWith(devUser.id, "active");
  });

  it("returns archived skills with ?status=archived", async () => {
    const listByUser = vi.spyOn(SkillsRepository.prototype, "listByUser").mockResolvedValue([guitar]);

    const res = await request(app).get("/v1/skills?status=archived");

    expect(res.status).toBe(200);
    expect(res.body.data[0].name).toBe("Guitar");
    expect(listByUser).toHaveBeenCalledWith(devUser.id, "archived");
  });

  it("returns 400 for an unknown status, without touching the database", async () => {
    const listByUser = vi.spyOn(SkillsRepository.prototype, "listByUser");

    const res = await request(app).get("/v1/skills?status=deleted");

    expect(res.status).toBe(400);
    expect(res.body.errors.fieldErrors.status).toBeDefined();
    expect(listByUser).not.toHaveBeenCalled();
  });

  it("returns 401 when there is no current user", async () => {
    vi.spyOn(UsersRepository.prototype, "findByEmail").mockResolvedValue(undefined);

    const res = await request(app).get("/v1/skills");

    expect(res.status).toBe(401);
  });

  it("returns 500 with a safe message when the database fails", async () => {
    vi.spyOn(SkillsRepository.prototype, "listByUser").mockRejectedValue(new Error("connection lost"));

    const res = await request(app).get("/v1/skills");

    expect(res.status).toBe(500);
    expect(res.body.message).toBe("Something went wrong");
  });
});

describe("GET /v1/skills/:id", () => {
  it("returns my skill, looked up with my user id (no IDOR)", async () => {
    const findByIdForUser = vi.spyOn(SkillsRepository.prototype, "findByIdForUser").mockResolvedValue(dsa);

    const res = await request(app).get(`/v1/skills/${dsa.id}`);

    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(dsa.id);
    expect(findByIdForUser).toHaveBeenCalledWith(devUser.id, dsa.id);
  });

  it("returns an archived skill too", async () => {
    vi.spyOn(SkillsRepository.prototype, "findByIdForUser").mockResolvedValue(guitar);

    const res = await request(app).get(`/v1/skills/${guitar.id}`);

    expect(res.status).toBe(200);
    expect(res.body.data.archivedAt).not.toBeNull();
  });

  it("returns 404 when the skill doesn't exist or isn't mine", async () => {
    vi.spyOn(SkillsRepository.prototype, "findByIdForUser").mockResolvedValue(undefined);

    const res = await request(app).get(`/v1/skills/${dsa.id}`);

    expect(res.status).toBe(404);
    expect(res.body.message).toBe("Skill not found");
  });

  it("returns 400 for an id that is not a UUID, without touching the database", async () => {
    const findByIdForUser = vi.spyOn(SkillsRepository.prototype, "findByIdForUser");

    const res = await request(app).get("/v1/skills/abc");

    expect(res.status).toBe(400);
    expect(res.body.errors.fieldErrors.id).toBeDefined();
    expect(findByIdForUser).not.toHaveBeenCalled();
  });

  it("returns 500 with a safe message when the database fails", async () => {
    vi.spyOn(SkillsRepository.prototype, "findByIdForUser").mockRejectedValue(new Error("db down"));

    const res = await request(app).get(`/v1/skills/${dsa.id}`);

    expect(res.status).toBe(500);
    expect(res.body.message).toBe("Something went wrong");
  });
});
