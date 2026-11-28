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

const guitar: Skill = {
  ...dsa,
  id: "0193a1c2-0000-7000-8000-0000000000a2",
  name: "Guitar",
  archivedAt: new Date(),
};

beforeEach(() => {
  vi.spyOn(UsersRepository.prototype, "findByEmail").mockResolvedValue(devUser);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("GET /v1/skills", () => {
  it("returns my active skills by default", async () => {
    const listByUser = vi
      .spyOn(SkillsRepository.prototype, "listByUser")
      .mockResolvedValue([dsa]);

    const res = await request(app).get("/v1/skills");

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toMatchObject({ id: dsa.id, name: "DSA" });
    expect(listByUser).toHaveBeenCalledWith(devUser.id, "active");
  });

  it("returns archived skills with ?status=archived", async () => {
    const listByUser = vi
      .spyOn(SkillsRepository.prototype, "listByUser")
      .mockResolvedValue([guitar]);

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
    vi.spyOn(UsersRepository.prototype, "findByEmail").mockResolvedValue(
      undefined
    );

    const res = await request(app).get("/v1/skills");

    expect(res.status).toBe(401);
  });

  it("returns 500 with a safe message when the database fails", async () => {
    vi.spyOn(SkillsRepository.prototype, "listByUser").mockRejectedValue(
      new Error("connection lost")
    );

    const res = await request(app).get("/v1/skills");

    expect(res.status).toBe(500);
    expect(res.body.message).toBe("Something went wrong");
  });
});

describe("GET /v1/skills/:id", () => {
  it("returns my skill, looked up with my user id (no IDOR)", async () => {
    const findByIdForUser = vi
      .spyOn(SkillsRepository.prototype, "findByIdForUser")
      .mockResolvedValue(dsa);

    const res = await request(app).get(`/v1/skills/${dsa.id}`);

    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(dsa.id);
    expect(findByIdForUser).toHaveBeenCalledWith(devUser.id, dsa.id);
  });

  it("returns an archived skill too", async () => {
    vi.spyOn(SkillsRepository.prototype, "findByIdForUser").mockResolvedValue(
      guitar
    );

    const res = await request(app).get(`/v1/skills/${guitar.id}`);

    expect(res.status).toBe(200);
    expect(res.body.data.archivedAt).not.toBeNull();
  });

  it("returns 404 when the skill doesn't exist or isn't mine", async () => {
    vi.spyOn(SkillsRepository.prototype, "findByIdForUser").mockResolvedValue(
      undefined
    );

    const res = await request(app).get(`/v1/skills/${dsa.id}`);

    expect(res.status).toBe(404);
    expect(res.body.message).toBe("Skill not found");
  });

  it("returns 400 for an id that is not a UUID, without touching the database", async () => {
    const findByIdForUser = vi.spyOn(
      SkillsRepository.prototype,
      "findByIdForUser"
    );

    const res = await request(app).get("/v1/skills/abc");

    expect(res.status).toBe(400);
    expect(res.body.errors.fieldErrors.id).toBeDefined();
    expect(findByIdForUser).not.toHaveBeenCalled();
  });

  it("returns 500 with a safe message when the database fails", async () => {
    vi.spyOn(SkillsRepository.prototype, "findByIdForUser").mockRejectedValue(
      new Error("db down")
    );

    const res = await request(app).get(`/v1/skills/${dsa.id}`);

    expect(res.status).toBe(500);
    expect(res.body.message).toBe("Something went wrong");
  });
});

describe("PATCH /v1/skills/:id", () => {
  const patch = (id: string, body: object) =>
    request(app).patch(`/v1/skills/${id}`).send(body);

  it("changes only the fields that were sent, for my skill", async () => {
    const updateForUser = vi
      .spyOn(SkillsRepository.prototype, "updateForUser")
      .mockResolvedValue({ ...dsa, name: "DSA 2" });

    const res = await patch(dsa.id, { name: "DSA 2" });

    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe("DSA 2");
    // Only name: color, goal and details are not wiped.
    expect(updateForUser).toHaveBeenCalledWith(devUser.id, dsa.id, {
      name: "DSA 2",
    });
  });

  it("clears the color with null", async () => {
    const updateForUser = vi
      .spyOn(SkillsRepository.prototype, "updateForUser")
      .mockResolvedValue({ ...dsa, color: null });

    const res = await patch(dsa.id, { color: null });

    expect(res.status).toBe(200);
    expect(updateForUser).toHaveBeenCalledWith(devUser.id, dsa.id, {
      color: null,
    });
  });

  it("returns 400 for an empty body or a body with only template / userId", async () => {
    const updateForUser = vi.spyOn(SkillsRepository.prototype, "updateForUser");

    for (const body of [
      {},
      { template: "course" },
      { userId: "someone-else" },
    ]) {
      const res = await patch(dsa.id, body);
      expect(res.status).toBe(400);
      expect(res.body.errors.formErrors).toContain(
        "Send at least one field to update"
      );
    }
    expect(updateForUser).not.toHaveBeenCalled();
  });

  it("returns 404 when the skill doesn't exist or isn't mine", async () => {
    vi.spyOn(SkillsRepository.prototype, "updateForUser").mockResolvedValue(
      undefined
    );
    vi.spyOn(SkillsRepository.prototype, "findByIdForUser").mockResolvedValue(
      undefined
    );

    const res = await patch(dsa.id, { name: "DSA 2" });

    expect(res.status).toBe(404);
    expect(res.body.message).toBe("Skill not found");
  });

  it("returns 409 when the skill is archived", async () => {
    vi.spyOn(SkillsRepository.prototype, "updateForUser").mockResolvedValue(
      undefined
    );
    vi.spyOn(SkillsRepository.prototype, "findByIdForUser").mockResolvedValue(
      guitar
    );

    const res = await patch(guitar.id, { name: "Guitar 2" });

    expect(res.status).toBe(409);
    expect(res.body.message).toBe("Skill is archived. Restore it first.");
  });

  it("returns 409 when the new name clashes with another active skill", async () => {
    const duplicate = Object.assign(new Error("Failed query"), {
      cause: { code: "23505" },
    });
    vi.spyOn(SkillsRepository.prototype, "updateForUser").mockRejectedValue(
      duplicate
    );

    const res = await patch(dsa.id, { name: "English" });

    expect(res.status).toBe(409);
    expect(res.body.message).toBe("This already exists");
  });

  it("returns 400 for an id that is not a UUID", async () => {
    const res = await patch("abc", { name: "DSA 2" });

    expect(res.status).toBe(400);
    expect(res.body.errors.fieldErrors.id).toBeDefined();
  });
});

describe("POST /v1/skills/:id/archive", () => {
  const archive = (id: string) => request(app).post(`/v1/skills/${id}/archive`);

  it("archives my active skill", async () => {
    const archivedNow = {
      ...dsa,
      archivedAt: new Date("2026-11-27T10:00:00Z"),
    };
    const archiveForUser = vi
      .spyOn(SkillsRepository.prototype, "archiveForUser")
      .mockResolvedValue(archivedNow);

    const res = await archive(dsa.id);

    expect(res.status).toBe(200);
    expect(res.body.data.archivedAt).toBe("2026-11-27T10:00:00.000Z");
    expect(archiveForUser).toHaveBeenCalledWith(devUser.id, dsa.id);
  });

  it("returns 200 with the skill unchanged when it is already archived (idempotent)", async () => {
    vi.spyOn(SkillsRepository.prototype, "archiveForUser").mockResolvedValue(
      undefined
    );
    vi.spyOn(SkillsRepository.prototype, "findByIdForUser").mockResolvedValue(
      guitar
    );

    const res = await archive(guitar.id);

    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(guitar.id);
    expect(res.body.data.archivedAt).toBe(guitar.archivedAt?.toISOString());
  });

  it("returns 404 when the skill doesn't exist or isn't mine", async () => {
    vi.spyOn(SkillsRepository.prototype, "archiveForUser").mockResolvedValue(
      undefined
    );
    vi.spyOn(SkillsRepository.prototype, "findByIdForUser").mockResolvedValue(
      undefined
    );

    const res = await archive(dsa.id);

    expect(res.status).toBe(404);
    expect(res.body.message).toBe("Skill not found");
  });

  it("returns 400 for an id that is not a UUID, without touching the database", async () => {
    const archiveForUser = vi.spyOn(
      SkillsRepository.prototype,
      "archiveForUser"
    );

    const res = await archive("abc");

    expect(res.status).toBe(400);
    expect(archiveForUser).not.toHaveBeenCalled();
  });

  it("returns 500 with a safe message when the database fails", async () => {
    vi.spyOn(SkillsRepository.prototype, "archiveForUser").mockRejectedValue(
      new Error("db down")
    );

    const res = await archive(dsa.id);

    expect(res.status).toBe(500);
    expect(res.body.message).toBe("Something went wrong");
  });
});

describe("POST /v1/skills/:id/restore", () => {
  const restore = (id: string) => request(app).post(`/v1/skills/${id}/restore`);

  it("restores my archived skill", async () => {
    const restoreForUser = vi
      .spyOn(SkillsRepository.prototype, "restoreForUser")
      .mockResolvedValue({ ...guitar, archivedAt: null });

    const res = await restore(guitar.id);

    expect(res.status).toBe(200);
    expect(res.body.data.archivedAt).toBeNull();
    expect(restoreForUser).toHaveBeenCalledWith(devUser.id, guitar.id);
  });

  it("returns 200 with the skill when it is already active (idempotent)", async () => {
    vi.spyOn(SkillsRepository.prototype, "restoreForUser").mockResolvedValue(
      undefined
    );
    vi.spyOn(SkillsRepository.prototype, "findByIdForUser").mockResolvedValue(
      dsa
    );

    const res = await restore(dsa.id);

    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(dsa.id);
  });

  it("returns 404 when the skill doesn't exist or isn't mine", async () => {
    vi.spyOn(SkillsRepository.prototype, "restoreForUser").mockResolvedValue(
      undefined
    );
    vi.spyOn(SkillsRepository.prototype, "findByIdForUser").mockResolvedValue(
      undefined
    );

    const res = await restore(guitar.id);

    expect(res.status).toBe(404);
    expect(res.body.message).toBe("Skill not found");
  });

  it("returns 409 when an active skill already has the same name", async () => {
    const duplicate = Object.assign(new Error("Failed query"), {
      cause: { code: "23505" },
    });
    vi.spyOn(SkillsRepository.prototype, "restoreForUser").mockRejectedValue(
      duplicate
    );

    const res = await restore(guitar.id);

    expect(res.status).toBe(409);
    expect(res.body.message).toBe("This already exists");
  });

  it("returns 400 for an id that is not a UUID", async () => {
    const res = await restore("abc");

    expect(res.status).toBe(400);
  });
});
