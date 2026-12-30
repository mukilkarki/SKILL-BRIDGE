-- SKILL BRIDGE — Production PostgreSQL / Supabase Migration
-- Includes pgvector extension, all 14 core tables, foreign keys, indexes, and Row Level Security (RLS) policies.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";

-- 1. Careers catalogue (publicly readable)
CREATE TABLE IF NOT EXISTS public.careers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  tagline TEXT NOT NULL,
  description TEXT NOT NULL,
  target_audience TEXT NOT NULL DEFAULT 'First-year college students',
  icon_key TEXT NOT NULL DEFAULT 'fullstack',
  accent_color TEXT NOT NULL DEFAULT '#3B82F6',
  avg_duration_weeks INTEGER NOT NULL DEFAULT 16 CHECK (avg_duration_weeks > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Skills catalogue (publicly readable)
CREATE TABLE IF NOT EXISTS public.skills (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  related_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Career-to-Skill requirements (structured ground truth)
CREATE TABLE IF NOT EXISTS public.career_skills (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  career_id UUID NOT NULL REFERENCES public.careers(id) ON DELETE CASCADE,
  skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  recommended_proficiency SMALLINT NOT NULL CHECK (recommended_proficiency BETWEEN 1 AND 3),
  priority_weight SMALLINT NOT NULL CHECK (priority_weight BETWEEN 1 AND 10),
  stage_order SMALLINT NOT NULL CHECK (stage_order BETWEEN 1 AND 5),
  relevance_note TEXT NOT NULL,
  UNIQUE(career_id, skill_id)
);

-- 4. Skill prerequisite DAG
CREATE TABLE IF NOT EXISTS public.skill_prerequisites (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  prerequisite_skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  CHECK (skill_id <> prerequisite_skill_id),
  UNIQUE(skill_id, prerequisite_skill_id)
);

-- 5. Student profiles (private per user)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  college TEXT NOT NULL DEFAULT '',
  department TEXT NOT NULL DEFAULT '',
  academic_year TEXT NOT NULL DEFAULT 'First Year',
  interests JSONB NOT NULL DEFAULT '[]'::jsonb,
  career_goal TEXT NOT NULL DEFAULT '',
  selected_career_id UUID REFERENCES public.careers(id) ON DELETE SET NULL,
  learning_style TEXT NOT NULL DEFAULT 'hands-on-projects',
  weekly_hours SMALLINT NOT NULL DEFAULT 8 CHECK (weekly_hours BETWEEN 1 AND 60),
  existing_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Skill assessments (private per user)
CREATE TABLE IF NOT EXISTS public.assessments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  career_id UUID NOT NULL REFERENCES public.careers(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('draft', 'completed')),
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Student skill ratings per assessment (private per user)
CREATE TABLE IF NOT EXISTS public.student_skills (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  assessment_id UUID NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  proficiency SMALLINT NOT NULL CHECK (proficiency BETWEEN 0 AND 3),
  never_practiced BOOLEAN NOT NULL DEFAULT FALSE,
  evidence TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(assessment_id, skill_id)
);

-- 8. Personalized roadmaps (private per user)
CREATE TABLE IF NOT EXISTS public.roadmaps (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  career_id UUID NOT NULL REFERENCES public.careers(id) ON DELETE CASCADE,
  assessment_id UUID NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  weekly_hours SMALLINT NOT NULL CHECK (weekly_hours BETWEEN 1 AND 60),
  total_estimated_hours INTEGER NOT NULL DEFAULT 0,
  total_estimated_weeks INTEGER NOT NULL DEFAULT 0,
  generation_mode TEXT NOT NULL DEFAULT 'rule_based' CHECK (generation_mode IN ('ai_enhanced', 'rule_based', 'rule_based_fallback')),
  ai_fallback_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Roadmap stages
CREATE TABLE IF NOT EXISTS public.roadmap_stages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  roadmap_id UUID NOT NULL REFERENCES public.roadmaps(id) ON DELETE CASCADE,
  stage_number SMALLINT NOT NULL CHECK (stage_number BETWEEN 1 AND 10),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  ai_explanation TEXT,
  estimated_hours INTEGER NOT NULL DEFAULT 0,
  estimated_weeks INTEGER NOT NULL DEFAULT 0
);

-- 10. Roadmap items
CREATE TABLE IF NOT EXISTS public.roadmap_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  stage_id UUID NOT NULL REFERENCES public.roadmap_stages(id) ON DELETE CASCADE,
  roadmap_id UUID NOT NULL REFERENCES public.roadmaps(id) ON DELETE CASCADE,
  skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  learning_objectives JSONB NOT NULL DEFAULT '[]'::jsonb,
  suggested_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  practical_assignment TEXT NOT NULL,
  estimated_hours INTEGER NOT NULL DEFAULT 4,
  priority TEXT NOT NULL DEFAULT 'Medium',
  resource_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  item_order INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
  completed_at TIMESTAMPTZ
);

-- 11. Curated learning resources (publicly readable)
CREATE TABLE IF NOT EXISTS public.learning_resources (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  provider TEXT NOT NULL,
  url TEXT NOT NULL,
  topic TEXT NOT NULL,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('Beginner', 'Intermediate', 'Advanced')),
  resource_type TEXT NOT NULL CHECK (resource_type IN ('Documentation', 'Tutorial', 'Course', 'Practice', 'Video')),
  description TEXT NOT NULL,
  source_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_curated BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Resource chunks with pgvector embeddings for RAG similarity search
CREATE TABLE IF NOT EXISTS public.resource_chunks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  resource_id UUID NOT NULL REFERENCES public.learning_resources(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  content TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  embedding vector(768),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Structured project catalogue (publicly readable)
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  career_id UUID NOT NULL REFERENCES public.careers(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('Beginner', 'Intermediate', 'Advanced')),
  skills_practiced JSONB NOT NULL DEFAULT '[]'::jsonb,
  expected_outcome TEXT NOT NULL,
  prerequisites JSONB NOT NULL DEFAULT '[]'::jsonb,
  development_stages JSONB NOT NULL DEFAULT '[]'::jsonb,
  estimated_hours INTEGER NOT NULL DEFAULT 12,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Student progress log (private per user)
CREATE TABLE IF NOT EXISTS public.student_progress (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  roadmap_item_id UUID REFERENCES public.roadmap_items(id) ON DELETE CASCADE,
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('roadmap_item', 'project')),
  status TEXT NOT NULL CHECK (status IN ('not_started', 'pending', 'in_progress', 'completed')),
  notes TEXT NOT NULL DEFAULT '',
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_career_skills_career ON public.career_skills(career_id);
CREATE INDEX IF NOT EXISTS idx_assessments_user ON public.assessments(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_student_skills_assessment ON public.student_skills(assessment_id);
CREATE INDEX IF NOT EXISTS idx_roadmaps_user ON public.roadmaps(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_roadmap_items_stage ON public.roadmap_items(stage_id, item_order);
CREATE INDEX IF NOT EXISTS idx_learning_resources_skill ON public.learning_resources(skill_id);
CREATE INDEX IF NOT EXISTS idx_resource_chunks_resource ON public.resource_chunks(resource_id);
CREATE INDEX IF NOT EXISTS idx_student_progress_user ON public.student_progress(user_id, updated_at DESC);

-- Enable Row Level Security (RLS)
ALTER TABLE public.careers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.career_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_prerequisites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resource_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roadmaps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roadmap_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roadmap_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_progress ENABLE ROW LEVEL SECURITY;

-- Public catalogue read policies
CREATE POLICY "Public read careers" ON public.careers FOR SELECT USING (TRUE);
CREATE POLICY "Public read skills" ON public.skills FOR SELECT USING (TRUE);
CREATE POLICY "Public read career_skills" ON public.career_skills FOR SELECT USING (TRUE);
CREATE POLICY "Public read skill_prerequisites" ON public.skill_prerequisites FOR SELECT USING (TRUE);
CREATE POLICY "Public read learning_resources" ON public.learning_resources FOR SELECT USING (TRUE);
CREATE POLICY "Public read resource_chunks" ON public.resource_chunks FOR SELECT USING (TRUE);
CREATE POLICY "Public read projects" ON public.projects FOR SELECT USING (TRUE);

-- Strict per-user RLS policies
CREATE POLICY "Users manage own profile" ON public.profiles
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users manage own assessments" ON public.assessments
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users manage own student_skills" ON public.student_skills
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users manage own roadmaps" ON public.roadmaps
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users manage own roadmap_stages" ON public.roadmap_stages
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.roadmaps r WHERE r.id = roadmap_id AND r.user_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.roadmaps r WHERE r.id = roadmap_id AND r.user_id = auth.uid())
  );

CREATE POLICY "Users manage own roadmap_items" ON public.roadmap_items
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.roadmaps r WHERE r.id = roadmap_id AND r.user_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.roadmaps r WHERE r.id = roadmap_id AND r.user_id = auth.uid())
  );

CREATE POLICY "Users manage own student_progress" ON public.student_progress
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 15. AI Agent Hub sessions (private per user)
CREATE TABLE IF NOT EXISTS public.agent_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  agent_type TEXT NOT NULL CHECK (agent_type IN ('scout', 'tutor', 'interview', 'scheduler', 'reviewer', 'resume')),
  title TEXT NOT NULL,
  context_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. AI Agent Hub messages (private per user)
CREATE TABLE IF NOT EXISTS public.agent_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id UUID NOT NULL REFERENCES public.agent_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  structured_payload_json JSONB,
  sources_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  mode TEXT NOT NULL DEFAULT 'rule_based' CHECK (mode IN ('live_search_grounded', 'ai_enhanced', 'rule_based', 'rule_based_fallback', 'curated_fallback')),
  fallback_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. Saved course & project discoveries (private per user)
CREATE TABLE IF NOT EXISTS public.saved_discoveries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('course', 'project')),
  title TEXT NOT NULL,
  provider TEXT NOT NULL,
  url TEXT NOT NULL,
  cost_tier TEXT NOT NULL DEFAULT 'free' CHECK (cost_tier IN ('free', 'freemium', 'paid')),
  popularity_note TEXT NOT NULL DEFAULT '',
  skill_id UUID REFERENCES public.skills(id) ON DELETE SET NULL,
  skill_name TEXT NOT NULL DEFAULT '',
  difficulty TEXT NOT NULL DEFAULT 'Beginner' CHECK (difficulty IN ('Beginner', 'Intermediate', 'Advanced')),
  description TEXT NOT NULL,
  ranking_score INTEGER NOT NULL DEFAULT 0,
  source_metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  saved_to_roadmap_item_id UUID REFERENCES public.roadmap_items(id) ON DELETE SET NULL,
  saved_to_resource_id UUID REFERENCES public.learning_resources(id) ON DELETE SET NULL,
  saved_to_project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, url)
);

-- 18. Weekly study plans & accountability check-ins (private per user)
CREATE TABLE IF NOT EXISTS public.study_plans (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week_label TEXT NOT NULL,
  weekly_hours SMALLINT NOT NULL CHECK (weekly_hours BETWEEN 1 AND 60),
  plan_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  accountability_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  mode TEXT NOT NULL DEFAULT 'rule_based' CHECK (mode IN ('ai_enhanced', 'rule_based', 'rule_based_fallback')),
  fallback_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_sessions_user ON public.agent_sessions(user_id, agent_type, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_agent_messages_session ON public.agent_messages(session_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_saved_discoveries_user ON public.saved_discoveries(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_study_plans_user ON public.study_plans(user_id, updated_at DESC);

ALTER TABLE public.agent_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_discoveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own agent_sessions" ON public.agent_sessions
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users manage own agent_messages" ON public.agent_messages
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users manage own saved_discoveries" ON public.saved_discoveries
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users manage own study_plans" ON public.study_plans
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
