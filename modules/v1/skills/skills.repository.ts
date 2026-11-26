import { and, asc, eq, isNotNull, isNull, type SQL } from "drizzle-orm";
import { db } from "../../../db/index.js";
import { skills, type Skill } from "../../../db/schema/index.js";
import type { CreateSkillBody, ListSkillsQuery } from "./skills.schema.js";

// Which archive condition each ?status= adds; "all" adds none (and() skips undefined).
const ARCHIVE_FILTERS: Record<ListSkillsQuery["status"], () => SQL | undefined> = {
  active: () => isNull(skills.archivedAt),
  archived: () => isNotNull(skills.archivedAt),
  all: () => undefined,
};

// Queries only: no business rules. Every query is scoped to the user.
class SkillsRepository {
  listByUser(userId: string, status: ListSkillsQuery["status"]): Promise<Skill[]> {
    return db
      .select()
      .from(skills)
      .where(and(eq(skills.userId, userId), ARCHIVE_FILTERS[status]()))
      .orderBy(asc(skills.name));
  }

  // Both conditions on purpose: id alone would let any user read any skill (IDOR).
  async findByIdForUser(userId: string, skillId: string): Promise<Skill | undefined> {
    const [skill] = await db
      .select()
      .from(skills)
      .where(and(eq(skills.id, skillId), eq(skills.userId, userId)))
      .limit(1);
    return skill;
  }

  async createForUser(userId: string, body: CreateSkillBody): Promise<Skill> {
    // userId after the spread, so the logged-in user always wins over anything in the body.
    const [skill] = await db
      .insert(skills)
      .values({ ...body, userId })
      .returning();
    // Insert ... returning always gives one row or throws; this only guards against a bug.
    if (!skill) throw new Error("Insert into skills returned no row");
    return skill;
  }
}

export default SkillsRepository;
