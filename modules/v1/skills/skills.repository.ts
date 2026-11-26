import { and, asc, eq, isNotNull, isNull, type SQL } from "drizzle-orm";
import { db } from "../../../db/index.js";
import { skills, type Skill } from "../../../db/schema/index.js";
import type { ListSkillsQuery } from "./skills.schema.js";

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
}

export default SkillsRepository;
