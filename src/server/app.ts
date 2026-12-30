import crypto from 'node:crypto';
import express from 'express';
import { z } from 'zod';
import type { NexoraDatabase } from './db.ts';
import { seedDatabase } from './seed.ts';
import {
  createAuthMiddleware,
  createRateLimiter,
  createSession,
  hashPassword,
  revokeSession,
  verifyPassword,
  type AuthenticatedRequest,
} from './auth.ts';
import {
  appendAgentMessage,
  createAgentSession,
  deleteAgentSession,
  deleteSavedDiscovery,
  getAgentSessionWithMessages,
  getCareerById,
  getDashboardSummary,
  getLatestAssessment,
  getLatestRoadmap,
  getLatestStudyPlan,
  getOrCreateProfile,
  getProgressOverview,
  getProjectRecommendationsForUser,
  getSkillGapAnalysisForUser,
  listAgentSessions,
  listCareers,
  listLearningResources,
  listSavedDiscoveries,
  saveAssessment,
  saveDiscoveryToLibrary,
  saveDiscoveryToRoadmap,
  saveGeneratedRoadmap,
  saveStudyPlan,
  updateProfile,
  updateProjectStatus,
  updateRoadmapItemStatus,
  updateStudyPlan,
  upsertSavedDiscovery,
} from './repository.ts';
import { generateRuleBasedRoadmap } from './engines.ts';
import { ingestLearningResource, retrieveRelevantResources } from './rag.ts';
import {
  enrichRoadmapWithAi,
  generateAiGapExplanation,
  summarizeRetrievedResourcesWithAi,
} from './ai.ts';
import {
  runInterviewAgent,
  runResumeAgent,
  runReviewerAgent,
  runSchedulerAgent,
  runScoutAgent,
  runTutorAgent,
  sanitizeHttpUrl,
  type StudentAgentContext,
} from './agents.ts';
import type { AgentType, LearningResource, ProficiencyLevel, StudyBlock } from '../types/nexora.ts';

const RegisterSchema = z.object({
  email: z.string().trim().email('Please enter a valid college or personal email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters long.').max(128),
  fullName: z.string().trim().min(2, 'Please enter your full name.').max(100),
});

const LoginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

const ProfileUpdateSchema = z.object({
  fullName: z.string().trim().min(1).max(100).optional(),
  college: z.string().trim().max(140).optional(),
  department: z.string().trim().max(120).optional(),
  academicYear: z
    .enum(['First Year', 'Second Year', 'Third Year', 'Fourth Year', 'Graduate / Other'])
    .optional(),
  interests: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
  careerGoal: z.string().trim().max(300).optional(),
  selectedCareerId: z.string().trim().nullable().optional(),
  learningStyle: z
    .enum(['hands-on-projects', 'documentation-first', 'video-and-visual', 'structured-courses', 'mixed'])
    .optional(),
  weeklyHours: z.number().int().min(1).max(60).optional(),
  existingSkills: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
  onboardingCompleted: z.boolean().optional(),
});

const AssessmentSubmitSchema = z.object({
  careerId: z.string().min(1, 'Career selection is required.'),
  notes: z.string().max(1000).optional().default(''),
  skills: z
    .array(
      z.object({
        skillId: z.string().min(1),
        proficiency: z.number().int().min(0).max(3),
        neverPracticed: z.boolean(),
        evidence: z.string().max(500).optional().default(''),
      })
    )
    .min(1, 'Please rate at least one skill in the assessment.'),
});

const GenerateRoadmapSchema = z.object({
  careerId: z.string().optional(),
  useAiEnhancement: z.boolean().optional().default(true),
});

const UpdateItemStatusSchema = z.object({
  status: z.enum(['pending', 'in_progress', 'completed']),
});

const UpdateProjectStatusSchema = z.object({
  status: z.enum(['not_started', 'in_progress', 'completed']),
});

const RagQuerySchema = z.object({
  query: z.string().trim().min(2, 'Enter a topic or question to search.').max(300),
  skillId: z.string().optional(),
  careerId: z.string().optional(),
  topK: z.number().int().min(1).max(10).optional().default(5),
  synthesizeWithAi: z.boolean().optional().default(true),
});

const RagIngestSchema = z.object({
  skillId: z.string().min(1, 'Skill is required.'),
  title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(160),
  provider: z.string().trim().min(2, 'Provider name is required.').max(120),
  url: z.string().trim().url('Provide a valid http/https URL.'),
  topic: z.string().trim().min(3).max(180),
  difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']),
  resourceType: z.enum(['Documentation', 'Tutorial', 'Course', 'Practice', 'Video']),
  description: z.string().trim().min(10).max(600),
  documentContent: z.string().trim().max(12000).optional(),
  licenseOrAccess: z.string().trim().max(120).optional(),
});

const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, 'New password must be at least 8 characters.').max(128),
});

export function createExpressApp(db: NexoraDatabase): express.Express {
  seedDatabase(db);

  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  app.use((req, res, next) => {
    const origin = req.headers.origin?.replace(/\/+$/, '');
    if (origin && allowedOrigins.length > 0) {
      const isAllowed = allowedOrigins.some((pattern) => {
        if (pattern === '*') return true;
        if (pattern === origin) return true;
        if (pattern.startsWith('https://*.')) {
          const suffix = pattern.slice('https://*'.length);
          return origin.startsWith('https://') && origin.endsWith(suffix);
        }
        return false;
      });
      if (isAllowed) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      }
    }
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });

  app.use(express.json({ limit: '1mb' }));

  const requireAuth = createAuthMiddleware(db);
  const aiRateLimit = createRateLimiter({ windowMs: 10 * 60 * 1000, maxRequests: 25 });

  // ==================== HEALTH ====================
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'nexora-path' });
  });

  // ==================== PUBLIC CAREERS CATALOGUE ====================
  app.get('/api/careers', (req, res) => {
    const includeSkills = req.query.includeSkills === 'true';
    res.json({ careers: listCareers(db, includeSkills) });
  });

  app.get('/api/careers/:id', (req, res) => {
    const career = getCareerById(db, req.params.id);
    if (!career) {
      res.status(404).json({ error: 'Career track not found.' });
      return;
    }
    res.json({ career });
  });

  // ==================== AUTHENTICATION ====================
  app.post('/api/auth/register', (req, res) => {
    const parsed = RegisterSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid registration data.',
        details: parsed.error.issues,
      });
      return;
    }

    const normalizedEmail = parsed.data.email.toLowerCase();
    const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(normalizedEmail);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
      return;
    }

    const userId = `usr-${crypto.randomUUID()}`;
    const passwordHash = hashPassword(parsed.data.password);

    const tx = db.transaction(() => {
      db.prepare(`INSERT INTO users (id, email, password_hash, role) VALUES (?, ?, ?, 'student')`).run(
        userId,
        normalizedEmail,
        passwordHash
      );
      getOrCreateProfile(db, userId, parsed.data.fullName);
    });
    tx();

    const session = createSession(db, userId);
    const userRow = db
      .prepare(`SELECT id, email, role, created_at FROM users WHERE id = ?`)
      .get(userId) as { id: string; email: string; role: 'student' | 'admin'; created_at: string };

    res.status(201).json({
      token: session.token,
      expiresAt: session.expiresAt,
      user: {
        id: userRow.id,
        email: userRow.email,
        role: userRow.role,
        createdAt: userRow.created_at,
      },
      profile: getOrCreateProfile(db, userId),
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const parsed = LoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid login credentials.' });
      return;
    }

    const normalizedEmail = parsed.data.email.toLowerCase();
    const userRow = db
      .prepare(`SELECT id, email, password_hash, role, created_at FROM users WHERE email = ?`)
      .get(normalizedEmail) as
      | { id: string; email: string; password_hash: string; role: 'student' | 'admin'; created_at: string }
      | undefined;

    if (!userRow || !verifyPassword(parsed.data.password, userRow.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const session = createSession(db, userRow.id);
    const profile = getOrCreateProfile(db, userRow.id);

    res.json({
      token: session.token,
      expiresAt: session.expiresAt,
      user: {
        id: userRow.id,
        email: userRow.email,
        role: userRow.role,
        createdAt: userRow.created_at,
      },
      profile,
    });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.sessionTokenHash) {
      revokeSession(db, req.sessionTokenHash);
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const profile = getOrCreateProfile(db, req.user!.id);
    res.json({ user: req.user, profile });
  });

  app.post('/api/auth/change-password', requireAuth, (req: AuthenticatedRequest, res) => {
    const parsed = ChangePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid password input.' });
      return;
    }

    const userRow = db
      .prepare(`SELECT password_hash FROM users WHERE id = ?`)
      .get(req.user!.id) as { password_hash: string } | undefined;

    if (!userRow || !verifyPassword(parsed.data.currentPassword, userRow.password_hash)) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }

    const nextHash = hashPassword(parsed.data.newPassword);
    db.prepare(`UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`).run(
      nextHash,
      req.user!.id
    );
    res.json({ ok: true });
  });

  // ==================== STUDENT PROFILE ====================
  app.get('/api/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ profile: getOrCreateProfile(db, req.user!.id) });
  });

  app.put('/api/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const parsed = ProfileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid profile data.',
        details: parsed.error.issues,
      });
      return;
    }

    try {
      const profile = updateProfile(db, req.user!.id, parsed.data);
      res.json({ profile });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // ==================== DASHBOARD ====================
  app.get('/api/dashboard', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json(getDashboardSummary(db, req.user!.id));
  });

  // ==================== SKILL ASSESSMENT ====================
  app.get('/api/assessments/latest', requireAuth, (req: AuthenticatedRequest, res) => {
    const careerId = typeof req.query.careerId === 'string' ? req.query.careerId : undefined;
    const profile = getOrCreateProfile(db, req.user!.id);
    const assessment = getLatestAssessment(db, req.user!.id, careerId ?? profile.selectedCareerId);
    res.json({ assessment });
  });

  app.post('/api/assessments', requireAuth, (req: AuthenticatedRequest, res) => {
    const parsed = AssessmentSubmitSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid skill assessment submission.',
        details: parsed.error.issues,
      });
      return;
    }

    try {
      const assessment = saveAssessment(db, {
        userId: req.user!.id,
        careerId: parsed.data.careerId,
        notes: parsed.data.notes,
        skills: parsed.data.skills.map((s) => ({
          skillId: s.skillId,
          proficiency: s.proficiency as ProficiencyLevel,
          neverPracticed: s.neverPracticed,
          evidence: s.evidence,
        })),
      });
      const gapAnalysis = getSkillGapAnalysisForUser(db, req.user!.id, assessment.careerId);
      res.status(201).json({ assessment, gapAnalysis });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // ==================== SKILL-GAP ANALYSIS ====================
  app.get('/api/skill-gaps', requireAuth, (req: AuthenticatedRequest, res) => {
    const careerId = typeof req.query.careerId === 'string' ? req.query.careerId : undefined;
    const profile = getOrCreateProfile(db, req.user!.id);
    const gapAnalysis = getSkillGapAnalysisForUser(db, req.user!.id, careerId ?? profile.selectedCareerId);
    res.json({ gapAnalysis });
  });

  app.post('/api/skill-gaps/explain', requireAuth, aiRateLimit, async (req: AuthenticatedRequest, res) => {
    const profile = getOrCreateProfile(db, req.user!.id);
    const careerId = typeof req.body?.careerId === 'string' ? req.body.careerId : profile.selectedCareerId;
    const gapAnalysis = getSkillGapAnalysisForUser(db, req.user!.id, careerId);

    if (!gapAnalysis) {
      res.status(400).json({ error: 'Complete a skill assessment before requesting gap coaching.' });
      return;
    }

    const topSkillNames = gapAnalysis.gaps
      .filter((g) => g.gap > 0)
      .slice(0, 3)
      .map((g) => g.skillName)
      .join(' ');

    const rag = await retrieveRelevantResources(db, {
      query: `${gapAnalysis.careerName} ${topSkillNames}`,
      careerId: gapAnalysis.careerId,
      topK: 4,
    });

    const explanation = await generateAiGapExplanation({
      studentName: profile.fullName,
      academicYear: profile.academicYear,
      learningStyle: profile.learningStyle,
      gapAnalysis,
      groundedSources: rag.results,
    });

    res.json({ explanation });
  });

  // ==================== PERSONALIZED ROADMAP ====================
  app.get('/api/roadmaps/latest', requireAuth, (req: AuthenticatedRequest, res) => {
    const careerId = typeof req.query.careerId === 'string' ? req.query.careerId : undefined;
    const profile = getOrCreateProfile(db, req.user!.id);
    const roadmap = getLatestRoadmap(db, req.user!.id, careerId ?? profile.selectedCareerId);
    res.json({ roadmap });
  });

  app.post('/api/roadmaps/generate', requireAuth, aiRateLimit, async (req: AuthenticatedRequest, res) => {
    const parsed = GenerateRoadmapSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid roadmap generation request.' });
      return;
    }

    const profile = getOrCreateProfile(db, req.user!.id);
    const targetCareerId = parsed.data.careerId || profile.selectedCareerId;
    if (!targetCareerId) {
      res.status(400).json({ error: 'Please select a target career first.' });
      return;
    }

    const gapAnalysis = getSkillGapAnalysisForUser(db, req.user!.id, targetCareerId);
    if (!gapAnalysis) {
      res.status(400).json({ error: 'Please complete a skill assessment before generating your roadmap.' });
      return;
    }

    const careerResources = listLearningResources(db, { careerId: targetCareerId });
    const resourcesBySkill = new Map<string, LearningResource[]>();
    for (const r of careerResources) {
      if (!resourcesBySkill.has(r.skillId)) resourcesBySkill.set(r.skillId, []);
      resourcesBySkill.get(r.skillId)!.push(r);
    }

    // Step 1: Always run deterministic prerequisite-aware engine first
    const plan = generateRuleBasedRoadmap({
      careerName: gapAnalysis.careerName,
      studentName: profile.fullName,
      weeklyHours: profile.weeklyHours,
      learningStyle: profile.learningStyle,
      gapAnalysis,
      resourcesBySkill,
    });

    // Step 2: Optional LLM enrichment with honest fallback
    const enrichment = await enrichRoadmapWithAi({
      plan,
      careerName: gapAnalysis.careerName,
      studentName: profile.fullName,
      academicYear: profile.academicYear,
      learningStyle: profile.learningStyle,
      enableAi: parsed.data.useAiEnhancement,
    });

    const saved = saveGeneratedRoadmap(db, {
      userId: req.user!.id,
      careerId: targetCareerId,
      assessmentId: gapAnalysis.assessmentId,
      plan,
      summary: enrichment.summary,
      stageExplanations: enrichment.stageExplanations,
      generationMode: enrichment.mode,
      aiFallbackReason: enrichment.fallbackReason,
    });

    res.status(201).json({ roadmap: saved });
  });

  app.patch('/api/roadmap-items/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const parsed = UpdateItemStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid status. Use pending, in_progress, or completed.' });
      return;
    }

    try {
      const result = updateRoadmapItemStatus(db, req.user!.id, req.params.id, parsed.data.status);
      res.json(result);
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  // ==================== LEARNING RESOURCES & RAG ====================
  app.get('/api/resources', requireAuth, (req: AuthenticatedRequest, res) => {
    const profile = getOrCreateProfile(db, req.user!.id);
    const careerId =
      typeof req.query.careerId === 'string'
        ? req.query.careerId === 'all'
          ? undefined
          : req.query.careerId
        : profile.selectedCareerId ?? undefined;
    const skillId = typeof req.query.skillId === 'string' && req.query.skillId !== 'all' ? req.query.skillId : undefined;
    const difficulty = typeof req.query.difficulty === 'string' ? req.query.difficulty : undefined;
    const resourceType = typeof req.query.resourceType === 'string' ? req.query.resourceType : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;

    const resources = listLearningResources(db, {
      careerId,
      skillId,
      difficulty,
      resourceType,
      search,
    });

    const gapAnalysis = getSkillGapAnalysisForUser(db, req.user!.id, profile.selectedCareerId);
    const gapBySkillId = new Map((gapAnalysis?.gaps ?? []).map((g) => [g.skillId, g]));

    const enriched = resources.map((r) => {
      const gap = gapBySkillId.get(r.skillId);
      let reason = `Curated ${r.resourceType.toLowerCase()} for ${r.skillName}.`;
      if (gap && gap.gap > 0) {
        reason = `Recommended to close your ${gap.gap}-level gap in ${gap.skillName} (${gap.priority} priority).`;
      } else if (gap && gap.gap === 0) {
        reason = `Reference material to reinforce your proficiency in ${gap.skillName}.`;
      }
      return { ...r, reasonForRecommendation: reason };
    });

    res.json({ resources: enriched });
  });

  app.post('/api/rag/query', requireAuth, aiRateLimit, async (req: AuthenticatedRequest, res) => {
    const parsed = RagQuerySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid RAG query.' });
      return;
    }

    const retrieval = await retrieveRelevantResources(db, {
      query: parsed.data.query,
      skillId: parsed.data.skillId,
      careerId: parsed.data.careerId,
      topK: parsed.data.topK,
    });

    if (!parsed.data.synthesizeWithAi) {
      res.json({
        retrievalMethod: retrieval.retrievalMethod,
        retrieved: retrieval.results,
        synthesis: null,
      });
      return;
    }

    const synthesis = await summarizeRetrievedResourcesWithAi({
      query: parsed.data.query,
      retrieved: retrieval.results,
    });

    res.json({
      retrievalMethod: retrieval.retrievalMethod,
      retrieved: retrieval.results,
      synthesis,
    });
  });

  app.post('/api/rag/ingest', requireAuth, aiRateLimit, async (req: AuthenticatedRequest, res) => {
    const parsed = RagIngestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid resource submission.',
        details: parsed.error.issues,
      });
      return;
    }

    try {
      const result = await ingestLearningResource(db, parsed.data);
      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // ==================== PROJECTS ====================
  app.get('/api/projects', requireAuth, (req: AuthenticatedRequest, res) => {
    const careerId =
      typeof req.query.careerId === 'string' && req.query.careerId !== 'all' ? req.query.careerId : undefined;
    const projects = getProjectRecommendationsForUser(db, req.user!.id, careerId);
    res.json({ projects });
  });

  app.patch('/api/projects/:id/status', requireAuth, (req: AuthenticatedRequest, res) => {
    const parsed = UpdateProjectStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid project status.' });
      return;
    }

    try {
      const project = updateProjectStatus(db, req.user!.id, req.params.id, parsed.data.status);
      res.json({ project });
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  // ==================== PROGRESS & DATA EXPORT ====================
  app.get('/api/progress', requireAuth, (req: AuthenticatedRequest, res) => {
    const progress = getProgressOverview(db, req.user!.id);
    const profile = getOrCreateProfile(db, req.user!.id);
    const roadmap = getLatestRoadmap(db, req.user!.id, profile.selectedCareerId);
    const projects = getProjectRecommendationsForUser(db, req.user!.id, profile.selectedCareerId);
    res.json({ progress, roadmap, projects });
  });

  app.get('/api/account/export', requireAuth, (req: AuthenticatedRequest, res) => {
    const summary = getDashboardSummary(db, req.user!.id);
    res.json({
      exportedAt: new Date().toISOString(),
      account: req.user,
      ...summary,
    });
  });

  // ==================== AI AGENT HUB ====================
  const AgentTypeSchema = z.enum(['scout', 'tutor', 'interview', 'scheduler', 'reviewer', 'resume']);

  const ScoutRequestSchema = z.object({
    sessionId: z.string().optional(),
    query: z.string().trim().min(2, 'Enter a skill, course, or project topic to search.').max(260),
    focusSkill: z.string().trim().max(80).optional().default(''),
    freeFirst: z.boolean().optional().default(true),
    includePaidCertificates: z.boolean().optional().default(true),
    includeGithubProjects: z.boolean().optional().default(true),
    difficulty: z.enum(['All', 'Beginner', 'Intermediate', 'Advanced']).optional().default('All'),
    targetKind: z.enum(['all', 'course', 'project']).optional().default('all'),
  });

  const TutorRequestSchema = z.object({
    sessionId: z.string().optional(),
    topic: z.string().trim().min(2, 'Enter a topic to practice.').max(140),
    difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']).optional().default('Beginner'),
    mode: z.enum(['quiz', 'challenge', 'explain']).optional().default('quiz'),
  });

  const InterviewRequestSchema = z.object({
    sessionId: z.string().optional(),
    interviewMode: z.enum(['technical', 'project', 'behavioral']).optional().default('technical'),
    message: z.string().trim().min(2, 'Enter your response or starting prompt.').max(3000),
  });

  const ReviewerRequestSchema = z.object({
    sessionId: z.string().optional(),
    languageOrStack: z.string().trim().min(1, 'Specify language or stack.').max(80),
    reviewFocus: z.enum(['debugging', 'architecture', 'performance', 'general']).optional().default('debugging'),
    submission: z.string().trim().min(10, 'Paste code, an architecture outline, or an error log (at least 10 characters).').max(8000),
  });

  const ResumeRequestSchema = z.object({
    sessionId: z.string().optional(),
    targetRole: z.string().trim().max(100).optional().default(''),
    content: z.string().trim().min(20, 'Paste resume bullets or portfolio descriptions (at least 20 characters).').max(8000),
  });

  const StudyPlanGenerateSchema = z.object({
    weeklyHours: z.number().int().min(2).max(40).optional(),
    weekLabel: z.string().trim().min(2).max(60).optional(),
    checkInNote: z.string().trim().max(1000).optional(),
    missedDays: z.array(z.string().trim().max(20)).max(7).optional(),
  });

  const StudyPlanPatchSchema = z.object({
    blocks: z
      .array(
        z.object({
          id: z.string().min(1),
          day: z.string().min(1),
          focusTitle: z.string().min(1),
          skillName: z.string().min(1),
          roadmapItemId: z.string().nullable(),
          durationHours: z.number().min(0.5).max(16),
          activityType: z.enum(['Learn', 'Practice', 'Build', 'Review']),
          goal: z.string(),
          completed: z.boolean(),
        })
      )
      .max(20)
      .optional(),
    checkInNote: z.string().trim().max(1000).optional(),
  });

  const SaveDiscoverySchema = z.object({
    kind: z.enum(['course', 'project']),
    title: z.string().trim().min(2).max(200),
    provider: z.string().trim().min(1).max(120),
    url: z.string().trim().url('A valid http/https URL is required.'),
    costTier: z.enum(['free', 'freemium', 'paid']).optional().default('free'),
    popularityNote: z.string().trim().max(200).optional().default(''),
    skillId: z.string().nullable().optional().default(null),
    skillName: z.string().trim().max(100).optional().default(''),
    difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']).optional().default('Beginner'),
    description: z.string().trim().min(5).max(600),
    rankingScore: z.number().int().min(0).max(100).optional().default(70),
    sourceMetadata: z.record(z.string(), z.unknown()).optional().default({}),
  });

  const buildStudentAgentContext = (userId: string): StudentAgentContext => {
    const profile = getOrCreateProfile(db, userId);
    const career = profile.selectedCareerId ? getCareerById(db, profile.selectedCareerId) : null;
    const gapAnalysis = getSkillGapAnalysisForUser(db, userId, profile.selectedCareerId);
    const roadmap = getLatestRoadmap(db, userId, profile.selectedCareerId);
    return { profile, career, gapAnalysis, roadmap };
  };

  app.get('/api/agents/sessions', requireAuth, (req: AuthenticatedRequest, res) => {
    const rawType = typeof req.query.agentType === 'string' ? req.query.agentType : undefined;
    const parsedType = rawType ? AgentTypeSchema.safeParse(rawType) : null;
    const filterType: AgentType | undefined = parsedType?.success ? parsedType.data : undefined;
    res.json({ sessions: listAgentSessions(db, req.user!.id, filterType) });
  });

  app.get('/api/agents/sessions/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const session = getAgentSessionWithMessages(db, req.user!.id, req.params.id);
    if (!session) {
      res.status(404).json({ error: 'Agent session not found.' });
      return;
    }
    res.json({ session });
  });

  app.delete('/api/agents/sessions/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const removed = deleteAgentSession(db, req.user!.id, req.params.id);
    if (!removed) {
      res.status(404).json({ error: 'Agent session not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/agents/scout', requireAuth, aiRateLimit, async (req: AuthenticatedRequest, res) => {
    const parsed = ScoutRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid course search request.' });
      return;
    }

    const ctx = buildStudentAgentContext(req.user!.id);
    let session = parsed.data.sessionId
      ? getAgentSessionWithMessages(db, req.user!.id, parsed.data.sessionId)
      : null;
    if (!session || session.agentType !== 'scout') {
      session = createAgentSession(db, {
        userId: req.user!.id,
        agentType: 'scout',
        title: parsed.data.focusSkill ? `Scout: ${parsed.data.focusSkill}` : `Scout: ${parsed.data.query.slice(0, 48)}`,
        context: { careerId: ctx.career?.id ?? null },
      });
    }

    appendAgentMessage(db, {
      sessionId: session.id,
      userId: req.user!.id,
      role: 'user',
      content: parsed.data.query,
    });

    const result = await runScoutAgent(db, ctx, {
      query: parsed.data.query,
      focusSkill: parsed.data.focusSkill,
      preferences: {
        freeFirst: parsed.data.freeFirst,
        includePaidCertificates: parsed.data.includePaidCertificates,
        includeGithubProjects: parsed.data.includeGithubProjects,
        difficulty: parsed.data.difficulty,
        targetKind: parsed.data.targetKind,
      },
    });

    const assistantMsg = appendAgentMessage(db, {
      sessionId: session.id,
      userId: req.user!.id,
      role: 'assistant',
      content: result.content,
      structuredPayload: result.payload,
      sources: result.sources,
      mode: result.mode,
      fallbackReason: result.fallbackReason,
    });

    res.json({
      session: getAgentSessionWithMessages(db, req.user!.id, session.id),
      message: assistantMsg,
    });
  });

  app.post('/api/agents/tutor', requireAuth, aiRateLimit, async (req: AuthenticatedRequest, res) => {
    const parsed = TutorRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid tutor request.' });
      return;
    }

    const ctx = buildStudentAgentContext(req.user!.id);
    let session = parsed.data.sessionId
      ? getAgentSessionWithMessages(db, req.user!.id, parsed.data.sessionId)
      : null;
    if (!session || session.agentType !== 'tutor') {
      session = createAgentSession(db, {
        userId: req.user!.id,
        agentType: 'tutor',
        title: `Quiz: ${parsed.data.topic.slice(0, 48)}`,
        context: { difficulty: parsed.data.difficulty, mode: parsed.data.mode },
      });
    }

    appendAgentMessage(db, {
      sessionId: session.id,
      userId: req.user!.id,
      role: 'user',
      content: `Practice ${parsed.data.mode} on ${parsed.data.topic} (${parsed.data.difficulty})`,
    });

    const result = await runTutorAgent(ctx, {
      topic: parsed.data.topic,
      difficulty: parsed.data.difficulty,
      mode: parsed.data.mode,
    });

    const assistantMsg = appendAgentMessage(db, {
      sessionId: session.id,
      userId: req.user!.id,
      role: 'assistant',
      content: result.content,
      structuredPayload: result.payload,
      mode: result.mode,
      fallbackReason: result.fallbackReason,
    });

    res.json({
      session: getAgentSessionWithMessages(db, req.user!.id, session.id),
      message: assistantMsg,
    });
  });

  app.post('/api/agents/interview', requireAuth, aiRateLimit, async (req: AuthenticatedRequest, res) => {
    const parsed = InterviewRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid interview input.' });
      return;
    }

    const ctx = buildStudentAgentContext(req.user!.id);
    let session = parsed.data.sessionId
      ? getAgentSessionWithMessages(db, req.user!.id, parsed.data.sessionId)
      : null;
    if (!session || session.agentType !== 'interview') {
      session = createAgentSession(db, {
        userId: req.user!.id,
        agentType: 'interview',
        title: `${parsed.data.interviewMode[0].toUpperCase()}${parsed.data.interviewMode.slice(1)} Mock Interview`,
        context: { interviewMode: parsed.data.interviewMode },
      });
    }

    const priorHistory = session.messages ?? [];
    appendAgentMessage(db, {
      sessionId: session.id,
      userId: req.user!.id,
      role: 'user',
      content: parsed.data.message,
    });

    const result = await runInterviewAgent(ctx, {
      interviewMode: parsed.data.interviewMode,
      userMessage: parsed.data.message,
      history: priorHistory,
    });

    const assistantMsg = appendAgentMessage(db, {
      sessionId: session.id,
      userId: req.user!.id,
      role: 'assistant',
      content: result.content,
      structuredPayload: result.payload,
      mode: result.mode,
      fallbackReason: result.fallbackReason,
    });

    res.json({
      session: getAgentSessionWithMessages(db, req.user!.id, session.id),
      message: assistantMsg,
    });
  });

  app.post('/api/agents/reviewer', requireAuth, aiRateLimit, async (req: AuthenticatedRequest, res) => {
    const parsed = ReviewerRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid code review submission.' });
      return;
    }

    const ctx = buildStudentAgentContext(req.user!.id);
    let session = parsed.data.sessionId
      ? getAgentSessionWithMessages(db, req.user!.id, parsed.data.sessionId)
      : null;
    if (!session || session.agentType !== 'reviewer') {
      session = createAgentSession(db, {
        userId: req.user!.id,
        agentType: 'reviewer',
        title: `Review: ${parsed.data.languageOrStack} (${parsed.data.reviewFocus})`,
        context: { languageOrStack: parsed.data.languageOrStack },
      });
    }

    appendAgentMessage(db, {
      sessionId: session.id,
      userId: req.user!.id,
      role: 'user',
      content: `[${parsed.data.languageOrStack} · ${parsed.data.reviewFocus}]\n${parsed.data.submission.slice(0, 1200)}`,
    });

    const result = await runReviewerAgent(ctx, {
      languageOrStack: parsed.data.languageOrStack,
      reviewFocus: parsed.data.reviewFocus,
      submission: parsed.data.submission,
    });

    const assistantMsg = appendAgentMessage(db, {
      sessionId: session.id,
      userId: req.user!.id,
      role: 'assistant',
      content: result.content,
      structuredPayload: result.payload,
      mode: result.mode,
      fallbackReason: result.fallbackReason,
    });

    res.json({
      session: getAgentSessionWithMessages(db, req.user!.id, session.id),
      message: assistantMsg,
    });
  });

  app.post('/api/agents/resume', requireAuth, aiRateLimit, async (req: AuthenticatedRequest, res) => {
    const parsed = ResumeRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid resume critique input.' });
      return;
    }

    const ctx = buildStudentAgentContext(req.user!.id);
    const roleLabel = parsed.data.targetRole || ctx.career?.name || 'Software Engineer';
    let session = parsed.data.sessionId
      ? getAgentSessionWithMessages(db, req.user!.id, parsed.data.sessionId)
      : null;
    if (!session || session.agentType !== 'resume') {
      session = createAgentSession(db, {
        userId: req.user!.id,
        agentType: 'resume',
        title: `Resume Critique: ${roleLabel.slice(0, 40)}`,
        context: { targetRole: roleLabel },
      });
    }

    appendAgentMessage(db, {
      sessionId: session.id,
      userId: req.user!.id,
      role: 'user',
      content: parsed.data.content.slice(0, 1200),
    });

    const result = await runResumeAgent(ctx, {
      targetRole: roleLabel,
      content: parsed.data.content,
    });

    const assistantMsg = appendAgentMessage(db, {
      sessionId: session.id,
      userId: req.user!.id,
      role: 'assistant',
      content: result.content,
      structuredPayload: result.payload,
      mode: result.mode,
      fallbackReason: result.fallbackReason,
    });

    res.json({
      session: getAgentSessionWithMessages(db, req.user!.id, session.id),
      message: assistantMsg,
    });
  });

  // Weekly Study Scheduler & Accountability
  app.get('/api/agents/study-plans/latest', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ studyPlan: getLatestStudyPlan(db, req.user!.id) });
  });

  app.post('/api/agents/study-plans/generate', requireAuth, aiRateLimit, async (req: AuthenticatedRequest, res) => {
    const parsed = StudyPlanGenerateSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid study plan request.' });
      return;
    }

    const ctx = buildStudentAgentContext(req.user!.id);
    const weeklyHours = parsed.data.weeklyHours ?? ctx.profile.weeklyHours;
    const now = new Date();
    const defaultLabel = `Week of ${now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
    const weekLabel = parsed.data.weekLabel || defaultLabel;

    const generated = await runSchedulerAgent(ctx, {
      weeklyHours,
      weekLabel,
      checkInNote: parsed.data.checkInNote,
      missedDays: parsed.data.missedDays,
    });

    const saved = saveStudyPlan(db, {
      userId: req.user!.id,
      weekLabel,
      weeklyHours,
      blocks: generated.blocks,
      accountability: generated.accountability,
      mode: generated.mode,
      fallbackReason: generated.fallbackReason,
    });

    res.status(201).json({ studyPlan: saved });
  });

  app.patch('/api/agents/study-plans/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const parsed = StudyPlanPatchSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid study plan update.' });
      return;
    }

    try {
      const studyPlan = updateStudyPlan(db, req.user!.id, req.params.id, {
        blocks: parsed.data.blocks as StudyBlock[] | undefined,
        checkInNote: parsed.data.checkInNote,
      });
      res.json({ studyPlan });
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  // Saved Discoveries & One-Click Save to Roadmap / Library
  app.get('/api/discoveries', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ discoveries: listSavedDiscoveries(db, req.user!.id) });
  });

  app.post('/api/discoveries', requireAuth, (req: AuthenticatedRequest, res) => {
    const parsed = SaveDiscoverySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid discovery item.' });
      return;
    }
    const safeUrl = sanitizeHttpUrl(parsed.data.url);
    if (!safeUrl) {
      res.status(400).json({ error: 'Only http:// and https:// URLs are permitted.' });
      return;
    }

    const discovery = upsertSavedDiscovery(db, {
      userId: req.user!.id,
      kind: parsed.data.kind,
      title: parsed.data.title,
      provider: parsed.data.provider,
      url: safeUrl,
      costTier: parsed.data.costTier,
      popularityNote: parsed.data.popularityNote,
      skillId: parsed.data.skillId,
      skillName: parsed.data.skillName,
      difficulty: parsed.data.difficulty,
      description: parsed.data.description,
      rankingScore: parsed.data.rankingScore,
      sourceMetadata: parsed.data.sourceMetadata,
    });

    res.status(201).json({ discovery });
  });

  app.delete('/api/discoveries/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const removed = deleteSavedDiscovery(db, req.user!.id, req.params.id);
    if (!removed) {
      res.status(404).json({ error: 'Saved discovery not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/discoveries/:id/save-to-library', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const skillId = typeof req.body?.skillId === 'string' ? req.body.skillId : undefined;
      const result = saveDiscoveryToLibrary(db, {
        userId: req.user!.id,
        discoveryId: req.params.id,
        skillId,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/discoveries/:id/save-to-roadmap', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const estimatedHours =
        typeof req.body?.estimatedHours === 'number' ? req.body.estimatedHours : undefined;
      const result = saveDiscoveryToRoadmap(db, {
        userId: req.user!.id,
        discoveryId: req.params.id,
        estimatedHours,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // Return JSON 404 for unknown API routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return app;
}
