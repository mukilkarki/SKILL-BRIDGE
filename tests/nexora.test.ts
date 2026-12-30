import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { createDatabase } from '../src/server/db.ts';
import { createExpressApp } from '../src/server/app.ts';
import { seedDatabase } from '../src/server/seed.ts';
import { getCareerSkills } from '../src/server/repository.ts';
import { computeSkillGapAnalysis, generateRuleBasedRoadmap } from '../src/server/engines.ts';
import { ingestLearningResource, retrieveRelevantResources } from '../src/server/rag.ts';

async function startTestServer() {
  const db = createDatabase(':memory:');
  const app = createExpressApp(db);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;
  return {
    db,
    baseUrl,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => {
          db.close();
          resolve();
        });
      }),
  };
}

async function apiJson(
  baseUrl: string,
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {}
) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

test('Authentication: register, login, protected access, and logout', async () => {
  const ctx = await startTestServer();
  try {
    // Unauthorized request must return 401
    const unauth = await apiJson(ctx.baseUrl, '/api/dashboard');
    assert.equal(unauth.status, 401);

    // Registration
    const reg = await apiJson(ctx.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { email: 'student1@college.edu', password: 'password123', fullName: 'Aarav Patel' },
    });
    assert.equal(reg.status, 201);
    assert.ok(reg.data.token);
    assert.equal(reg.data.profile.fullName, 'Aarav Patel');

    // Duplicate registration rejected
    const dup = await apiJson(ctx.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { email: 'student1@college.edu', password: 'password123', fullName: 'Aarav Patel' },
    });
    assert.equal(dup.status, 409);

    // Login with wrong password rejected
    const badLogin = await apiJson(ctx.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'student1@college.edu', password: 'wrongpassword' },
    });
    assert.equal(badLogin.status, 401);

    // Valid login succeeds
    const login = await apiJson(ctx.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'student1@college.edu', password: 'password123' },
    });
    assert.equal(login.status, 200);
    const token = login.data.token as string;

    // Logout revokes session
    const out = await apiJson(ctx.baseUrl, '/api/auth/logout', { method: 'POST', token });
    assert.equal(out.status, 200);

    const afterLogout = await apiJson(ctx.baseUrl, '/api/auth/me', { token });
    assert.equal(afterLogout.status, 401);
  } finally {
    await ctx.close();
  }
});

test('Profile CRUD and Assessment validation', async () => {
  const ctx = await startTestServer();
  try {
    const reg = await apiJson(ctx.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { email: 'maya@college.edu', password: 'password123', fullName: 'Maya Lin' },
    });
    const token = reg.data.token as string;

    // Update profile
    const updated = await apiJson(ctx.baseUrl, '/api/profile', {
      method: 'PUT',
      token,
      body: {
        college: 'State Engineering University',
        department: 'Computer Science',
        academicYear: 'First Year',
        interests: ['Web Apps', 'APIs'],
        careerGoal: 'Build full-stack apps by second year',
        selectedCareerId: 'career-fullstack',
        learningStyle: 'hands-on-projects',
        weeklyHours: 10,
        existingSkills: ['HTML'],
        onboardingCompleted: true,
      },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.profile.completionPercent, 100);
    assert.equal(updated.data.profile.weeklyHours, 10);

    // Invalid assessment (proficiency out of bounds) rejected
    const invalidAsmt = await apiJson(ctx.baseUrl, '/api/assessments', {
      method: 'POST',
      token,
      body: {
        careerId: 'career-fullstack',
        notes: 'invalid test',
        skills: [{ skillId: 'skill-fs-js', proficiency: 5, neverPracticed: false, evidence: '' }],
      },
    });
    assert.equal(invalidAsmt.status, 400);

    // Valid assessment submission persists & returns deterministic gap analysis
    const validAsmt = await apiJson(ctx.baseUrl, '/api/assessments', {
      method: 'POST',
      token,
      body: {
        careerId: 'career-fullstack',
        notes: 'First-year baseline',
        skills: [
          { skillId: 'skill-fs-html', proficiency: 2, neverPracticed: false, evidence: 'Built landing page' },
          { skillId: 'skill-fs-js', proficiency: 1, neverPracticed: false, evidence: 'Basic syntax' },
        ],
      },
    });
    assert.equal(validAsmt.status, 201);
    const jsGap = validAsmt.data.gapAnalysis.gaps.find((g: { skillId: string }) => g.skillId === 'skill-fs-js');
    assert.equal(jsGap.currentLevel, 1);
    assert.equal(jsGap.requiredLevel, 3);
    assert.equal(jsGap.gap, 2);
  } finally {
    await ctx.close();
  }
});

test('Skill-Gap Engine & Prerequisite-Respecting Roadmap Generation', () => {
  const db = createDatabase(':memory:');
  seedDatabase(db);
  try {
    const skills = getCareerSkills(db, 'career-fullstack');
    const analysis = computeSkillGapAnalysis({
      assessmentId: 'test-asmt',
      careerId: 'career-fullstack',
      careerName: 'Full-stack Developer',
      assessedAt: new Date().toISOString(),
      careerSkills: skills,
      studentEntries: [
        { skillId: 'skill-fs-html', proficiency: 3, neverPracticed: false, evidence: '' },
        { skillId: 'skill-fs-js', proficiency: 1, neverPracticed: false, evidence: '' },
      ],
    });

    // HTML mastered -> gap 0; JavaScript required 3 vs current 1 -> gap 2; Next.js missing -> gap 2
    const html = analysis.gaps.find((g) => g.skillId === 'skill-fs-html')!;
    const js = analysis.gaps.find((g) => g.skillId === 'skill-fs-js')!;
    const nextjs = analysis.gaps.find((g) => g.skillId === 'skill-fs-nextjs')!;

    assert.equal(html.gap, 0);
    assert.equal(html.priority, 'Mastered');
    assert.equal(js.gap, 2);
    assert.ok(js.priorityScore > 50);
    assert.ok(nextjs.unmetPrerequisites.includes('React'));

    // Generate rule-based roadmap at 10 hrs/week
    const plan = generateRuleBasedRoadmap({
      careerName: 'Full-stack Developer',
      studentName: 'Test Student',
      weeklyHours: 10,
      learningStyle: 'hands-on-projects',
      gapAnalysis: analysis,
      resourcesBySkill: new Map(),
    });

    const flatOrder = plan.stages.flatMap((s) => s.items.map((i) => i.skillId));
    // Verify prerequisites strictly appear before dependent skills
    assert.ok(flatOrder.indexOf('skill-fs-prog-fund') < flatOrder.indexOf('skill-fs-js'));
    assert.ok(flatOrder.indexOf('skill-fs-js') < flatOrder.indexOf('skill-fs-ts'));
    assert.ok(flatOrder.indexOf('skill-fs-js') < flatOrder.indexOf('skill-fs-react'));
    assert.ok(flatOrder.indexOf('skill-fs-react') < flatOrder.indexOf('skill-fs-nextjs'));
    assert.ok(flatOrder.indexOf('skill-fs-nextjs') < flatOrder.indexOf('skill-fs-deploy'));

    // Verify exact duration calculation
    const expectedWeeks = Math.ceil(plan.totalEstimatedHours / 10);
    assert.equal(plan.totalEstimatedWeeks, expectedWeeks);
  } finally {
    db.close();
  }
});

test('RAG Ingestion, Metadata Preservation, Retrieval Relevance & Missing Context Handling', async () => {
  const db = createDatabase(':memory:');
  seedDatabase(db);
  try {
    const ingested = await ingestLearningResource(
      db,
      {
        skillId: 'skill-emb-comms',
        title: 'CAN Bus and SPI Timing Reference',
        provider: 'Embedded Reference Lab',
        url: 'https://example.org/spi-timing',
        topic: 'SPI clock polarity, phase, and oscilloscope verification',
        difficulty: 'Intermediate',
        resourceType: 'Documentation',
        description: 'Detailed guide to SPI CPOL and CPHA timing modes on microcontrollers.',
        documentContent:
          'SPI communication configures clock polarity (CPOL) and clock phase (CPHA) across four bus modes. Always assert the chip-select line low before clocking MOSI and MISO frames.',
      },
      { skipEmbeddings: true }
    );

    assert.equal(ingested.chunksCreated, 1);

    const found = await retrieveRelevantResources(db, {
      query: 'SPI clock polarity CPOL chip select',
      careerId: 'career-embedded',
      preferKeywordOnly: true,
    });

    assert.ok(found.results.length >= 1);
    assert.equal(found.results[0].title, 'CAN Bus and SPI Timing Reference');
    assert.equal(found.results[0].url, 'https://example.org/spi-timing');
    assert.equal(found.retrievalMethod, 'keyword');

    // Missing context returns empty gracefully
    const empty = await retrieveRelevantResources(db, {
      query: 'zzzzquantum_nonexistent_xyz',
      skillId: 'skill-emb-comms',
      preferKeywordOnly: true,
    });
    assert.ok(Array.isArray(empty.results));
  } finally {
    db.close();
  }
});

test('Roadmap Persistence & Progress Tracking (complete + reopen)', async () => {
  const ctx = await startTestServer();
  try {
    const reg = await apiJson(ctx.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { email: 'progress@college.edu', password: 'password123', fullName: 'Devika Rao' },
    });
    const token = reg.data.token as string;

    await apiJson(ctx.baseUrl, '/api/profile', {
      method: 'PUT',
      token,
      body: { selectedCareerId: 'career-aiml', weeklyHours: 8, onboardingCompleted: true },
    });

    await apiJson(ctx.baseUrl, '/api/assessments', {
      method: 'POST',
      token,
      body: {
        careerId: 'career-aiml',
        notes: 'AI baseline',
        skills: [{ skillId: 'skill-ai-python', proficiency: 1, neverPracticed: false, evidence: 'Intro course' }],
      },
    });

    const gen = await apiJson(ctx.baseUrl, '/api/roadmaps/generate', {
      method: 'POST',
      token,
      body: { careerId: 'career-aiml', useAiEnhancement: false },
    });
    assert.equal(gen.status, 201);
    const firstItemId = gen.data.roadmap.stages[0].items[0].id as string;
    const totalItems = gen.data.roadmap.totalItemsCount as number;

    // Mark first activity complete
    const done = await apiJson(ctx.baseUrl, `/api/roadmap-items/${firstItemId}`, {
      method: 'PATCH',
      token,
      body: { status: 'completed' },
    });
    assert.equal(done.status, 200);
    assert.equal(done.data.roadmap.completedItemsCount, 1);
    assert.equal(done.data.roadmap.completionPercent, Math.round((1 / totalItems) * 100));

    // Reopen activity -> back to 0%
    const reopened = await apiJson(ctx.baseUrl, `/api/roadmap-items/${firstItemId}`, {
      method: 'PATCH',
      token,
      body: { status: 'pending' },
    });
    assert.equal(reopened.status, 200);
    assert.equal(reopened.data.roadmap.completedItemsCount, 0);
    assert.equal(reopened.data.roadmap.completionPercent, 0);
  } finally {
    await ctx.close();
  }
});

test('AI Agent Hub: all 6 agents, session persistence, ownership isolation, and one-click save to roadmap', async () => {
  const ctx = await startTestServer();
  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    // Student A setup
    const regA = await apiJson(ctx.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { email: 'agentA@college.edu', password: 'password123', fullName: 'Rohan Nair' },
    });
    const tokenA = regA.data.token as string;

    // Student B for ownership isolation checks
    const regB = await apiJson(ctx.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { email: 'agentB@college.edu', password: 'password123', fullName: 'Priya Singh' },
    });
    const tokenB = regB.data.token as string;

    await apiJson(ctx.baseUrl, '/api/profile', {
      method: 'PUT',
      token: tokenA,
      body: { selectedCareerId: 'career-fullstack', weeklyHours: 10, onboardingCompleted: true },
    });
    await apiJson(ctx.baseUrl, '/api/assessments', {
      method: 'POST',
      token: tokenA,
      body: {
        careerId: 'career-fullstack',
        notes: 'Baseline',
        skills: [{ skillId: 'skill-fs-js', proficiency: 1, neverPracticed: false, evidence: '' }],
      },
    });
    const roadmapRes = await apiJson(ctx.baseUrl, '/api/roadmaps/generate', {
      method: 'POST',
      token: tokenA,
      body: { careerId: 'career-fullstack', useAiEnhancement: false },
    });
    assert.equal(roadmapRes.status, 201);
    const initialTotalItems = roadmapRes.data.roadmap.totalItemsCount as number;

    // 1. Scout agent (curated fallback when no live key)
    const scout = await apiJson(ctx.baseUrl, '/api/agents/scout', {
      method: 'POST',
      token: tokenA,
      body: {
        query: 'Best free JavaScript courses',
        focusSkill: 'JavaScript',
        freeFirst: true,
        includePaidCertificates: true,
        includeGithubProjects: true,
      },
    });
    assert.equal(scout.status, 200);
    assert.equal(scout.data.message.mode, 'curated_fallback');
    assert.ok(scout.data.message.structuredPayload.results.length >= 1);
    const scoutSessionId = scout.data.session.id as string;

    // Ownership isolation: Student B cannot read or delete Student A's session
    const bGet = await apiJson(ctx.baseUrl, `/api/agents/sessions/${scoutSessionId}`, { token: tokenB });
    assert.equal(bGet.status, 404);
    const bDel = await apiJson(ctx.baseUrl, `/api/agents/sessions/${scoutSessionId}`, {
      method: 'DELETE',
      token: tokenB,
    });
    assert.equal(bDel.status, 404);

    // 2. Reject unsafe URL scheme when saving discovery
    const unsafe = await apiJson(ctx.baseUrl, '/api/discoveries', {
      method: 'POST',
      token: tokenA,
      body: {
        kind: 'course',
        title: 'Bad Link',
        provider: 'Test',
        url: 'javascript:alert(1)',
        description: 'Should be rejected by URL sanitization.',
      },
    });
    assert.equal(unsafe.status, 400);

    // Save valid discovery & one-click add to active roadmap
    const savedDisc = await apiJson(ctx.baseUrl, '/api/discoveries', {
      method: 'POST',
      token: tokenA,
      body: {
        kind: 'project',
        title: 'Full-Stack Task Tracker Starter',
        provider: 'GitHub',
        url: 'https://github.com/example/task-tracker-starter',
        costTier: 'free',
        popularityNote: 'Beginner-friendly starter repository',
        skillId: 'skill-fs-react',
        skillName: 'React',
        difficulty: 'Beginner',
        description: 'Hands-on React and REST API practice repository for college students.',
        rankingScore: 91,
      },
    });
    assert.equal(savedDisc.status, 201);
    const discId = savedDisc.data.discovery.id as string;

    const toRoadmap = await apiJson(ctx.baseUrl, `/api/discoveries/${discId}/save-to-roadmap`, {
      method: 'POST',
      token: tokenA,
      body: { estimatedHours: 6 },
    });
    assert.equal(toRoadmap.status, 200);
    assert.equal(toRoadmap.data.roadmap.totalItemsCount, initialTotalItems + 1);
    assert.ok(toRoadmap.data.discovery.savedToRoadmapItemId);
    assert.ok(toRoadmap.data.discovery.savedToResourceId);

    // 3. Quiz Tutor
    const tutor = await apiJson(ctx.baseUrl, '/api/agents/tutor', {
      method: 'POST',
      token: tokenA,
      body: { topic: 'JavaScript Closures', difficulty: 'Beginner', mode: 'quiz' },
    });
    assert.equal(tutor.status, 200);
    assert.ok(tutor.data.message.structuredPayload.questions.length >= 2);

    // 4. Interview Coach
    const interview = await apiJson(ctx.baseUrl, '/api/agents/interview', {
      method: 'POST',
      token: tokenA,
      body: { interviewMode: 'technical', message: 'Start a technical mock interview.' },
    });
    assert.equal(interview.status, 200);
    assert.ok(interview.data.message.structuredPayload.question.length > 5);

    // 5. Study Scheduler + block toggle + check-in
    const plan = await apiJson(ctx.baseUrl, '/api/agents/study-plans/generate', {
      method: 'POST',
      token: tokenA,
      body: { weeklyHours: 10, missedDays: ['Sunday'] },
    });
    assert.equal(plan.status, 201);
    assert.ok(plan.data.studyPlan.blocks.length >= 3);
    const planId = plan.data.studyPlan.id as string;
    const toggledBlocks = plan.data.studyPlan.blocks.map((b: { completed: boolean }, i: number) =>
      i === 0 ? { ...b, completed: true } : b
    );
    const patchedPlan = await apiJson(ctx.baseUrl, `/api/agents/study-plans/${planId}`, {
      method: 'PATCH',
      token: tokenA,
      body: { blocks: toggledBlocks, checkInNote: 'Finished first session on time!' },
    });
    assert.equal(patchedPlan.status, 200);
    assert.equal(patchedPlan.data.studyPlan.blocks[0].completed, true);
    assert.equal(patchedPlan.data.studyPlan.accountability.checkInNote, 'Finished first session on time!');

    // 6. Code & Architecture Reviewer
    const review = await apiJson(ctx.baseUrl, '/api/agents/reviewer', {
      method: 'POST',
      token: tokenA,
      body: {
        languageOrStack: 'TypeScript',
        reviewFocus: 'debugging',
        submission: 'async function load() { const data = fetch("/api"); return data.json(); }',
      },
    });
    assert.equal(review.status, 200);
    assert.ok(review.data.message.structuredPayload.fixSteps.length >= 1);

    // 7. Resume & Portfolio Critique
    const resume = await apiJson(ctx.baseUrl, '/api/agents/resume', {
      method: 'POST',
      token: tokenA,
      body: {
        targetRole: 'Full-stack Developer',
        content: 'Built a campus study planner web app using React and SQLite for my first-year engineering course.',
      },
    });
    assert.equal(resume.status, 200);
    assert.ok(resume.data.message.structuredPayload.overallScore >= 0);

    // Delete Student A's scout session succeeds
    const aDel = await apiJson(ctx.baseUrl, `/api/agents/sessions/${scoutSessionId}`, {
      method: 'DELETE',
      token: tokenA,
    });
    assert.equal(aDel.status, 200);
  } finally {
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
    await ctx.close();
  }
});
