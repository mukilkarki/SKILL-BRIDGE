import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

export type NexoraDatabase = Database.Database;

let defaultDb: NexoraDatabase | null = null;

export function createDatabase(dbPath?: string): NexoraDatabase {
  const targetPath = dbPath ?? process.env.NEXORA_DB_PATH ?? path.resolve(process.cwd(), 'data', 'nexora.db');

  if (targetPath !== ':memory:') {
    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new Database(targetPath);
  db.pragma('foreign_keys = ON');
  if (targetPath !== ':memory:') {
    db.pragma('journal_mode = WAL');
  }

  initializeSchema(db);
  return db;
}

export function getDb(): NexoraDatabase {
  if (!defaultDb) {
    defaultDb = createDatabase();
  }
  return defaultDb;
}

export function initializeSchema(db: NexoraDatabase): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS careers (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      description TEXT NOT NULL,
      target_audience TEXT NOT NULL DEFAULT 'First-year college students',
      icon_key TEXT NOT NULL DEFAULT 'fullstack',
      accent_color TEXT NOT NULL DEFAULT '#3B82F6',
      avg_duration_weeks INTEGER NOT NULL DEFAULT 16 CHECK (avg_duration_weeks > 0),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS skills (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      related_skills_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS career_skills (
      id TEXT PRIMARY KEY,
      career_id TEXT NOT NULL REFERENCES careers(id) ON DELETE CASCADE,
      skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
      recommended_proficiency INTEGER NOT NULL CHECK (recommended_proficiency BETWEEN 1 AND 3),
      priority_weight INTEGER NOT NULL CHECK (priority_weight BETWEEN 1 AND 10),
      stage_order INTEGER NOT NULL CHECK (stage_order BETWEEN 1 AND 5),
      relevance_note TEXT NOT NULL,
      UNIQUE(career_id, skill_id)
    );

    CREATE TABLE IF NOT EXISTS skill_prerequisites (
      id TEXT PRIMARY KEY,
      skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
      prerequisite_skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
      CHECK (skill_id <> prerequisite_skill_id),
      UNIQUE(skill_id, prerequisite_skill_id)
    );

    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      full_name TEXT NOT NULL DEFAULT '',
      college TEXT NOT NULL DEFAULT '',
      department TEXT NOT NULL DEFAULT '',
      academic_year TEXT NOT NULL DEFAULT 'First Year',
      interests_json TEXT NOT NULL DEFAULT '[]',
      career_goal TEXT NOT NULL DEFAULT '',
      selected_career_id TEXT REFERENCES careers(id) ON DELETE SET NULL,
      learning_style TEXT NOT NULL DEFAULT 'hands-on-projects',
      weekly_hours INTEGER NOT NULL DEFAULT 8 CHECK (weekly_hours BETWEEN 1 AND 60),
      existing_skills_json TEXT NOT NULL DEFAULT '[]',
      onboarding_completed INTEGER NOT NULL DEFAULT 0 CHECK (onboarding_completed IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS assessments (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      career_id TEXT NOT NULL REFERENCES careers(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('draft', 'completed')),
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS student_skills (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      assessment_id TEXT NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
      skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
      proficiency INTEGER NOT NULL CHECK (proficiency BETWEEN 0 AND 3),
      never_practiced INTEGER NOT NULL DEFAULT 0 CHECK (never_practiced IN (0, 1)),
      evidence TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(assessment_id, skill_id)
    );

    CREATE TABLE IF NOT EXISTS roadmaps (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      career_id TEXT NOT NULL REFERENCES careers(id) ON DELETE CASCADE,
      assessment_id TEXT NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      weekly_hours INTEGER NOT NULL CHECK (weekly_hours BETWEEN 1 AND 60),
      total_estimated_hours INTEGER NOT NULL DEFAULT 0,
      total_estimated_weeks INTEGER NOT NULL DEFAULT 0,
      generation_mode TEXT NOT NULL DEFAULT 'rule_based' CHECK (generation_mode IN ('ai_enhanced', 'rule_based', 'rule_based_fallback')),
      ai_fallback_reason TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS roadmap_stages (
      id TEXT PRIMARY KEY,
      roadmap_id TEXT NOT NULL REFERENCES roadmaps(id) ON DELETE CASCADE,
      stage_number INTEGER NOT NULL CHECK (stage_number BETWEEN 1 AND 10),
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      ai_explanation TEXT,
      estimated_hours INTEGER NOT NULL DEFAULT 0,
      estimated_weeks INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS roadmap_items (
      id TEXT PRIMARY KEY,
      stage_id TEXT NOT NULL REFERENCES roadmap_stages(id) ON DELETE CASCADE,
      roadmap_id TEXT NOT NULL REFERENCES roadmaps(id) ON DELETE CASCADE,
      skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      learning_objectives_json TEXT NOT NULL DEFAULT '[]',
      suggested_topics_json TEXT NOT NULL DEFAULT '[]',
      practical_assignment TEXT NOT NULL,
      estimated_hours INTEGER NOT NULL DEFAULT 4,
      priority TEXT NOT NULL DEFAULT 'Medium',
      resource_ids_json TEXT NOT NULL DEFAULT '[]',
      item_order INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS learning_resources (
      id TEXT PRIMARY KEY,
      skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      provider TEXT NOT NULL,
      url TEXT NOT NULL,
      topic TEXT NOT NULL,
      difficulty TEXT NOT NULL CHECK (difficulty IN ('Beginner', 'Intermediate', 'Advanced')),
      resource_type TEXT NOT NULL CHECK (resource_type IN ('Documentation', 'Tutorial', 'Course', 'Practice', 'Video')),
      description TEXT NOT NULL,
      source_metadata_json TEXT NOT NULL DEFAULT '{}',
      is_curated INTEGER NOT NULL DEFAULT 1 CHECK (is_curated IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS resource_chunks (
      id TEXT PRIMARY KEY,
      resource_id TEXT NOT NULL REFERENCES learning_resources(id) ON DELETE CASCADE,
      chunk_index INTEGER NOT NULL,
      content TEXT NOT NULL,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      embedding_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      career_id TEXT NOT NULL REFERENCES careers(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      difficulty TEXT NOT NULL CHECK (difficulty IN ('Beginner', 'Intermediate', 'Advanced')),
      skills_practiced_json TEXT NOT NULL DEFAULT '[]',
      expected_outcome TEXT NOT NULL,
      prerequisites_json TEXT NOT NULL DEFAULT '[]',
      development_stages_json TEXT NOT NULL DEFAULT '[]',
      estimated_hours INTEGER NOT NULL DEFAULT 12,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS student_progress (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      roadmap_item_id TEXT REFERENCES roadmap_items(id) ON DELETE CASCADE,
      project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
      entity_type TEXT NOT NULL CHECK (entity_type IN ('roadmap_item', 'project')),
      status TEXT NOT NULL CHECK (status IN ('not_started', 'pending', 'in_progress', 'completed')),
      notes TEXT NOT NULL DEFAULT '',
      completed_at TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS agent_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      agent_type TEXT NOT NULL CHECK (agent_type IN ('scout', 'tutor', 'interview', 'scheduler', 'reviewer', 'resume')),
      title TEXT NOT NULL,
      context_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS agent_messages (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES agent_sessions(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
      content TEXT NOT NULL,
      structured_payload_json TEXT,
      sources_json TEXT NOT NULL DEFAULT '[]',
      mode TEXT NOT NULL DEFAULT 'rule_based' CHECK (mode IN ('live_search_grounded', 'ai_enhanced', 'rule_based', 'rule_based_fallback', 'curated_fallback')),
      fallback_reason TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS saved_discoveries (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL CHECK (kind IN ('course', 'project')),
      title TEXT NOT NULL,
      provider TEXT NOT NULL,
      url TEXT NOT NULL,
      cost_tier TEXT NOT NULL DEFAULT 'free' CHECK (cost_tier IN ('free', 'freemium', 'paid')),
      popularity_note TEXT NOT NULL DEFAULT '',
      skill_id TEXT REFERENCES skills(id) ON DELETE SET NULL,
      skill_name TEXT NOT NULL DEFAULT '',
      difficulty TEXT NOT NULL DEFAULT 'Beginner' CHECK (difficulty IN ('Beginner', 'Intermediate', 'Advanced')),
      description TEXT NOT NULL,
      ranking_score INTEGER NOT NULL DEFAULT 0,
      source_metadata_json TEXT NOT NULL DEFAULT '{}',
      saved_to_roadmap_item_id TEXT REFERENCES roadmap_items(id) ON DELETE SET NULL,
      saved_to_resource_id TEXT REFERENCES learning_resources(id) ON DELETE SET NULL,
      saved_to_project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, url)
    );

    CREATE TABLE IF NOT EXISTS study_plans (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      week_label TEXT NOT NULL,
      weekly_hours INTEGER NOT NULL CHECK (weekly_hours BETWEEN 1 AND 60),
      plan_json TEXT NOT NULL DEFAULT '[]',
      accountability_json TEXT NOT NULL DEFAULT '{}',
      mode TEXT NOT NULL DEFAULT 'rule_based' CHECK (mode IN ('ai_enhanced', 'rule_based', 'rule_based_fallback')),
      fallback_reason TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_career_skills_career ON career_skills(career_id);
    CREATE INDEX IF NOT EXISTS idx_assessments_user ON assessments(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_student_skills_assessment ON student_skills(assessment_id);
    CREATE INDEX IF NOT EXISTS idx_roadmaps_user ON roadmaps(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_roadmap_items_stage ON roadmap_items(stage_id, item_order);
    CREATE INDEX IF NOT EXISTS idx_learning_resources_skill ON learning_resources(skill_id);
    CREATE INDEX IF NOT EXISTS idx_resource_chunks_resource ON resource_chunks(resource_id);
    CREATE INDEX IF NOT EXISTS idx_student_progress_user ON student_progress(user_id, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_agent_sessions_user ON agent_sessions(user_id, agent_type, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_agent_messages_session ON agent_messages(session_id, created_at ASC);
    CREATE INDEX IF NOT EXISTS idx_saved_discoveries_user ON saved_discoveries(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_study_plans_user ON study_plans(user_id, updated_at DESC);
  `);
}
