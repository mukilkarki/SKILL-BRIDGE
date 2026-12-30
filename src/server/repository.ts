import crypto from 'node:crypto';
import type { NexoraDatabase } from './db.ts';
import type {
  AcademicYear,
  AgentMessage,
  AgentRunMode,
  AgentSession,
  AgentType,
  AssessmentRecord,
  CareerSkillSummary,
  CareerTrack,
  DashboardSummary,
  GenerationMode,
  GroundedSourceCitation,
  LearningResource,
  LearningStyle,
  PersonalizedRoadmap,
  PriorityLevel,
  ProficiencyLevel,
  ProgressActivity,
  ProgressOverview,
  ProjectRecommendation,
  RoadmapItem,
  RoadmapStage,
  SavedDiscovery,
  SkillGapAnalysis,
  StudentProfile,
  StudentSkillEntry,
  StudyBlock,
  StudyPlanRecord,
} from '../types/nexora.ts';
import { computeSkillGapAnalysis, type GeneratedRoadmapPlan } from './engines.ts';

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function calculateProfileCompletion(p: {
  fullName: string;
  college: string;
  department: string;
  academicYear: string;
  interests: string[];
  careerGoal: string;
  selectedCareerId: string | null;
  learningStyle: string;
  weeklyHours: number;
}): number {
  const checks = [
    p.fullName.trim().length >= 2,
    p.college.trim().length >= 2,
    p.department.trim().length >= 2,
    Boolean(p.academicYear),
    p.interests.length > 0,
    p.careerGoal.trim().length >= 4,
    Boolean(p.selectedCareerId),
    Boolean(p.learningStyle),
    p.weeklyHours >= 1,
  ];
  const filled = checks.filter(Boolean).length;
  return Math.round((filled / checks.length) * 100);
}

export function getOrCreateProfile(db: NexoraDatabase, userId: string, defaultName = ''): StudentProfile {
  let row = db.prepare(`SELECT * FROM profiles WHERE user_id = ?`).get(userId) as Record<string, unknown> | undefined;

  if (!row) {
    const id = `prof-${crypto.randomUUID()}`;
    db.prepare(
      `INSERT INTO profiles (id, user_id, full_name, college, department, academic_year, interests_json, career_goal, learning_style, weekly_hours, existing_skills_json, onboarding_completed)
       VALUES (?, ?, ?, '', '', 'First Year', '[]', '', 'hands-on-projects', 8, '[]', 0)`
    ).run(id, userId, defaultName);
    row = db.prepare(`SELECT * FROM profiles WHERE user_id = ?`).get(userId) as Record<string, unknown>;
  }

  return mapProfileRow(row);
}

function mapProfileRow(row: Record<string, unknown>): StudentProfile {
  const interests = safeJsonParse<string[]>(row.interests_json as string, []);
  const existingSkills = safeJsonParse<string[]>(row.existing_skills_json as string, []);
  const mapped = {
    id: String(row.id),
    userId: String(row.user_id),
    fullName: String(row.full_name ?? ''),
    college: String(row.college ?? ''),
    department: String(row.department ?? ''),
    academicYear: (row.academic_year as AcademicYear) ?? 'First Year',
    interests,
    careerGoal: String(row.career_goal ?? ''),
    selectedCareerId: (row.selected_career_id as string | null) ?? null,
    learningStyle: (row.learning_style as LearningStyle) ?? 'hands-on-projects',
    weeklyHours: Number(row.weekly_hours ?? 8),
    existingSkills,
    onboardingCompleted: Boolean(row.onboarding_completed),
    updatedAt: String(row.updated_at ?? ''),
  };

  return {
    ...mapped,
    completionPercent: calculateProfileCompletion(mapped),
  };
}

export function updateProfile(
  db: NexoraDatabase,
  userId: string,
  patch: Partial<{
    fullName: string;
    college: string;
    department: string;
    academicYear: AcademicYear;
    interests: string[];
    careerGoal: string;
    selectedCareerId: string | null;
    learningStyle: LearningStyle;
    weeklyHours: number;
    existingSkills: string[];
    onboardingCompleted: boolean;
  }>
): StudentProfile {
  const current = getOrCreateProfile(db, userId);

  const next = {
    fullName: patch.fullName !== undefined ? patch.fullName.trim() : current.fullName,
    college: patch.college !== undefined ? patch.college.trim() : current.college,
    department: patch.department !== undefined ? patch.department.trim() : current.department,
    academicYear: patch.academicYear ?? current.academicYear,
    interests: patch.interests ?? current.interests,
    careerGoal: patch.careerGoal !== undefined ? patch.careerGoal.trim() : current.careerGoal,
    selectedCareerId:
      patch.selectedCareerId !== undefined ? patch.selectedCareerId : current.selectedCareerId,
    learningStyle: patch.learningStyle ?? current.learningStyle,
    weeklyHours: patch.weeklyHours ?? current.weeklyHours,
    existingSkills: patch.existingSkills ?? current.existingSkills,
    onboardingCompleted:
      patch.onboardingCompleted !== undefined ? patch.onboardingCompleted : current.onboardingCompleted,
  };

  if (next.selectedCareerId) {
    const careerExists = db.prepare(`SELECT id FROM careers WHERE id = ?`).get(next.selectedCareerId);
    if (!careerExists) {
      throw new Error('Selected career track does not exist.');
    }
  }

  db.prepare(
    `UPDATE profiles
     SET full_name = ?, college = ?, department = ?, academic_year = ?, interests_json = ?,
         career_goal = ?, selected_career_id = ?, learning_style = ?, weekly_hours = ?,
         existing_skills_json = ?, onboarding_completed = ?, updated_at = datetime('now')
     WHERE user_id = ?`
  ).run(
    next.fullName,
    next.college,
    next.department,
    next.academicYear,
    JSON.stringify(next.interests),
    next.careerGoal,
    next.selectedCareerId,
    next.learningStyle,
    next.weeklyHours,
    JSON.stringify(next.existingSkills),
    next.onboardingCompleted ? 1 : 0,
    userId
  );

  return getOrCreateProfile(db, userId);
}

export function listCareers(db: NexoraDatabase, includeSkills = false): CareerTrack[] {
  const rows = db
    .prepare(
      `SELECT c.*, (SELECT COUNT(*) FROM career_skills cs WHERE cs.career_id = c.id) as skill_count
       FROM careers c
       ORDER BY c.created_at ASC`
    )
    .all() as Array<Record<string, unknown>>;

  return rows.map((row) => {
    const career: CareerTrack = {
      id: String(row.id),
      slug: String(row.slug),
      name: String(row.name),
      tagline: String(row.tagline),
      description: String(row.description),
      targetAudience: String(row.target_audience),
      iconKey: String(row.icon_key),
      accentColor: String(row.accent_color),
      avgDurationWeeks: Number(row.avg_duration_weeks),
      skillCount: Number(row.skill_count),
    };
    if (includeSkills) {
      career.skills = getCareerSkills(db, career.id);
    }
    return career;
  });
}

export function getCareerById(db: NexoraDatabase, careerId: string): CareerTrack | null {
  const row = db
    .prepare(
      `SELECT c.*, (SELECT COUNT(*) FROM career_skills cs WHERE cs.career_id = c.id) as skill_count
       FROM careers c
       WHERE c.id = ?`
    )
    .get(careerId) as Record<string, unknown> | undefined;

  if (!row) return null;

  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    tagline: String(row.tagline),
    description: String(row.description),
    targetAudience: String(row.target_audience),
    iconKey: String(row.icon_key),
    accentColor: String(row.accent_color),
    avgDurationWeeks: Number(row.avg_duration_weeks),
    skillCount: Number(row.skill_count),
    skills: getCareerSkills(db, String(row.id)),
  };
}

export function getCareerSkills(db: NexoraDatabase, careerId: string): CareerSkillSummary[] {
  const rows = db
    .prepare(
      `SELECT s.id, s.slug, s.name, s.category, s.description, s.related_skills_json,
              cs.recommended_proficiency, cs.priority_weight, cs.stage_order, cs.relevance_note
       FROM career_skills cs
       INNER JOIN skills s ON s.id = cs.skill_id
       WHERE cs.career_id = ?
       ORDER BY cs.stage_order ASC, cs.priority_weight DESC, s.name ASC`
    )
    .all(careerId) as Array<Record<string, unknown>>;

  const prereqRows = db
    .prepare(
      `SELECT sp.skill_id, p.id AS prereq_id, p.name AS prereq_name, p.slug AS prereq_slug
       FROM skill_prerequisites sp
       INNER JOIN skills p ON p.id = sp.prerequisite_skill_id
       WHERE sp.skill_id IN (SELECT skill_id FROM career_skills WHERE career_id = ?)`
    )
    .all(careerId) as Array<{
    skill_id: string;
    prereq_id: string;
    prereq_name: string;
    prereq_slug: string;
  }>;

  const prereqMap = new Map<string, { id: string; name: string; slug: string }[]>();
  for (const pr of prereqRows) {
    if (!prereqMap.has(pr.skill_id)) prereqMap.set(pr.skill_id, []);
    prereqMap.get(pr.skill_id)!.push({
      id: pr.prereq_id,
      name: pr.prereq_name,
      slug: pr.prereq_slug,
    });
  }

  return rows.map((r) => ({
    skillId: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    category: String(r.category),
    description: String(r.description),
    recommendedProficiency: Number(r.recommended_proficiency) as 1 | 2 | 3,
    priorityWeight: Number(r.priority_weight),
    stageOrder: Number(r.stage_order),
    relevanceNote: String(r.relevance_note),
    prerequisites: prereqMap.get(String(r.id)) ?? [],
    relatedSkills: safeJsonParse<string[]>(r.related_skills_json as string, []),
  }));
}

export function saveAssessment(
  db: NexoraDatabase,
  params: {
    userId: string;
    careerId: string;
    notes: string;
    skills: StudentSkillEntry[];
  }
): AssessmentRecord {
  const career = getCareerById(db, params.careerId);
  if (!career || !career.skills) {
    throw new Error('Selected career track not found.');
  }

  const validSkillIds = new Set(career.skills.map((s) => s.skillId));
  for (const entry of params.skills) {
    if (!validSkillIds.has(entry.skillId)) {
      throw new Error(`Skill ${entry.skillId} does not belong to ${career.name}.`);
    }
    if (entry.proficiency < 0 || entry.proficiency > 3) {
      throw new Error('Proficiency must be between 0 (Never Practiced) and 3 (Advanced).');
    }
  }

  const assessmentId = `asmt-${crypto.randomUUID()}`;

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO assessments (id, user_id, career_id, status, notes)
       VALUES (?, ?, ?, 'completed', ?)`
    ).run(assessmentId, params.userId, params.careerId, params.notes.trim());

    const insertSkill = db.prepare(
      `INSERT INTO student_skills (id, user_id, assessment_id, skill_id, proficiency, never_practiced, evidence)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );

    const entryById = new Map(params.skills.map((e) => [e.skillId, e]));
    for (const cs of career.skills!) {
      const provided = entryById.get(cs.skillId);
      const neverPracticed = provided ? provided.neverPracticed || provided.proficiency === 0 : true;
      const proficiency: ProficiencyLevel = neverPracticed ? 0 : provided!.proficiency;
      const evidence = provided?.evidence?.trim() ?? '';

      insertSkill.run(
        `ss-${crypto.randomUUID()}`,
        params.userId,
        assessmentId,
        cs.skillId,
        proficiency,
        neverPracticed ? 1 : 0,
        evidence
      );
    }

    // Keep selected career synced on profile
    db.prepare(`UPDATE profiles SET selected_career_id = ?, updated_at = datetime('now') WHERE user_id = ?`).run(
      params.careerId,
      params.userId
    );
  });

  tx();
  return getAssessmentById(db, params.userId, assessmentId)!;
}

export function getAssessmentById(
  db: NexoraDatabase,
  userId: string,
  assessmentId: string
): AssessmentRecord | null {
  const row = db
    .prepare(
      `SELECT a.*, c.name AS career_name
       FROM assessments a
       INNER JOIN careers c ON c.id = a.career_id
       WHERE a.id = ? AND a.user_id = ?`
    )
    .get(assessmentId, userId) as Record<string, unknown> | undefined;

  if (!row) return null;

  const skillRows = db
    .prepare(
      `SELECT ss.skill_id, s.name AS skill_name, ss.proficiency, ss.never_practiced, ss.evidence
       FROM student_skills ss
       INNER JOIN skills s ON s.id = ss.skill_id
       WHERE ss.assessment_id = ? AND ss.user_id = ?`
    )
    .all(assessmentId, userId) as Array<Record<string, unknown>>;

  return {
    id: String(row.id),
    userId: String(row.user_id),
    careerId: String(row.career_id),
    careerName: String(row.career_name),
    status: row.status as 'draft' | 'completed',
    notes: String(row.notes ?? ''),
    skills: skillRows.map((sr) => ({
      skillId: String(sr.skill_id),
      skillName: String(sr.skill_name),
      proficiency: Number(sr.proficiency) as ProficiencyLevel,
      neverPracticed: Boolean(sr.never_practiced),
      evidence: String(sr.evidence ?? ''),
    })),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function getLatestAssessment(
  db: NexoraDatabase,
  userId: string,
  careerId?: string | null
): AssessmentRecord | null {
  const row = careerId
    ? (db
        .prepare(
          `SELECT id FROM assessments WHERE user_id = ? AND career_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 1`
        )
        .get(userId, careerId) as { id: string } | undefined)
    : (db
        .prepare(`SELECT id FROM assessments WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 1`)
        .get(userId) as { id: string } | undefined);

  if (!row) return null;
  return getAssessmentById(db, userId, row.id);
}

export function getSkillGapAnalysisForUser(
  db: NexoraDatabase,
  userId: string,
  careerId?: string | null
): SkillGapAnalysis | null {
  const assessment = getLatestAssessment(db, userId, careerId);
  if (!assessment) return null;
  const careerSkills = getCareerSkills(db, assessment.careerId);

  return computeSkillGapAnalysis({
    assessmentId: assessment.id,
    careerId: assessment.careerId,
    careerName: assessment.careerName,
    assessedAt: assessment.updatedAt || assessment.createdAt,
    careerSkills,
    studentEntries: assessment.skills,
  });
}

export function listLearningResources(
  db: NexoraDatabase,
  filters?: {
    careerId?: string;
    skillId?: string;
    difficulty?: string;
    resourceType?: string;
    search?: string;
  }
): LearningResource[] {
  let sql = `
    SELECT lr.*, s.name AS skill_name
    FROM learning_resources lr
    INNER JOIN skills s ON s.id = lr.skill_id
  `;

  const clauses: string[] = [];
  const params: unknown[] = [];

  if (filters?.careerId) {
    clauses.push('lr.skill_id IN (SELECT skill_id FROM career_skills WHERE career_id = ?)');
    params.push(filters.careerId);
  }
  if (filters?.skillId) {
    clauses.push('lr.skill_id = ?');
    params.push(filters.skillId);
  }
  if (filters?.difficulty && filters.difficulty !== 'all') {
    clauses.push('lr.difficulty = ?');
    params.push(filters.difficulty);
  }
  if (filters?.resourceType && filters.resourceType !== 'all') {
    clauses.push('lr.resource_type = ?');
    params.push(filters.resourceType);
  }
  if (filters?.search && filters.search.trim()) {
    const q = `%${filters.search.trim().toLowerCase()}%`;
    clauses.push(
      '(LOWER(lr.title) LIKE ? OR LOWER(lr.topic) LIKE ? OR LOWER(lr.description) LIKE ? OR LOWER(lr.provider) LIKE ? OR LOWER(s.name) LIKE ?)'
    );
    params.push(q, q, q, q, q);
  }

  if (clauses.length > 0) {
    sql += ` WHERE ${clauses.join(' AND ')}`;
  }
  sql += ` ORDER BY lr.created_at ASC`;

  const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
  return rows.map(mapResourceRow);
}

function mapResourceRow(r: Record<string, unknown>): LearningResource {
  const meta = safeJsonParse<Record<string, unknown>>(r.source_metadata_json as string, {});
  return {
    id: String(r.id),
    skillId: String(r.skill_id),
    skillName: String(r.skill_name ?? ''),
    title: String(r.title),
    provider: String(r.provider),
    url: String(r.url),
    topic: String(r.topic),
    difficulty: r.difficulty as LearningResource['difficulty'],
    resourceType: r.resource_type as LearningResource['resourceType'],
    description: String(r.description),
    sourceMetadata: {
      publisher: String(meta.publisher ?? r.provider),
      verified: meta.verified !== false,
      licenseOrAccess: String(meta.licenseOrAccess ?? 'Curated Free Resource'),
      lastVerified: String(meta.lastVerified ?? '2026-11'),
    },
    isCurated: Boolean(r.is_curated),
  };
}

export function saveGeneratedRoadmap(
  db: NexoraDatabase,
  params: {
    userId: string;
    careerId: string;
    assessmentId: string;
    plan: GeneratedRoadmapPlan;
    summary: string;
    stageExplanations: Map<number, string>;
    generationMode: GenerationMode;
    aiFallbackReason: string | null;
  }
): PersonalizedRoadmap {
  const roadmapId = `rm-${crypto.randomUUID()}`;

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO roadmaps
       (id, user_id, career_id, assessment_id, title, summary, weekly_hours, total_estimated_hours, total_estimated_weeks, generation_mode, ai_fallback_reason)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      roadmapId,
      params.userId,
      params.careerId,
      params.assessmentId,
      params.plan.title,
      params.summary,
      params.plan.weeklyHours,
      params.plan.totalEstimatedHours,
      params.plan.totalEstimatedWeeks,
      params.generationMode,
      params.aiFallbackReason
    );

    const insertStage = db.prepare(
      `INSERT INTO roadmap_stages (id, roadmap_id, stage_number, title, description, ai_explanation, estimated_hours, estimated_weeks)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const insertItem = db.prepare(
      `INSERT INTO roadmap_items
       (id, stage_id, roadmap_id, skill_id, title, learning_objectives_json, suggested_topics_json, practical_assignment, estimated_hours, priority, resource_ids_json, item_order, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
    );

    for (const stage of params.plan.stages) {
      const stageId = `stg-${crypto.randomUUID()}`;
      insertStage.run(
        stageId,
        roadmapId,
        stage.stageNumber,
        stage.title,
        stage.description,
        params.stageExplanations.get(stage.stageNumber) ?? null,
        stage.estimatedHours,
        stage.estimatedWeeks
      );

      for (const item of stage.items) {
        const itemId = `rmi-${crypto.randomUUID()}`;
        insertItem.run(
          itemId,
          stageId,
          roadmapId,
          item.skillId,
          item.title,
          JSON.stringify(item.learningObjectives),
          JSON.stringify(item.suggestedTopics),
          item.practicalAssignment,
          item.estimatedHours,
          item.priority,
          JSON.stringify(item.resourceIds),
          item.itemOrder
        );
      }
    }
  });

  tx();
  return getRoadmapById(db, params.userId, roadmapId)!;
}

export function getRoadmapById(
  db: NexoraDatabase,
  userId: string,
  roadmapId: string
): PersonalizedRoadmap | null {
  const row = db
    .prepare(
      `SELECT r.*, c.name AS career_name
       FROM roadmaps r
       INNER JOIN careers c ON c.id = r.career_id
       WHERE r.id = ? AND r.user_id = ?`
    )
    .get(roadmapId, userId) as Record<string, unknown> | undefined;

  if (!row) return null;

  const stageRows = db
    .prepare(`SELECT * FROM roadmap_stages WHERE roadmap_id = ? ORDER BY stage_number ASC`)
    .all(roadmapId) as Array<Record<string, unknown>>;

  const itemRows = db
    .prepare(
      `SELECT ri.*, s.name AS skill_name
       FROM roadmap_items ri
       INNER JOIN skills s ON s.id = ri.skill_id
       WHERE ri.roadmap_id = ?
       ORDER BY ri.item_order ASC`
    )
    .all(roadmapId) as Array<Record<string, unknown>>;

  const allResources = listLearningResources(db);
  const resourceMap = new Map<string, LearningResource>(allResources.map((r) => [r.id, r]));

  const itemsByStage = new Map<string, RoadmapItem[]>();
  let completedCount = 0;

  for (const ir of itemRows) {
    const resourceIds = safeJsonParse<string[]>(ir.resource_ids_json as string, []);
    const resources = resourceIds
      .map((rid) => resourceMap.get(rid))
      .filter((r): r is LearningResource => Boolean(r));

    const status = ir.status as RoadmapItem['status'];
    if (status === 'completed') completedCount++;

    const item: RoadmapItem = {
      id: String(ir.id),
      stageId: String(ir.stage_id),
      roadmapId: String(ir.roadmap_id),
      skillId: String(ir.skill_id),
      skillName: String(ir.skill_name),
      title: String(ir.title),
      learningObjectives: safeJsonParse<string[]>(ir.learning_objectives_json as string, []),
      suggestedTopics: safeJsonParse<string[]>(ir.suggested_topics_json as string, []),
      practicalAssignment: String(ir.practical_assignment),
      estimatedHours: Number(ir.estimated_hours),
      priority: ir.priority as PriorityLevel,
      resources,
      itemOrder: Number(ir.item_order),
      status,
      completedAt: (ir.completed_at as string | null) ?? null,
    };

    if (!itemsByStage.has(item.stageId)) itemsByStage.set(item.stageId, []);
    itemsByStage.get(item.stageId)!.push(item);
  }

  const stages: RoadmapStage[] = stageRows.map((sr) => ({
    id: String(sr.id),
    roadmapId: String(sr.roadmap_id),
    stageNumber: Number(sr.stage_number),
    title: String(sr.title),
    description: String(sr.description),
    aiExplanation: (sr.ai_explanation as string | null) ?? null,
    estimatedHours: Number(sr.estimated_hours),
    estimatedWeeks: Number(sr.estimated_weeks),
    items: itemsByStage.get(String(sr.id)) ?? [],
  }));

  const totalItems = itemRows.length;
  const completionPercent = totalItems > 0 ? Math.round((completedCount / totalItems) * 100) : 0;

  return {
    id: String(row.id),
    userId: String(row.user_id),
    careerId: String(row.career_id),
    careerName: String(row.career_name),
    assessmentId: String(row.assessment_id),
    title: String(row.title),
    summary: String(row.summary),
    weeklyHours: Number(row.weekly_hours),
    totalEstimatedHours: Number(row.total_estimated_hours),
    totalEstimatedWeeks: Number(row.total_estimated_weeks),
    generationMode: row.generation_mode as GenerationMode,
    aiFallbackReason: (row.ai_fallback_reason as string | null) ?? null,
    completionPercent,
    completedItemsCount: completedCount,
    totalItemsCount: totalItems,
    stages,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function getLatestRoadmap(
  db: NexoraDatabase,
  userId: string,
  careerId?: string | null
): PersonalizedRoadmap | null {
  const row = careerId
    ? (db
        .prepare(
          `SELECT id FROM roadmaps WHERE user_id = ? AND career_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 1`
        )
        .get(userId, careerId) as { id: string } | undefined)
    : (db
        .prepare(`SELECT id FROM roadmaps WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 1`)
        .get(userId) as { id: string } | undefined);

  if (!row) return null;
  return getRoadmapById(db, userId, row.id);
}

export function updateRoadmapItemStatus(
  db: NexoraDatabase,
  userId: string,
  itemId: string,
  status: 'pending' | 'in_progress' | 'completed'
): { item: RoadmapItem; roadmap: PersonalizedRoadmap } {
  const existing = db
    .prepare(
      `SELECT ri.id, ri.roadmap_id, ri.title
       FROM roadmap_items ri
       INNER JOIN roadmaps r ON r.id = ri.roadmap_id
       WHERE ri.id = ? AND r.user_id = ?`
    )
    .get(itemId, userId) as { id: string; roadmap_id: string; title: string } | undefined;

  if (!existing) {
    throw new Error('Roadmap activity not found or access denied.');
  }

  const completedAt = status === 'completed' ? new Date().toISOString() : null;

  const tx = db.transaction(() => {
    db.prepare(`UPDATE roadmap_items SET status = ?, completed_at = ? WHERE id = ?`).run(
      status,
      completedAt,
      itemId
    );

    db.prepare(`UPDATE roadmaps SET updated_at = datetime('now') WHERE id = ?`).run(existing.roadmap_id);

    const existingProg = db
      .prepare(`SELECT id FROM student_progress WHERE user_id = ? AND roadmap_item_id = ?`)
      .get(userId, itemId) as { id: string } | undefined;

    if (existingProg) {
      db.prepare(
        `UPDATE student_progress SET status = ?, completed_at = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(status, completedAt, existingProg.id);
    } else {
      db.prepare(
        `INSERT INTO student_progress (id, user_id, roadmap_item_id, project_id, entity_type, status, completed_at)
         VALUES (?, ?, ?, NULL, 'roadmap_item', ?, ?)`
      ).run(`prog-${crypto.randomUUID()}`, userId, itemId, status, completedAt);
    }
  });

  tx();

  const roadmap = getRoadmapById(db, userId, existing.roadmap_id)!;
  const item = roadmap.stages.flatMap((s) => s.items).find((i) => i.id === itemId)!;
  return { item, roadmap };
}

export function getProjectRecommendationsForUser(
  db: NexoraDatabase,
  userId: string,
  careerId?: string | null
): ProjectRecommendation[] {
  const profile = getOrCreateProfile(db, userId);
  const targetCareerId = careerId || profile.selectedCareerId;
  const gapAnalysis = getSkillGapAnalysisForUser(db, userId, targetCareerId);

  const gapSkillNames = new Set(
    (gapAnalysis?.gaps ?? []).filter((g) => g.gap > 0).map((g) => g.skillName.toLowerCase())
  );

  const rows = targetCareerId
    ? (db
        .prepare(
          `SELECT p.*, c.name AS career_name
           FROM projects p
           INNER JOIN careers c ON c.id = p.career_id
           WHERE p.career_id = ?
           ORDER BY CASE p.difficulty WHEN 'Beginner' THEN 1 WHEN 'Intermediate' THEN 2 ELSE 3 END ASC`
        )
        .all(targetCareerId) as Array<Record<string, unknown>>)
    : (db
        .prepare(
          `SELECT p.*, c.name AS career_name
           FROM projects p
           INNER JOIN careers c ON c.id = p.career_id
           ORDER BY c.name ASC, CASE p.difficulty WHEN 'Beginner' THEN 1 WHEN 'Intermediate' THEN 2 ELSE 3 END ASC`
        )
        .all() as Array<Record<string, unknown>>);

  const progressRows = db
    .prepare(
      `SELECT project_id, status, completed_at
       FROM student_progress
       WHERE user_id = ? AND entity_type = 'project' AND project_id IS NOT NULL`
    )
    .all(userId) as Array<{ project_id: string; status: string; completed_at: string | null }>;

  const progByProject = new Map(progressRows.map((p) => [p.project_id, p]));

  const recommendations = rows.map((r) => {
    const skillsPracticed = safeJsonParse<string[]>(r.skills_practiced_json as string, []);
    const prerequisites = safeJsonParse<string[]>(r.prerequisites_json as string, []);
    const developmentStages = safeJsonParse<string[]>(r.development_stages_json as string, []);

    const matchedGapSkills = skillsPracticed.filter((sk) => gapSkillNames.has(sk.toLowerCase()));
    const relevanceScore =
      gapSkillNames.size === 0
        ? 50
        : Math.min(100, Math.round((matchedGapSkills.length / Math.max(1, skillsPracticed.length)) * 100));

    const prog = progByProject.get(String(r.id));
    const status = (prog?.status as ProjectRecommendation['status']) ?? 'not_started';

    const recommendationReason =
      matchedGapSkills.length > 0
        ? `Directly practices ${matchedGapSkills.length} of your active skill gap${matchedGapSkills.length > 1 ? 's' : ''}: ${matchedGapSkills.join(', ')}.`
        : `Reinforces core ${String(r.career_name)} engineering workflows for your portfolio.`;

    return {
      id: String(r.id),
      careerId: String(r.career_id),
      careerName: String(r.career_name),
      title: String(r.title),
      description: String(r.description),
      difficulty: r.difficulty as ProjectRecommendation['difficulty'],
      skillsPracticed,
      expectedOutcome: String(r.expected_outcome),
      prerequisites,
      developmentStages,
      estimatedHours: Number(r.estimated_hours),
      matchedGapSkills,
      relevanceScore,
      recommendationReason,
      status,
      completedAt: prog?.completed_at ?? null,
    };
  });

  recommendations.sort((a, b) => b.relevanceScore - a.relevanceScore);
  return recommendations;
}

export function updateProjectStatus(
  db: NexoraDatabase,
  userId: string,
  projectId: string,
  status: 'not_started' | 'in_progress' | 'completed'
): ProjectRecommendation {
  const projectExists = db.prepare(`SELECT id, career_id FROM projects WHERE id = ?`).get(projectId) as
    | { id: string; career_id: string }
    | undefined;
  if (!projectExists) {
    throw new Error('Project not found.');
  }

  const completedAt = status === 'completed' ? new Date().toISOString() : null;
  const existing = db
    .prepare(`SELECT id FROM student_progress WHERE user_id = ? AND project_id = ? AND entity_type = 'project'`)
    .get(userId, projectId) as { id: string } | undefined;

  if (existing) {
    db.prepare(
      `UPDATE student_progress SET status = ?, completed_at = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(status, completedAt, existing.id);
  } else {
    db.prepare(
      `INSERT INTO student_progress (id, user_id, roadmap_item_id, project_id, entity_type, status, completed_at)
       VALUES (?, ?, NULL, ?, 'project', ?, ?)`
    ).run(`prog-${crypto.randomUUID()}`, userId, projectId, status, completedAt);
  }

  const list = getProjectRecommendationsForUser(db, userId, projectExists.career_id);
  return list.find((p) => p.id === projectId)!;
}

export function getProgressOverview(db: NexoraDatabase, userId: string): ProgressOverview {
  const profile = getOrCreateProfile(db, userId);
  const roadmap = getLatestRoadmap(db, userId, profile.selectedCareerId);
  const projects = getProjectRecommendationsForUser(db, userId, profile.selectedCareerId);

  const stageBreakdown = (roadmap?.stages ?? []).map((stage) => {
    const completed = stage.items.filter((i) => i.status === 'completed').length;
    const total = stage.items.length;
    return {
      stageId: stage.id,
      stageNumber: stage.stageNumber,
      title: stage.title,
      completed,
      total,
      percent: total > 0 ? Math.round((completed / total) * 100) : 0,
    };
  });

  const activityRows = db
    .prepare(
      `SELECT sp.id, sp.entity_type, sp.roadmap_item_id, sp.project_id, sp.status, sp.updated_at,
              ri.title AS item_title, p.title AS project_title
       FROM student_progress sp
       LEFT JOIN roadmap_items ri ON ri.id = sp.roadmap_item_id
       LEFT JOIN projects p ON p.id = sp.project_id
       WHERE sp.user_id = ?
       ORDER BY sp.updated_at DESC, sp.rowid DESC
       LIMIT 12`
    )
    .all(userId) as Array<Record<string, unknown>>;

  const recentActivity: ProgressActivity[] = activityRows.map((a) => ({
    id: String(a.id),
    entityType: a.entity_type as 'roadmap_item' | 'project',
    entityId: String(a.roadmap_item_id ?? a.project_id ?? ''),
    title: String(a.item_title ?? a.project_title ?? 'Learning activity'),
    status: String(a.status),
    updatedAt: String(a.updated_at),
  }));

  return {
    roadmapCompletionPercent: roadmap?.completionPercent ?? 0,
    completedRoadmapItems: roadmap?.completedItemsCount ?? 0,
    totalRoadmapItems: roadmap?.totalItemsCount ?? 0,
    completedProjectsCount: projects.filter((p) => p.status === 'completed').length,
    inProgressProjectsCount: projects.filter((p) => p.status === 'in_progress').length,
    totalProjectsCount: projects.length,
    stageBreakdown,
    recentActivity,
  };
}

export function getDashboardSummary(db: NexoraDatabase, userId: string): DashboardSummary {
  const profile = getOrCreateProfile(db, userId);
  const selectedCareer = profile.selectedCareerId ? getCareerById(db, profile.selectedCareerId) : null;
  const latestAssessment = getLatestAssessment(db, userId, profile.selectedCareerId);
  const gapAnalysis = getSkillGapAnalysisForUser(db, userId, profile.selectedCareerId);
  const activeRoadmap = getLatestRoadmap(db, userId, profile.selectedCareerId);
  const recommendedProjects = getProjectRecommendationsForUser(db, userId, profile.selectedCareerId);
  const progress = getProgressOverview(db, userId);

  const allItems = activeRoadmap ? activeRoadmap.stages.flatMap((s) => s.items) : [];
  const upcomingTasks = allItems.filter((i) => i.status !== 'completed').slice(0, 5);
  const completedTasks = allItems.filter((i) => i.status === 'completed');

  return {
    profile,
    selectedCareer,
    latestAssessment,
    gapAnalysis,
    activeRoadmap,
    upcomingTasks,
    completedTasks,
    recommendedProjects,
    progress,
  };
}

// ==================== AI AGENT HUB REPOSITORY ====================

function mapAgentMessageRow(row: Record<string, unknown>): AgentMessage {
  return {
    id: String(row.id),
    sessionId: String(row.session_id),
    role: row.role as 'user' | 'assistant',
    content: String(row.content),
    structuredPayload: safeJsonParse<Record<string, unknown> | null>(
      row.structured_payload_json as string | null,
      null
    ),
    sources: safeJsonParse<GroundedSourceCitation[]>(row.sources_json as string, []),
    mode: row.mode as AgentRunMode,
    fallbackReason: (row.fallback_reason as string | null) ?? null,
    createdAt: String(row.created_at),
  };
}

export function listAgentSessions(
  db: NexoraDatabase,
  userId: string,
  agentType?: AgentType
): AgentSession[] {
  const rows = agentType
    ? (db
        .prepare(
          `SELECT s.*, (SELECT COUNT(*) FROM agent_messages m WHERE m.session_id = s.id) AS message_count
           FROM agent_sessions s
           WHERE s.user_id = ? AND s.agent_type = ?
           ORDER BY s.updated_at DESC, s.rowid DESC
           LIMIT 30`
        )
        .all(userId, agentType) as Array<Record<string, unknown>>)
    : (db
        .prepare(
          `SELECT s.*, (SELECT COUNT(*) FROM agent_messages m WHERE m.session_id = s.id) AS message_count
           FROM agent_sessions s
           WHERE s.user_id = ?
           ORDER BY s.updated_at DESC, s.rowid DESC
           LIMIT 40`
        )
        .all(userId) as Array<Record<string, unknown>>);

  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    agentType: r.agent_type as AgentType,
    title: String(r.title),
    context: safeJsonParse<Record<string, unknown>>(r.context_json as string, {}),
    messageCount: Number(r.message_count ?? 0),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
}

export function createAgentSession(
  db: NexoraDatabase,
  params: {
    userId: string;
    agentType: AgentType;
    title: string;
    context?: Record<string, unknown>;
  }
): AgentSession {
  const id = `ags-${crypto.randomUUID()}`;
  const cleanTitle = params.title.trim().slice(0, 120) || 'New Session';
  db.prepare(
    `INSERT INTO agent_sessions (id, user_id, agent_type, title, context_json)
     VALUES (?, ?, ?, ?, ?)`
  ).run(id, params.userId, params.agentType, cleanTitle, JSON.stringify(params.context ?? {}));

  return getAgentSessionWithMessages(db, params.userId, id)!;
}

export function getAgentSessionWithMessages(
  db: NexoraDatabase,
  userId: string,
  sessionId: string
): AgentSession | null {
  const row = db
    .prepare(`SELECT * FROM agent_sessions WHERE id = ? AND user_id = ?`)
    .get(sessionId, userId) as Record<string, unknown> | undefined;

  if (!row) return null;

  const msgRows = db
    .prepare(
      `SELECT * FROM agent_messages WHERE session_id = ? AND user_id = ? ORDER BY created_at ASC, rowid ASC`
    )
    .all(sessionId, userId) as Array<Record<string, unknown>>;

  return {
    id: String(row.id),
    userId: String(row.user_id),
    agentType: row.agent_type as AgentType,
    title: String(row.title),
    context: safeJsonParse<Record<string, unknown>>(row.context_json as string, {}),
    messageCount: msgRows.length,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    messages: msgRows.map(mapAgentMessageRow),
  };
}

export function deleteAgentSession(db: NexoraDatabase, userId: string, sessionId: string): boolean {
  const result = db
    .prepare(`DELETE FROM agent_sessions WHERE id = ? AND user_id = ?`)
    .run(sessionId, userId);
  return result.changes > 0;
}

export function appendAgentMessage(
  db: NexoraDatabase,
  params: {
    sessionId: string;
    userId: string;
    role: 'user' | 'assistant';
    content: string;
    structuredPayload?: unknown;
    sources?: GroundedSourceCitation[];
    mode?: AgentRunMode;
    fallbackReason?: string | null;
  }
): AgentMessage {
  const id = `agm-${crypto.randomUUID()}`;
  const mode: AgentRunMode = params.mode ?? 'rule_based';

  db.prepare(
    `INSERT INTO agent_messages
     (id, session_id, user_id, role, content, structured_payload_json, sources_json, mode, fallback_reason)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    params.sessionId,
    params.userId,
    params.role,
    params.content,
    params.structuredPayload !== undefined ? JSON.stringify(params.structuredPayload) : null,
    JSON.stringify(params.sources ?? []),
    mode,
    params.fallbackReason ?? null
  );

  db.prepare(`UPDATE agent_sessions SET updated_at = datetime('now') WHERE id = ? AND user_id = ?`).run(
    params.sessionId,
    params.userId
  );

  const row = db
    .prepare(`SELECT * FROM agent_messages WHERE id = ? AND user_id = ?`)
    .get(id, params.userId) as Record<string, unknown>;

  return mapAgentMessageRow(row);
}

// ==================== SAVED DISCOVERIES & ONE-CLICK SAVE ====================

function mapSavedDiscoveryRow(r: Record<string, unknown>): SavedDiscovery {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    kind: r.kind as 'course' | 'project',
    title: String(r.title),
    provider: String(r.provider),
    url: String(r.url),
    costTier: r.cost_tier as 'free' | 'freemium' | 'paid',
    popularityNote: String(r.popularity_note ?? ''),
    skillId: (r.skill_id as string | null) ?? null,
    skillName: String(r.skill_name ?? ''),
    difficulty: r.difficulty as SavedDiscovery['difficulty'],
    description: String(r.description),
    rankingScore: Number(r.ranking_score ?? 0),
    sourceMetadata: safeJsonParse<Record<string, unknown>>(r.source_metadata_json as string, {}),
    savedToRoadmapItemId: (r.saved_to_roadmap_item_id as string | null) ?? null,
    savedToResourceId: (r.saved_to_resource_id as string | null) ?? null,
    savedToProjectId: (r.saved_to_project_id as string | null) ?? null,
    createdAt: String(r.created_at),
  };
}

export function listSavedDiscoveries(db: NexoraDatabase, userId: string): SavedDiscovery[] {
  const rows = db
    .prepare(`SELECT * FROM saved_discoveries WHERE user_id = ? ORDER BY created_at DESC, rowid DESC`)
    .all(userId) as Array<Record<string, unknown>>;
  return rows.map(mapSavedDiscoveryRow);
}

export function upsertSavedDiscovery(
  db: NexoraDatabase,
  params: {
    userId: string;
    kind: 'course' | 'project';
    title: string;
    provider: string;
    url: string;
    costTier: 'free' | 'freemium' | 'paid';
    popularityNote: string;
    skillId: string | null;
    skillName: string;
    difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
    description: string;
    rankingScore: number;
    sourceMetadata: Record<string, unknown>;
  }
): SavedDiscovery {
  const existing = db
    .prepare(`SELECT * FROM saved_discoveries WHERE user_id = ? AND url = ?`)
    .get(params.userId, params.url) as Record<string, unknown> | undefined;

  if (existing) {
    db.prepare(
      `UPDATE saved_discoveries
       SET title = ?, provider = ?, cost_tier = ?, popularity_note = ?, skill_id = ?, skill_name = ?,
           difficulty = ?, description = ?, ranking_score = ?, source_metadata_json = ?
       WHERE id = ? AND user_id = ?`
    ).run(
      params.title,
      params.provider,
      params.costTier,
      params.popularityNote,
      params.skillId,
      params.skillName,
      params.difficulty,
      params.description,
      params.rankingScore,
      JSON.stringify(params.sourceMetadata),
      String(existing.id),
      params.userId
    );
    const updated = db
      .prepare(`SELECT * FROM saved_discoveries WHERE id = ? AND user_id = ?`)
      .get(String(existing.id), params.userId) as Record<string, unknown>;
    return mapSavedDiscoveryRow(updated);
  }

  const id = `dsc-${crypto.randomUUID()}`;
  db.prepare(
    `INSERT INTO saved_discoveries
     (id, user_id, kind, title, provider, url, cost_tier, popularity_note, skill_id, skill_name, difficulty, description, ranking_score, source_metadata_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    params.userId,
    params.kind,
    params.title,
    params.provider,
    params.url,
    params.costTier,
    params.popularityNote,
    params.skillId,
    params.skillName,
    params.difficulty,
    params.description,
    params.rankingScore,
    JSON.stringify(params.sourceMetadata)
  );

  const inserted = db
    .prepare(`SELECT * FROM saved_discoveries WHERE id = ? AND user_id = ?`)
    .get(id, params.userId) as Record<string, unknown>;
  return mapSavedDiscoveryRow(inserted);
}

export function deleteSavedDiscovery(db: NexoraDatabase, userId: string, discoveryId: string): boolean {
  const result = db
    .prepare(`DELETE FROM saved_discoveries WHERE id = ? AND user_id = ?`)
    .run(discoveryId, userId);
  return result.changes > 0;
}

export function saveDiscoveryToLibrary(
  db: NexoraDatabase,
  params: {
    userId: string;
    discoveryId: string;
    skillId?: string | null;
  }
): { discovery: SavedDiscovery; resourceId: string } {
  const row = db
    .prepare(`SELECT * FROM saved_discoveries WHERE id = ? AND user_id = ?`)
    .get(params.discoveryId, params.userId) as Record<string, unknown> | undefined;
  if (!row) {
    throw new Error('Saved discovery not found.');
  }

  const discovery = mapSavedDiscoveryRow(row);
  if (discovery.savedToResourceId) {
    return { discovery, resourceId: discovery.savedToResourceId };
  }

  const profile = getOrCreateProfile(db, params.userId);
  let targetSkillId = params.skillId || discovery.skillId;

  if (!targetSkillId && profile.selectedCareerId) {
    const careerSkills = getCareerSkills(db, profile.selectedCareerId);
    const match = careerSkills.find(
      (s) => s.name.toLowerCase() === discovery.skillName.toLowerCase()
    );
    targetSkillId = match?.skillId ?? careerSkills[0]?.skillId ?? null;
  }
  if (!targetSkillId) {
    const anySkill = db.prepare(`SELECT id FROM skills LIMIT 1`).get() as { id: string } | undefined;
    targetSkillId = anySkill?.id ?? null;
  }
  if (!targetSkillId) {
    throw new Error('No skill record available to associate this resource.');
  }

  // Deduplicate by URL in learning_resources
  const existingRes = db
    .prepare(`SELECT id FROM learning_resources WHERE url = ? LIMIT 1`)
    .get(discovery.url) as { id: string } | undefined;

  let resourceId = existingRes?.id ?? '';
  if (!resourceId) {
    resourceId = `res-disc-${crypto.randomUUID().slice(0, 10)}`;
    const resourceType = discovery.kind === 'project' ? 'Practice' : 'Course';
    db.prepare(
      `INSERT INTO learning_resources
       (id, skill_id, title, provider, url, topic, difficulty, resource_type, description, source_metadata_json, is_curated)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
    ).run(
      resourceId,
      targetSkillId,
      discovery.title,
      discovery.provider,
      discovery.url,
      discovery.skillName || 'Online Discovery',
      discovery.difficulty,
      resourceType,
      discovery.description,
      JSON.stringify({
        publisher: discovery.provider,
        verified: true,
        licenseOrAccess:
          discovery.costTier === 'free'
            ? 'Free / Open Access'
            : discovery.costTier === 'freemium'
              ? 'Freemium / Audit Free'
              : 'Paid Certificate Option',
        lastVerified: new Date().toISOString().slice(0, 7),
        origin: 'ai_agent_scout',
      })
    );

    db.prepare(
      `INSERT INTO resource_chunks (id, resource_id, chunk_index, content, metadata_json, embedding_json)
       VALUES (?, ?, 0, ?, ?, NULL)`
    ).run(
      `chk-${crypto.randomUUID().slice(0, 10)}`,
      resourceId,
      `${discovery.title} (${discovery.provider}). ${discovery.description} Popularity: ${discovery.popularityNote}`.trim(),
      JSON.stringify({ source: 'scout_agent', url: discovery.url })
    );
  }

  db.prepare(`UPDATE saved_discoveries SET saved_to_resource_id = ? WHERE id = ? AND user_id = ?`).run(
    resourceId,
    discovery.id,
    params.userId
  );

  const updatedRow = db
    .prepare(`SELECT * FROM saved_discoveries WHERE id = ? AND user_id = ?`)
    .get(discovery.id, params.userId) as Record<string, unknown>;

  return { discovery: mapSavedDiscoveryRow(updatedRow), resourceId };
}

export function saveDiscoveryToRoadmap(
  db: NexoraDatabase,
  params: {
    userId: string;
    discoveryId: string;
    estimatedHours?: number;
  }
): { discovery: SavedDiscovery; roadmap: PersonalizedRoadmap; roadmapItemId: string } {
  const row = db
    .prepare(`SELECT * FROM saved_discoveries WHERE id = ? AND user_id = ?`)
    .get(params.discoveryId, params.userId) as Record<string, unknown> | undefined;
  if (!row) {
    throw new Error('Saved discovery not found.');
  }

  // Ensure it also lives in learning_resources so RoadmapItem renders a clickable verified source link
  const { discovery, resourceId } = saveDiscoveryToLibrary(db, {
    userId: params.userId,
    discoveryId: params.discoveryId,
  });

  const profile = getOrCreateProfile(db, params.userId);
  const roadmap = getLatestRoadmap(db, params.userId, profile.selectedCareerId);
  if (!roadmap) {
    throw new Error('Generate your personalized roadmap first before saving items directly to it.');
  }

  if (discovery.savedToRoadmapItemId) {
    const stillExists = db
      .prepare(`SELECT id FROM roadmap_items WHERE id = ? AND roadmap_id = ?`)
      .get(discovery.savedToRoadmapItemId, roadmap.id);
    if (stillExists) {
      return { discovery, roadmap, roadmapItemId: discovery.savedToRoadmapItemId };
    }
  }

  // Pick best matching stage by skill name, otherwise final stage
  const skillLower = discovery.skillName.toLowerCase();
  let targetStage = roadmap.stages.find((st) =>
    st.items.some((it) => it.skillName.toLowerCase() === skillLower)
  );
  if (!targetStage) {
    targetStage = roadmap.stages[roadmap.stages.length - 1];
  }
  if (!targetStage) {
    throw new Error('Active roadmap has no stages.');
  }

  const matchedItem = targetStage.items.find((it) => it.skillName.toLowerCase() === skillLower);
  let targetSkillId = matchedItem?.skillId ?? discovery.skillId;
  if (!targetSkillId) {
    targetSkillId = targetStage.items[0]?.skillId ?? null;
  }
  if (!targetSkillId) {
    const anySkill = db.prepare(`SELECT id FROM skills LIMIT 1`).get() as { id: string } | undefined;
    targetSkillId = anySkill?.id ?? null;
  }
  if (!targetSkillId) {
    throw new Error('No skill record available to link this roadmap item.');
  }

  const hours = Math.max(1, Math.min(80, params.estimatedHours ?? (discovery.kind === 'project' ? 10 : 8)));
  const maxOrderRow = db
    .prepare(`SELECT COALESCE(MAX(item_order), 0) AS max_order FROM roadmap_items WHERE roadmap_id = ?`)
    .get(roadmap.id) as { max_order: number };

  const itemId = `rmi-${crypto.randomUUID()}`;
  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO roadmap_items
       (id, stage_id, roadmap_id, skill_id, title, learning_objectives_json, suggested_topics_json, practical_assignment, estimated_hours, priority, resource_ids_json, item_order, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'High', ?, ?, 'pending')`
    ).run(
      itemId,
      targetStage!.id,
      roadmap.id,
      targetSkillId,
      `${discovery.kind === 'project' ? 'Project' : 'Course'}: ${discovery.title}`,
      JSON.stringify([
        `Complete ${discovery.title} from ${discovery.provider}`,
        `Apply concepts to close your gap in ${discovery.skillName || 'your target career'}`,
      ]),
      JSON.stringify([discovery.skillName || 'Applied Practice', discovery.provider]),
      discovery.kind === 'project'
        ? `Build and publish your version of "${discovery.title}" with a clear README documenting what you learned.`
        : `Work through "${discovery.title}" and summarize key takeaways in a small demo repository.`,
      hours,
      JSON.stringify([resourceId]),
      Number(maxOrderRow.max_order) + 1
    );

    db.prepare(
      `UPDATE roadmap_stages SET estimated_hours = estimated_hours + ? WHERE id = ?`
    ).run(hours, targetStage!.id);

    const nextTotalHours = roadmap.totalEstimatedHours + hours;
    const nextTotalWeeks = Math.max(1, Math.ceil(nextTotalHours / Math.max(1, roadmap.weeklyHours)));
    db.prepare(
      `UPDATE roadmaps SET total_estimated_hours = ?, total_estimated_weeks = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(nextTotalHours, nextTotalWeeks, roadmap.id);

    db.prepare(`UPDATE saved_discoveries SET saved_to_roadmap_item_id = ? WHERE id = ? AND user_id = ?`).run(
      itemId,
      discovery.id,
      params.userId
    );
  });
  tx();

  const updatedRow = db
    .prepare(`SELECT * FROM saved_discoveries WHERE id = ? AND user_id = ?`)
    .get(discovery.id, params.userId) as Record<string, unknown>;
  const updatedRoadmap = getRoadmapById(db, params.userId, roadmap.id)!;

  return {
    discovery: mapSavedDiscoveryRow(updatedRow),
    roadmap: updatedRoadmap,
    roadmapItemId: itemId,
  };
}

// ==================== WEEKLY STUDY PLANS ====================

function mapStudyPlanRow(r: Record<string, unknown>): StudyPlanRecord {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    weekLabel: String(r.week_label),
    weeklyHours: Number(r.weekly_hours),
    blocks: safeJsonParse<StudyBlock[]>(r.plan_json as string, []),
    accountability: safeJsonParse<StudyPlanRecord['accountability']>(r.accountability_json as string, {
      checkInNote: '',
      streakTarget: '',
      blockerAdvice: '',
      lastCheckInAt: null,
    }),
    mode: r.mode as GenerationMode,
    fallbackReason: (r.fallback_reason as string | null) ?? null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export function getLatestStudyPlan(db: NexoraDatabase, userId: string): StudyPlanRecord | null {
  const row = db
    .prepare(`SELECT * FROM study_plans WHERE user_id = ? ORDER BY updated_at DESC, rowid DESC LIMIT 1`)
    .get(userId) as Record<string, unknown> | undefined;
  return row ? mapStudyPlanRow(row) : null;
}

export function saveStudyPlan(
  db: NexoraDatabase,
  params: {
    userId: string;
    weekLabel: string;
    weeklyHours: number;
    blocks: StudyBlock[];
    accountability: StudyPlanRecord['accountability'];
    mode: GenerationMode;
    fallbackReason: string | null;
  }
): StudyPlanRecord {
  const id = `stp-${crypto.randomUUID()}`;
  db.prepare(
    `INSERT INTO study_plans (id, user_id, week_label, weekly_hours, plan_json, accountability_json, mode, fallback_reason)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    params.userId,
    params.weekLabel,
    params.weeklyHours,
    JSON.stringify(params.blocks),
    JSON.stringify(params.accountability),
    params.mode,
    params.fallbackReason
  );

  const row = db
    .prepare(`SELECT * FROM study_plans WHERE id = ? AND user_id = ?`)
    .get(id, params.userId) as Record<string, unknown>;
  return mapStudyPlanRow(row);
}

export function updateStudyPlan(
  db: NexoraDatabase,
  userId: string,
  planId: string,
  patch: {
    blocks?: StudyBlock[];
    checkInNote?: string;
  }
): StudyPlanRecord {
  const existing = db
    .prepare(`SELECT * FROM study_plans WHERE id = ? AND user_id = ?`)
    .get(planId, userId) as Record<string, unknown> | undefined;
  if (!existing) {
    throw new Error('Study plan not found or access denied.');
  }

  const current = mapStudyPlanRow(existing);
  const nextBlocks = patch.blocks ?? current.blocks;
  const nextAccountability =
    patch.checkInNote !== undefined
      ? {
          ...current.accountability,
          checkInNote: patch.checkInNote.trim(),
          lastCheckInAt: new Date().toISOString(),
        }
      : current.accountability;

  db.prepare(
    `UPDATE study_plans SET plan_json = ?, accountability_json = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ?`
  ).run(JSON.stringify(nextBlocks), JSON.stringify(nextAccountability), planId, userId);

  const updated = db
    .prepare(`SELECT * FROM study_plans WHERE id = ? AND user_id = ?`)
    .get(planId, userId) as Record<string, unknown>;
  return mapStudyPlanRow(updated);
}
