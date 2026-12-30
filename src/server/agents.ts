import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import type { NexoraDatabase } from './db.ts';
import type {
  AgentMessage,
  AgentRunMode,
  CareerTrack,
  GroundedSourceCitation,
  InterviewPayload,
  PersonalizedRoadmap,
  ResumeCritiquePayload,
  ReviewerPayload,
  ScoutDiscoveryItem,
  ScoutRankingBreakdown,
  ScoutSearchPayload,
  SkillGapAnalysis,
  StudentProfile,
  StudyBlock,
  TutorPayload,
} from '../types/nexora.ts';
import { listLearningResources } from './repository.ts';

const AGENT_MODEL = 'gemini-helium';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim().length < 10) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function sanitizeHttpUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function getDomainFromUrl(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '');
  } catch {
    return 'web';
  }
}

function normalizeUrlKey(rawUrl: string): string {
  return rawUrl.trim().replace(/\/+$/, '').toLowerCase();
}

function extractCitationsFromInteraction(interaction: unknown): GroundedSourceCitation[] {
  const seen = new Set<string>();
  const citations: GroundedSourceCitation[] = [];

  const steps = (interaction as { steps?: Array<Record<string, unknown>> })?.steps ?? [];
  for (const step of steps) {
    if (step.type === 'model_output') {
      const contentBlocks = (step.content as Array<Record<string, unknown>>) ?? [];
      for (const block of contentBlocks) {
        if (block.type === 'text') {
          const annotations = (block.annotations as Array<Record<string, unknown>>) ?? [];
          for (const ann of annotations) {
            if (ann.type === 'url_citation' && typeof ann.url === 'string') {
              const safeUrl = sanitizeHttpUrl(ann.url);
              if (!safeUrl) continue;
              const key = normalizeUrlKey(safeUrl);
              if (seen.has(key)) continue;
              seen.add(key);
              const domain = getDomainFromUrl(safeUrl);
              citations.push({
                url: safeUrl,
                title: typeof ann.title === 'string' && ann.title.trim() ? ann.title.trim() : domain,
                domain,
                verified: true,
              });
            }
          }
        }
      }
    }
  }
  return citations;
}

function stripJsonCodeFence(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
  }
  return trimmed;
}

export interface StudentAgentContext {
  profile: StudentProfile;
  career: CareerTrack | null;
  gapAnalysis: SkillGapAnalysis | null;
  roadmap: PersonalizedRoadmap | null;
}

function buildContextBrief(ctx: StudentAgentContext): string {
  const topGaps = (ctx.gapAnalysis?.gaps ?? [])
    .filter((g) => g.gap > 0)
    .slice(0, 6)
    .map((g) => `${g.skillName} (Lvl ${g.currentLevel}→${g.requiredLevel}, ${g.priority})`)
    .join(', ');

  const pendingItems = (ctx.roadmap?.stages ?? [])
    .flatMap((s) => s.items)
    .filter((i) => i.status !== 'completed')
    .slice(0, 6)
    .map((i) => `${i.title} (${i.estimatedHours}h)`)
    .join('; ');

  return [
    `Student: ${ctx.profile.fullName || 'Student'} (${ctx.profile.academicYear}${ctx.profile.department ? `, ${ctx.profile.department}` : ''})`,
    `Target career: ${ctx.career?.name ?? 'General Software Engineering'}`,
    `Preferred learning style: ${ctx.profile.learningStyle}`,
    `Weekly study budget: ${ctx.profile.weeklyHours} hrs/week`,
    ctx.gapAnalysis
      ? `Readiness: ${ctx.gapAnalysis.readinessPercent}% (${ctx.gapAnalysis.skillsWithGaps} gaps)`
      : 'Assessment: Not yet completed',
    topGaps ? `Top skill gaps: ${topGaps}` : '',
    pendingItems ? `Next roadmap modules: ${pendingItems}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function computeScoutRanking(
  item: {
    kind: 'course' | 'project';
    costTier: 'free' | 'freemium' | 'paid';
    hasCertificate: boolean;
    isGithubRepo: boolean;
    popularityNote: string;
    skillName: string;
    difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
    origin: 'live_web' | 'curated_catalog';
    sourceVerified: boolean;
  },
  gapSkillSet: Set<string>,
  focusSkill: string,
  prefs: {
    freeFirst: boolean;
    includePaidCertificates: boolean;
    includeGithubProjects: boolean;
    difficulty: 'All' | 'Beginner' | 'Intermediate' | 'Advanced';
  }
): ScoutRankingBreakdown {
  const freeAccessScore =
    item.costTier === 'free' ? 100 : item.costTier === 'freemium' ? 68 : prefs.includePaidCertificates ? 42 : 18;

  const popLower = item.popularityNote.toLowerCase();
  let popularityScore = item.origin === 'live_web' ? 72 : 68;
  if (/(million|1m|500k|star|popular|widely|official|top-rated|high enrollment)/.test(popLower)) {
    popularityScore = 94;
  } else if (/(100k|50k|thousand|recommended|community|standard|bestseller)/.test(popLower)) {
    popularityScore = 84;
  }

  const skillLower = item.skillName.toLowerCase();
  const focusLower = focusSkill.trim().toLowerCase();
  let skillGapMatchScore = 55;
  if (gapSkillSet.has(skillLower)) {
    skillGapMatchScore = 96;
  } else if (focusLower && (skillLower.includes(focusLower) || focusLower.includes(skillLower))) {
    skillGapMatchScore = 88;
  } else if (item.sourceVerified) {
    skillGapMatchScore = 70;
  }

  const isBeginnerFriendly = item.difficulty === 'Beginner';
  const handsOnGithubScore =
    item.kind === 'project' && item.isGithubRepo
      ? isBeginnerFriendly
        ? 100
        : 88
      : item.isGithubRepo
        ? 85
        : item.kind === 'project'
          ? 76
          : 50;

  const credentialBonusScore = item.hasCertificate ? (prefs.includePaidCertificates ? 92 : 60) : 40;

  const weights = prefs.freeFirst
    ? { free: 0.3, pop: 0.2, gap: 0.28, gh: prefs.includeGithubProjects ? 0.14 : 0.06, cred: 0.08 }
    : { free: 0.14, pop: 0.26, gap: 0.3, gh: prefs.includeGithubProjects ? 0.15 : 0.08, cred: 0.15 };

  const diffPenalty = prefs.difficulty !== 'All' && item.difficulty !== prefs.difficulty ? 10 : 0;

  const rawTotal =
    freeAccessScore * weights.free +
    popularityScore * weights.pop +
    skillGapMatchScore * weights.gap +
    handsOnGithubScore * weights.gh +
    credentialBonusScore * weights.cred -
    diffPenalty;

  const totalScore = Math.max(10, Math.min(100, Math.round(rawTotal)));

  const reasons: string[] = [];
  if (item.costTier === 'free') reasons.push('Free access');
  else if (item.hasCertificate) reasons.push('Certificate option');
  if (skillGapMatchScore >= 88) reasons.push('Matches active gap');
  if (item.isGithubRepo) reasons.push('GitHub hands-on');
  if (popularityScore >= 84) reasons.push('Widely adopted');

  return {
    freeAccessScore,
    popularityScore,
    skillGapMatchScore,
    handsOnGithubScore,
    credentialBonusScore,
    totalScore,
    summary: reasons.length > 0 ? reasons.join(' · ') : 'Balanced recommendation',
  };
}

// ==================== 1. COURSE & PROJECT SCOUT AGENT ====================

const ScoutExtractSchema = z.object({
  searchNote: z.string().min(5).max(500),
  items: z
    .array(
      z.object({
        kind: z.enum(['course', 'project']),
        title: z.string().min(2).max(160),
        provider: z.string().min(2).max(100),
        url: z.string().min(8),
        costTier: z.enum(['free', 'freemium', 'paid']),
        hasCertificate: z.boolean(),
        isGithubRepo: z.boolean(),
        popularityNote: z.string().max(180),
        skillName: z.string().min(1).max(80),
        difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']),
        estimatedHours: z.number().int().min(1).max(120),
        description: z.string().min(10).max(400),
        whyRecommended: z.string().min(8).max(260),
      })
    )
    .max(10),
});

function buildCuratedScoutFallback(
  db: NexoraDatabase,
  ctx: StudentAgentContext,
  params: {
    query: string;
    focusSkill: string;
    preferences: ScoutSearchPayload['preferences'];
  },
  fallbackReason: string
): { content: string; payload: ScoutSearchPayload; sources: GroundedSourceCitation[]; mode: AgentRunMode; fallbackReason: string } {
  const resources = listLearningResources(db, {
    careerId: ctx.career?.id,
    search: params.focusSkill || undefined,
  });

  const fallbackResources =
    resources.length > 0
      ? resources
      : listLearningResources(db, { careerId: ctx.career?.id }).slice(0, 8);

  const qLower = `${params.query} ${params.focusSkill}`.toLowerCase();
  const gapSkillSet = new Set(
    (ctx.gapAnalysis?.gaps ?? []).filter((g) => g.gap > 0).map((g) => g.skillName.toLowerCase())
  );

  const results: ScoutDiscoveryItem[] = [];
  const citations: GroundedSourceCitation[] = [];

  for (const r of fallbackResources) {
    const safeUrl = sanitizeHttpUrl(r.url);
    if (!safeUrl) continue;
    if (params.preferences.targetKind === 'project') continue;
    if (params.preferences.difficulty !== 'All' && r.difficulty !== params.preferences.difficulty) {
      // Allow mismatch only if we would otherwise have zero results
    }

    const licenseLower = (r.sourceMetadata?.licenseOrAccess ?? '').toLowerCase();
    const costTier: 'free' | 'freemium' | 'paid' = licenseLower.includes('paid')
      ? 'paid'
      : licenseLower.includes('freemium') || licenseLower.includes('audit')
        ? 'freemium'
        : 'free';

    const matchBoost =
      qLower.trim() &&
      `${r.title} ${r.topic} ${r.skillName} ${r.description}`.toLowerCase().includes(params.focusSkill.toLowerCase())
        ? 1
        : 0;

    const ranking = computeScoutRanking(
      {
        kind: 'course',
        costTier,
        hasCertificate: licenseLower.includes('certificate') || r.provider.toLowerCase().includes('coursera'),
        isGithubRepo: safeUrl.includes('github.com'),
        popularityNote: matchBoost ? 'Verified curated catalog match' : 'Curated baseline recommendation',
        skillName: r.skillName,
        difficulty: r.difficulty,
        origin: 'curated_catalog',
        sourceVerified: true,
      },
      gapSkillSet,
      params.focusSkill || params.query,
      params.preferences
    );

    results.push({
      id: `cur-${r.id}`,
      kind: 'course',
      title: r.title,
      provider: r.provider,
      url: safeUrl,
      costTier,
      hasCertificate: licenseLower.includes('certificate'),
      isGithubRepo: safeUrl.includes('github.com'),
      popularityNote: 'Verified curated catalog (live web search offline)',
      skillId: r.skillId,
      skillName: r.skillName,
      difficulty: r.difficulty,
      estimatedHours: r.resourceType === 'Course' ? 16 : r.resourceType === 'Tutorial' ? 6 : 4,
      description: r.description,
      whyRecommended: gapSkillSet.has(r.skillName.toLowerCase())
        ? `Targets your active skill gap in ${r.skillName}.`
        : `Curated ${r.resourceType.toLowerCase()} for ${ctx.career?.name ?? 'engineering foundations'}.`,
      sourceVerified: true,
      origin: 'curated_catalog',
      ranking,
    });

    citations.push({
      url: safeUrl,
      title: r.title,
      domain: getDomainFromUrl(safeUrl),
      verified: true,
    });
  }

  results.sort((a, b) => b.ranking.totalScore - a.ranking.totalScore);
  const topResults = results.slice(0, 6);

  return {
    content: `Live web search is unavailable right now (${fallbackReason}). Showing ${topResults.length} verified recommendation${topResults.length === 1 ? '' : 's'} from our curated SKILL BRIDGE catalog ranked by your preferences. No live enrollment numbers were fabricated.`,
    payload: {
      query: params.query,
      focusSkill: params.focusSkill,
      preferences: params.preferences,
      results: topResults,
      citations: citations.slice(0, 6),
      searchNote: 'Curated catalog fallback active. Connect a server-side Gemini key to enable live web search grounding.',
    },
    sources: citations.slice(0, 6),
    mode: 'curated_fallback',
    fallbackReason,
  };
}

export async function runScoutAgent(
  db: NexoraDatabase,
  ctx: StudentAgentContext,
  params: {
    query: string;
    focusSkill: string;
    preferences: ScoutSearchPayload['preferences'];
  }
): Promise<{
  content: string;
  payload: ScoutSearchPayload;
  sources: GroundedSourceCitation[];
  mode: AgentRunMode;
  fallbackReason: string | null;
}> {
  const ai = getAiClient();
  if (!ai) {
    return buildCuratedScoutFallback(
      db,
      ctx,
      params,
      'Server-side AI key is not configured.'
    );
  }

  const gapSkillSet = new Set(
    (ctx.gapAnalysis?.gaps ?? []).filter((g) => g.gap > 0).map((g) => g.skillName.toLowerCase())
  );

  const skillByName = new Map<string, string>();
  for (const s of ctx.career?.skills ?? []) {
    skillByName.set(s.name.toLowerCase(), s.skillId);
  }

  const focusLabel = params.focusSkill.trim() || ctx.gapAnalysis?.gaps.find((g) => g.gap > 0)?.skillName || ctx.career?.name || 'Software Engineering';

  const criteriaLines = [
    params.preferences.freeFirst ? 'Prioritize free and open-access courses/documentation first.' : 'Rank purely by quality, relevance, and popularity.',
    params.preferences.includePaidCertificates
      ? 'Also include 1-2 widely enrolled paid/certificate courses (e.g., Coursera, Udemy, edX) if genuinely popular.'
      : 'Focus strictly on free/open-access resources and GitHub repositories.',
    params.preferences.includeGithubProjects
      ? 'Include beginner-friendly hands-on GitHub project repositories or guided open-source projects.'
      : 'Focus primarily on structured courses and tutorials.',
    params.preferences.difficulty !== 'All' ? `Preferred difficulty: ${params.preferences.difficulty}.` : 'Include suitable levels for a college student.',
    params.preferences.targetKind === 'course'
      ? 'Return courses/tutorials/documentation only.'
      : params.preferences.targetKind === 'project'
        ? 'Return hands-on projects and GitHub repositories only.'
        : 'Include a balanced mix of top online courses and hands-on GitHub projects.',
  ].join('\n');

  try {
    // Pass 1: Live Google Search Grounding (no forced JSON mime type so grounding citations return cleanly)
    const searchPrompt = `
You are SKILL BRIDGE's Course & Project Scout Agent.
Search the live web for the best, most popular, widely used online courses and hands-on GitHub projects for a college student.

Student Context:
${buildContextBrief(ctx)}

Search Query: ${params.query}
Primary Focus Skill: ${focusLabel}

Ranking Criteria:
${criteriaLines}

Instructions:
- Find 5 to 8 real, well-known, currently accessible online courses, official docs, or GitHub repositories.
- Mention exact provider (e.g., freeCodeCamp, CS50, The Odin Project, MDN, roadmap.sh, Coursera, Udemy, GitHub repo author).
- State clearly whether each is free, freemium (audit free / paid cert), or paid, and note popularity/enrollment only when supported by search results (never fabricate exact numbers).
- Include the full verified web URLs from your search results.
`;

    const searchInteraction = await ai.interactions.create({
      model: AGENT_MODEL,
      input: searchPrompt,
      tools: [{ type: 'google_search' }],
      store: false,
    });

    const groundedText = searchInteraction.output_text?.trim() ?? '';
    const citations = extractCitationsFromInteraction(searchInteraction);

    if (!groundedText || citations.length === 0) {
      return buildCuratedScoutFallback(
        db,
        ctx,
        params,
        'Live web search returned no verifiable citation links for this query.'
      );
    }

    const citationListText = citations
      .map((c, idx) => `${idx + 1}. TITLE: ${c.title} | URL: ${c.url}`)
      .join('\n');

    // Pass 2: Extract strict Zod-validated JSON using ONLY verified citation URLs from Pass 1
    const extractInteraction = await ai.interactions.create({
      model: AGENT_MODEL,
      input: `
Extract a structured list of courses and projects from the grounded search report below.

STRICT ANTI-HALLUCINATION RULES:
- For every item's "url", copy an EXACT URL from VERIFIED CITATIONS below. Do NOT invent, shorten, or modify URLs.
- Do NOT fabricate enrollment numbers. If enrollment count isn't explicitly supported in the report, write a qualitative note like "Widely recommended official resource" or "Active open-source repo".
- Return up to 8 highest-value distinct items.

SEARCH REPORT:
${groundedText}

VERIFIED CITATIONS:
${citationListText}
`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            searchNote: { type: 'string' },
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  kind: { type: 'string', enum: ['course', 'project'] },
                  title: { type: 'string' },
                  provider: { type: 'string' },
                  url: { type: 'string' },
                  costTier: { type: 'string', enum: ['free', 'freemium', 'paid'] },
                  hasCertificate: { type: 'boolean' },
                  isGithubRepo: { type: 'boolean' },
                  popularityNote: { type: 'string' },
                  skillName: { type: 'string' },
                  difficulty: { type: 'string', enum: ['Beginner', 'Intermediate', 'Advanced'] },
                  estimatedHours: { type: 'integer' },
                  description: { type: 'string' },
                  whyRecommended: { type: 'string' },
                },
                required: [
                  'kind',
                  'title',
                  'provider',
                  'url',
                  'costTier',
                  'hasCertificate',
                  'isGithubRepo',
                  'popularityNote',
                  'skillName',
                  'difficulty',
                  'estimatedHours',
                  'description',
                  'whyRecommended',
                ],
              },
            },
          },
          required: ['searchNote', 'items'],
        },
      },
      store: false,
    });

    const parsed = ScoutExtractSchema.safeParse(JSON.parse(stripJsonCodeFence(extractInteraction.output_text ?? '{}')));
    if (!parsed.success) {
      return buildCuratedScoutFallback(
        db,
        ctx,
        params,
        'Search results could not be parsed into verified cards.'
      );
    }

    const citationByKey = new Map(citations.map((c) => [normalizeUrlKey(c.url), c]));
    const seenResultUrls = new Set<string>();
    const rankedResults: ScoutDiscoveryItem[] = [];

    for (const rawItem of parsed.data.items) {
      const safeUrl = sanitizeHttpUrl(rawItem.url);
      if (!safeUrl) continue;
      const key = normalizeUrlKey(safeUrl);
      const matchedCitation = citationByKey.get(key);
      // Enforce strict grounding: only accept URLs present in Pass 1 citations
      if (!matchedCitation || seenResultUrls.has(key)) continue;
      seenResultUrls.add(key);

      if (params.preferences.targetKind !== 'all' && rawItem.kind !== params.preferences.targetKind) {
        continue;
      }
      if (!params.preferences.includePaidCertificates && rawItem.costTier === 'paid') {
        continue;
      }

      const isGithub = rawItem.isGithubRepo || safeUrl.toLowerCase().includes('github.com');
      const resolvedSkillId = skillByName.get(rawItem.skillName.toLowerCase()) ?? null;

      const ranking = computeScoutRanking(
        {
          kind: rawItem.kind,
          costTier: rawItem.costTier,
          hasCertificate: rawItem.hasCertificate,
          isGithubRepo: isGithub,
          popularityNote: rawItem.popularityNote,
          skillName: rawItem.skillName,
          difficulty: rawItem.difficulty,
          origin: 'live_web',
          sourceVerified: true,
        },
        gapSkillSet,
        focusLabel,
        params.preferences
      );

      rankedResults.push({
        id: `live-${crypto.randomUUID().slice(0, 8)}`,
        kind: rawItem.kind,
        title: rawItem.title,
        provider: rawItem.provider,
        url: matchedCitation.url,
        costTier: rawItem.costTier,
        hasCertificate: rawItem.hasCertificate,
        isGithubRepo: isGithub,
        popularityNote: rawItem.popularityNote || 'Verified web result',
        skillId: resolvedSkillId,
        skillName: rawItem.skillName,
        difficulty: rawItem.difficulty,
        estimatedHours: rawItem.estimatedHours,
        description: rawItem.description,
        whyRecommended: rawItem.whyRecommended,
        sourceVerified: true,
        origin: 'live_web',
        ranking,
      });
    }

    rankedResults.sort((a, b) => b.ranking.totalScore - a.ranking.totalScore);

    if (rankedResults.length === 0) {
      // Fall back to curated catalog if strict citation filter dropped everything
      return buildCuratedScoutFallback(
        db,
        ctx,
        params,
        'Grounded search links did not match your strict filter criteria.'
      );
    }

    return {
      content: `Found ${rankedResults.length} verified live web recommendation${rankedResults.length === 1 ? '' : 's'} for "${focusLabel}", ranked by free access, popularity, skill-gap match, hands-on GitHub value, and credential options.`,
      payload: {
        query: params.query,
        focusSkill: focusLabel,
        preferences: params.preferences,
        results: rankedResults,
        citations,
        searchNote: parsed.data.searchNote,
      },
      sources: citations,
      mode: 'live_search_grounded',
      fallbackReason: null,
    };
  } catch (err) {
    const msg = (err as Error).message || 'Upstream search request failed.';
    console.warn('[Agents/Scout] Live search failed:', msg);
    return buildCuratedScoutFallback(db, ctx, params, `Live search temporarily unavailable (${msg.slice(0, 140)}).`);
  }
}

// ==================== 2. INTERACTIVE CODING & QUIZ TUTOR ====================

const TutorSchema = z.object({
  topic: z.string().min(1),
  difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']),
  mode: z.enum(['quiz', 'challenge', 'explain']),
  lessonSummary: z.string().min(10),
  questions: z.array(
    z.object({
      id: z.string().min(1),
      question: z.string().min(5),
      options: z.array(z.string().min(1)).length(4),
      correctIndex: z.number().int().min(0).max(3),
      hint: z.string().min(4),
      explanation: z.string().min(6),
      concept: z.string().min(2),
    })
  ),
  codingChallenge: z
    .object({
      title: z.string().min(3),
      prompt: z.string().min(10),
      starterHint: z.string().min(5),
      acceptanceCriteria: z.array(z.string().min(3)).min(1).max(5),
    })
    .optional(),
});

export async function runTutorAgent(
  ctx: StudentAgentContext,
  params: {
    topic: string;
    difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
    mode: 'quiz' | 'challenge' | 'explain';
  }
): Promise<{ content: string; payload: TutorPayload; mode: AgentRunMode; fallbackReason: string | null }> {
  const ai = getAiClient();

  const buildFallback = (reason: string): { content: string; payload: TutorPayload; mode: AgentRunMode; fallbackReason: string } => {
    const topic = params.topic || ctx.gapAnalysis?.gaps.find((g) => g.gap > 0)?.skillName || 'Core Programming Fundamentals';
    return {
      content: `Generated a structured ${params.difficulty.toLowerCase()} practice check for ${topic} (offline fallback mode).`,
      payload: {
        topic,
        difficulty: params.difficulty,
        mode: params.mode,
        lessonSummary: `To build lasting intuition in ${topic}, focus on breaking problems into inputs, state transitions, and expected outputs before writing code.`,
        questions: [
          {
            id: 'fb-q1',
            question: `When practicing ${topic} for the first time, which habit most effectively closes a skill gap?`,
            options: [
              'Reading passively without running or testing any code',
              'Building one small working example and debugging edge cases',
              'Skipping prerequisites to jump straight to large frameworks',
              'Copying solutions verbatim without tracing execution',
            ],
            correctIndex: 1,
            hint: 'Active recall and hands-on verification accelerate engineering retention.',
            explanation: 'Implementing a small runnable example forces you to confront real syntax, logic, and edge cases immediately.',
            concept: 'Deliberate Practice',
          },
          {
            id: 'fb-q2',
            question: `Before optimizing code or hardware in ${topic}, what should you verify first?`,
            options: [
              'Correctness against clear test inputs and expected outputs',
              'Color scheme of your IDE',
              'Premature micro-benchmarks on empty inputs',
              'Deployment scaling for millions of users',
            ],
            correctIndex: 0,
            hint: 'Think: make it work, make it clear, then make it fast.',
            explanation: 'Verifying correctness with repeatable test cases prevents introducing subtle bugs during refactors.',
            concept: 'Correctness First',
          },
        ],
        codingChallenge: {
          title: `${topic} Mini-Lab`,
          prompt: `Create a concise working demonstration of ${topic} relevant to ${ctx.career?.name ?? 'software engineering'} with at least 3 test cases including one edge case.`,
          starterHint: 'Start by writing down the function or circuit contract (inputs, outputs, failure behavior).',
          acceptanceCriteria: [
            'Handles standard input cleanly',
            'Handles at least one invalid or boundary input',
            'Includes brief README instructions on how to run or verify',
          ],
        },
      },
      mode: 'rule_based_fallback',
      fallbackReason: reason,
    };
  };

  if (!ai) return buildFallback('AI provider key is not configured; showing structured practice template.');

  try {
    const prompt = `
You are an interactive coding and engineering quiz tutor for SKILL BRIDGE.
${buildContextBrief(ctx)}

Task: Generate a ${params.mode} session on "${params.topic}" at ${params.difficulty} difficulty.
Requirements:
- lessonSummary: crisp 2-3 sentence concept primer tailored to the student's career track.
- questions: 4 high-quality multiple-choice questions (4 options each, 0-based correctIndex, helpful hint, clear explanation, short concept label).
- Include codingChallenge with a practical mini-task and 3-4 acceptance criteria (even for embedded/hardware topics, describe a lab/firmware check).
`;

    const interaction = await ai.interactions.create({
      model: AGENT_MODEL,
      input: prompt,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            topic: { type: 'string' },
            difficulty: { type: 'string', enum: ['Beginner', 'Intermediate', 'Advanced'] },
            mode: { type: 'string', enum: ['quiz', 'challenge', 'explain'] },
            lessonSummary: { type: 'string' },
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  question: { type: 'string' },
                  options: { type: 'array', items: { type: 'string' } },
                  correctIndex: { type: 'integer' },
                  hint: { type: 'string' },
                  explanation: { type: 'string' },
                  concept: { type: 'string' },
                },
                required: ['id', 'question', 'options', 'correctIndex', 'hint', 'explanation', 'concept'],
              },
            },
            codingChallenge: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                prompt: { type: 'string' },
                starterHint: { type: 'string' },
                acceptanceCriteria: { type: 'array', items: { type: 'string' } },
              },
              required: ['title', 'prompt', 'starterHint', 'acceptanceCriteria'],
            },
          },
          required: ['topic', 'difficulty', 'mode', 'lessonSummary', 'questions'],
        },
      },
      store: false,
    });

    const parsed = TutorSchema.safeParse(JSON.parse(stripJsonCodeFence(interaction.output_text ?? '{}')));
    if (!parsed.success) {
      return buildFallback('AI output failed schema validation; showing structured practice template.');
    }

    return {
      content: `Ready to practice **${parsed.data.topic}** (${parsed.data.difficulty}): ${parsed.data.questions.length} graded questions plus a hands-on mini-challenge.`,
      payload: parsed.data,
      mode: 'ai_enhanced',
      fallbackReason: null,
    };
  } catch (err) {
    console.warn('[Agents/Tutor] Failed:', (err as Error).message);
    return buildFallback('AI tutor temporarily unavailable; showing structured practice template.');
  }
}

// ==================== 3. CAREER & INTERVIEW PREP COACH ====================

const InterviewSchema = z.object({
  interviewMode: z.enum(['technical', 'project', 'behavioral']),
  targetRole: z.string().min(2),
  question: z.string().min(8),
  evaluation: z
    .object({
      clarityScore: z.number().int().min(1).max(10),
      technicalDepthScore: z.number().int().min(1).max(10),
      correctnessScore: z.number().int().min(1).max(10),
      strengths: z.array(z.string().min(3)),
      missingConcepts: z.array(z.string().min(3)),
      improvedAnswerOutline: z.string().min(10),
    })
    .optional(),
  followUpDrill: z.string().min(6),
});

export async function runInterviewAgent(
  ctx: StudentAgentContext,
  params: {
    interviewMode: 'technical' | 'project' | 'behavioral';
    userMessage: string;
    history: AgentMessage[];
  }
): Promise<{ content: string; payload: InterviewPayload; mode: AgentRunMode; fallbackReason: string | null }> {
  const ai = getAiClient();
  const targetRole = ctx.career?.name ?? 'Software Engineer';

  const buildFallback = (reason: string): { content: string; payload: InterviewPayload; mode: AgentRunMode; fallbackReason: string } => {
    const sampleQuestion =
      params.interviewMode === 'behavioral'
        ? 'Tell me about a technical assignment or bug that frustrated you and how you worked through it step by step.'
        : params.interviewMode === 'project'
          ? `Walk me through the architecture of a project you would build for ${targetRole} and explain one trade-off you made.`
          : `Explain one core foundational concept in ${ctx.gapAnalysis?.gaps.find((g) => g.gap > 0)?.skillName ?? targetRole} as if teaching a classmate.`;

    return {
      content: `Mock ${params.interviewMode} interview prompt for ${targetRole} (rule-based fallback mode).`,
      payload: {
        interviewMode: params.interviewMode,
        targetRole,
        question: sampleQuestion,
        followUpDrill: 'Structure your response using Context → Approach → Concrete Result / Trade-off.',
      },
      mode: 'rule_based_fallback',
      fallbackReason: reason,
    };
  };

  if (!ai) return buildFallback('AI provider key is not configured; displaying structured mock interview prompt.');

  try {
    const recentHistory = params.history
      .slice(-6)
      .map((m) => `${m.role.toUpperCase()}: ${m.content.slice(0, 600)}`)
      .join('\n');

    const hasPreviousQuestion = params.history.some((m) => m.role === 'assistant');

    const prompt = `
You are a supportive yet rigorous Career & Interview Prep Coach for SKILL BRIDGE.
${buildContextBrief(ctx)}

Interview Mode: ${params.interviewMode}
Target Role: ${targetRole}
Conversation so far:
${recentHistory || '(Start of interview session)'}

Student's latest message:
${params.userMessage}

Instructions:
- If the student is answering a prior interview question (${hasPreviousQuestion ? 'LIKELY YES' : 'START'}), provide an honest "evaluation" rubric (clarityScore, technicalDepthScore, correctnessScore from 1 to 10, strengths, missingConcepts, improvedAnswerOutline).
- Always pose the NEXT thoughtful interview "question" scaled to a ${ctx.profile.academicYear} student preparing for ${targetRole}.
- Provide one crisp "followUpDrill" they can practice right after.
`;

    const interaction = await ai.interactions.create({
      model: AGENT_MODEL,
      input: prompt,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            interviewMode: { type: 'string', enum: ['technical', 'project', 'behavioral'] },
            targetRole: { type: 'string' },
            question: { type: 'string' },
            evaluation: {
              type: 'object',
              properties: {
                clarityScore: { type: 'integer' },
                technicalDepthScore: { type: 'integer' },
                correctnessScore: { type: 'integer' },
                strengths: { type: 'array', items: { type: 'string' } },
                missingConcepts: { type: 'array', items: { type: 'string' } },
                improvedAnswerOutline: { type: 'string' },
              },
              required: [
                'clarityScore',
                'technicalDepthScore',
                'correctnessScore',
                'strengths',
                'missingConcepts',
                'improvedAnswerOutline',
              ],
            },
            followUpDrill: { type: 'string' },
          },
          required: ['interviewMode', 'targetRole', 'question', 'followUpDrill'],
        },
      },
      store: false,
    });

    const parsed = InterviewSchema.safeParse(JSON.parse(stripJsonCodeFence(interaction.output_text ?? '{}')));
    if (!parsed.success) return buildFallback('AI interview output failed validation.');

    return {
      content: parsed.data.question,
      payload: parsed.data,
      mode: 'ai_enhanced',
      fallbackReason: null,
    };
  } catch (err) {
    console.warn('[Agents/Interview] Failed:', (err as Error).message);
    return buildFallback('AI interview coach temporarily unavailable.');
  }
}

// ==================== 4. WEEKLY STUDY SCHEDULER & ACCOUNTABILITY ====================

const SchedulerSchema = z.object({
  streakTarget: z.string().min(4),
  blockerAdvice: z.string().min(6),
  blocks: z
    .array(
      z.object({
        day: z.string().min(3),
        focusTitle: z.string().min(3),
        skillName: z.string().min(1),
        roadmapItemId: z.string().nullable(),
        durationHours: z.number().min(0.5).max(8),
        activityType: z.enum(['Learn', 'Practice', 'Build', 'Review']),
        goal: z.string().min(5),
      })
    )
    .min(2)
    .max(12),
});

export async function runSchedulerAgent(
  ctx: StudentAgentContext,
  params: {
    weeklyHours: number;
    weekLabel: string;
    checkInNote?: string;
    missedDays?: string[];
  }
): Promise<{
  blocks: StudyBlock[];
  accountability: {
    checkInNote: string;
    streakTarget: string;
    blockerAdvice: string;
    lastCheckInAt: string | null;
  };
  mode: 'ai_enhanced' | 'rule_based' | 'rule_based_fallback';
  fallbackReason: string | null;
}> {
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const pendingItems = (ctx.roadmap?.stages ?? [])
    .flatMap((s) => s.items)
    .filter((i) => i.status !== 'completed');

  const topGapSkills = (ctx.gapAnalysis?.gaps ?? []).filter((g) => g.gap > 0);
  const usableHours = Math.max(2, Math.min(40, params.weeklyHours));
  const missedSet = new Set((params.missedDays ?? []).map((d) => d.toLowerCase()));
  const activeDays = days.filter((d) => !missedSet.has(d.toLowerCase()));
  const scheduleDays = activeDays.length > 0 ? activeDays : days.slice(0, 5);

  const buildDeterministicBlocks = (): StudyBlock[] => {
    const numBlocks = Math.min(scheduleDays.length, Math.max(3, Math.ceil(usableHours / 2)));
    const perBlock = Math.max(0.5, Math.round((usableHours / numBlocks) * 2) / 2);
    const types: StudyBlock['activityType'][] = ['Learn', 'Practice', 'Build', 'Review'];

    return Array.from({ length: numBlocks }, (_, idx) => {
      const rmItem = pendingItems[idx % Math.max(1, pendingItems.length)];
      const gapSkill = topGapSkills[idx % Math.max(1, topGapSkills.length)];
      const skillName = rmItem?.skillName ?? gapSkill?.skillName ?? ctx.career?.name ?? 'Core Foundations';
      const title = rmItem?.title ?? `Focused ${skillName} Session`;
      return {
        id: `blk-${crypto.randomUUID().slice(0, 8)}`,
        day: scheduleDays[idx % scheduleDays.length],
        focusTitle: title,
        skillName,
        roadmapItemId: rmItem?.id ?? null,
        durationHours: perBlock,
        activityType: types[idx % types.length],
        goal: rmItem?.practicalAssignment
          ? rmItem.practicalAssignment.slice(0, 120)
          : `Complete one deliberate practice milestone in ${skillName}.`,
        completed: false,
      };
    });
  };

  const ai = getAiClient();
  const baseAccountability = {
    checkInNote: params.checkInNote?.trim() ?? '',
    streakTarget: `Complete ${Math.max(3, Math.min(5, scheduleDays.length))} focused sessions (${usableHours} hrs total) this week.`,
    blockerAdvice:
      params.checkInNote?.trim()
        ? 'Shrink your next block to a 45-minute starter sprint so momentum stays unbroken.'
        : 'Keep sessions scheduled on fixed calendar slots and close every session with a quick 2-line note.',
    lastCheckInAt: params.checkInNote?.trim() ? new Date().toISOString() : null,
  };

  if (!ai) {
    return {
      blocks: buildDeterministicBlocks(),
      accountability: baseAccountability,
      mode: 'rule_based_fallback',
      fallbackReason: 'AI provider key not configured; built schedule deterministically from your roadmap and weekly hours.',
    };
  }

  try {
    const itemMenu = pendingItems
      .slice(0, 8)
      .map((i) => `ID=${i.id} | ${i.title} | Skill=${i.skillName} | Est=${i.estimatedHours}h`)
      .join('\n');

    const prompt = `
You are SKILL BRIDGE's Weekly Study Scheduler & Accountability Agent.
${buildContextBrief(ctx)}

Week: ${params.weekLabel}
Target Total Weekly Hours: ${usableHours} hours (ensure durations sum close to ${usableHours} hrs).
Available Days: ${scheduleDays.join(', ')}
Student Check-in / Reflection: ${params.checkInNote || 'None yet — fresh weekly plan.'}

Pending Roadmap Modules (link roadmapItemId when applicable):
${itemMenu || 'No pending roadmap items yet; schedule based on target career foundations.'}

Create 4 to 7 realistic study blocks balanced across Learn, Practice, Build, and Review. Keep goals concrete and student-friendly.
`;

    const interaction = await ai.interactions.create({
      model: AGENT_MODEL,
      input: prompt,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            streakTarget: { type: 'string' },
            blockerAdvice: { type: 'string' },
            blocks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  day: { type: 'string' },
                  focusTitle: { type: 'string' },
                  skillName: { type: 'string' },
                  roadmapItemId: { type: ['string', 'null'] },
                  durationHours: { type: 'number' },
                  activityType: { type: 'string', enum: ['Learn', 'Practice', 'Build', 'Review'] },
                  goal: { type: 'string' },
                },
                required: ['day', 'focusTitle', 'skillName', 'roadmapItemId', 'durationHours', 'activityType', 'goal'],
              },
            },
          },
          required: ['streakTarget', 'blockerAdvice', 'blocks'],
        },
      },
      store: false,
    });

    const parsed = SchedulerSchema.safeParse(JSON.parse(stripJsonCodeFence(interaction.output_text ?? '{}')));
    if (!parsed.success) {
      return {
        blocks: buildDeterministicBlocks(),
        accountability: baseAccountability,
        mode: 'rule_based_fallback',
        fallbackReason: 'AI schedule output failed schema validation; using deterministic plan.',
      };
    }

    const validItemIds = new Set(pendingItems.map((i) => i.id));
    const blocks: StudyBlock[] = parsed.data.blocks.map((b) => ({
      id: `blk-${crypto.randomUUID().slice(0, 8)}`,
      day: b.day,
      focusTitle: b.focusTitle,
      skillName: b.skillName,
      roadmapItemId: b.roadmapItemId && validItemIds.has(b.roadmapItemId) ? b.roadmapItemId : null,
      durationHours: Math.round(b.durationHours * 2) / 2,
      activityType: b.activityType,
      goal: b.goal,
      completed: false,
    }));

    return {
      blocks,
      accountability: {
        checkInNote: params.checkInNote?.trim() ?? '',
        streakTarget: parsed.data.streakTarget,
        blockerAdvice: parsed.data.blockerAdvice,
        lastCheckInAt: params.checkInNote?.trim() ? new Date().toISOString() : null,
      },
      mode: 'ai_enhanced',
      fallbackReason: null,
    };
  } catch (err) {
    console.warn('[Agents/Scheduler] Failed:', (err as Error).message);
    return {
      blocks: buildDeterministicBlocks(),
      accountability: baseAccountability,
      mode: 'rule_based_fallback',
      fallbackReason: 'AI scheduler temporarily unavailable; using deterministic plan.',
    };
  }
}

// ==================== 5. PROJECT ARCHITECTURE & DEBUGGING REVIEWER ====================

const ReviewerSchema = z.object({
  languageOrStack: z.string().min(1),
  reviewFocus: z.enum(['debugging', 'architecture', 'performance', 'general']),
  diagnosisSummary: z.string().min(10),
  severity: z.enum(['Low', 'Medium', 'High']),
  rootCauses: z.array(z.string().min(3)),
  fixSteps: z.array(z.string().min(4)),
  architectureImprovements: z.array(z.string().min(4)),
  edgeCases: z.array(z.string().min(3)),
  suggestedRefactor: z.string().min(6),
});

export async function runReviewerAgent(
  ctx: StudentAgentContext,
  params: {
    languageOrStack: string;
    reviewFocus: 'debugging' | 'architecture' | 'performance' | 'general';
    submission: string;
  }
): Promise<{ content: string; payload: ReviewerPayload; mode: AgentRunMode; fallbackReason: string | null }> {
  const ai = getAiClient();

  const buildFallback = (reason: string): { content: string; payload: ReviewerPayload; mode: AgentRunMode; fallbackReason: string } => ({
    content: `Structured checklist review for your ${params.languageOrStack} submission (offline fallback mode).`,
    payload: {
      languageOrStack: params.languageOrStack,
      reviewFocus: params.reviewFocus,
      diagnosisSummary:
        'Live AI code analysis is offline. Use the systematic debugging and architecture checklist below to isolate root causes safely.',
      severity: 'Medium',
      rootCauses: [
        'Unvalidated input assumptions, null/undefined values, or asynchronous timing races.',
        'Tightly coupled modules mixing I/O, state updates, and core business logic.',
      ],
      fixSteps: [
        'Reproduce the issue with the smallest minimal input and inspect exact error lines.',
        'Log or assert input types and boundary conditions right before the failing step.',
        'Separate pure logic from side effects (network, DOM, database, or hardware pins).',
      ],
      architectureImprovements: [
        'Organize components into explicit data, logic, and presentation layers.',
        'Add clear error handling with actionable messages rather than silent catches.',
      ],
      edgeCases: [
        'Empty input or missing fields',
        'Network timeout / unavailable dependency',
        'Repeated or out-of-order user actions',
      ],
      suggestedRefactor:
        'Extract the core failing function into a small pure helper with deterministic inputs/outputs and write one unit test covering the failing case.',
    },
    mode: 'rule_based_fallback',
    fallbackReason: reason,
  });

  if (!ai) return buildFallback('AI provider key is not configured; displaying engineering review checklist.');

  try {
    const prompt = `
You are a senior Project Architecture & Debugging Reviewer mentoring a college student on SKILL BRIDGE.
${buildContextBrief(ctx)}

Stack / Language: ${params.languageOrStack}
Review Focus: ${params.reviewFocus}

Student Submission (code, architecture plan, or error log):
"""
${params.submission.slice(0, 6000)}
"""

Deliver a sharp, practical, kind engineering review with rootCauses, concrete step-by-step fixSteps, architectureImprovements, edgeCases to watch out for, and a concise suggestedRefactor snippet or blueprint.
`;

    const interaction = await ai.interactions.create({
      model: AGENT_MODEL,
      input: prompt,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            languageOrStack: { type: 'string' },
            reviewFocus: { type: 'string', enum: ['debugging', 'architecture', 'performance', 'general'] },
            diagnosisSummary: { type: 'string' },
            severity: { type: 'string', enum: ['Low', 'Medium', 'High'] },
            rootCauses: { type: 'array', items: { type: 'string' } },
            fixSteps: { type: 'array', items: { type: 'string' } },
            architectureImprovements: { type: 'array', items: { type: 'string' } },
            edgeCases: { type: 'array', items: { type: 'string' } },
            suggestedRefactor: { type: 'string' },
          },
          required: [
            'languageOrStack',
            'reviewFocus',
            'diagnosisSummary',
            'severity',
            'rootCauses',
            'fixSteps',
            'architectureImprovements',
            'edgeCases',
            'suggestedRefactor',
          ],
        },
      },
      store: false,
    });

    const parsed = ReviewerSchema.safeParse(JSON.parse(stripJsonCodeFence(interaction.output_text ?? '{}')));
    if (!parsed.success) return buildFallback('AI review output failed schema validation.');

    return {
      content: parsed.data.diagnosisSummary,
      payload: parsed.data,
      mode: 'ai_enhanced',
      fallbackReason: null,
    };
  } catch (err) {
    console.warn('[Agents/Reviewer] Failed:', (err as Error).message);
    return buildFallback('AI reviewer temporarily unavailable.');
  }
}

// ==================== 6. RESUME & PORTFOLIO CRITIQUE AGENT ====================

const ResumeSchema = z.object({
  targetRole: z.string().min(2),
  overallScore: z.number().int().min(0).max(100),
  dimensions: z.object({
    roleAlignment: z.number().int().min(0).max(100),
    quantifiedImpact: z.number().int().min(0).max(100),
    projectDepth: z.number().int().min(0).max(100),
    keywordCoverage: z.number().int().min(0).max(100),
  }),
  strengths: z.array(z.string().min(3)),
  gapHighlights: z.array(z.string().min(3)),
  bulletRewrites: z.array(
    z.object({
      original: z.string().min(3),
      improved: z.string().min(5),
      rationale: z.string().min(5),
    })
  ),
  recommendedAdditions: z.array(z.string().min(4)),
});

export async function runResumeAgent(
  ctx: StudentAgentContext,
  params: {
    targetRole: string;
    content: string;
  }
): Promise<{ content: string; payload: ResumeCritiquePayload; mode: AgentRunMode; fallbackReason: string | null }> {
  const ai = getAiClient();
  const role = params.targetRole.trim() || ctx.career?.name || 'Software Engineer';

  const buildFallback = (reason: string): { content: string; payload: ResumeCritiquePayload; mode: AgentRunMode; fallbackReason: string } => {
    const gapNames = (ctx.gapAnalysis?.gaps ?? [])
      .filter((g) => g.gap > 0)
      .slice(0, 3)
      .map((g) => g.skillName);
    return {
      content: `Structured resume critique checklist for ${role} (offline fallback mode).`,
      payload: {
        targetRole: role,
        overallScore: 62,
        dimensions: {
          roleAlignment: 65,
          quantifiedImpact: 50,
          projectDepth: 68,
          keywordCoverage: 64,
        },
        strengths: ['Clear effort to document technical work for internship/entry-level applications.'],
        gapHighlights: gapNames.length > 0
          ? gapNames.map((n) => `Add project proof demonstrating ${n} proficiency.`)
          : ['Quantify outcomes (latency, accuracy, users, or test coverage) on every bullet.'],
        bulletRewrites: [
          {
            original: 'Built a web app / project for class assignment.',
            improved: `Engineered a ${role}-aligned prototype with automated validation and documented architecture; reduced manual testing effort across team demos.`,
            rationale: 'Replaces passive task wording with strong engineering verbs, technical specificity, and outcome.',
          },
        ],
        recommendedAdditions: [
          'Include live demo or GitHub repo link with a concise README and architecture diagram.',
          'List verified technical skills grouped cleanly by Languages, Frameworks/Tools, and Fundamentals.',
        ],
      },
      mode: 'rule_based_fallback',
      fallbackReason: reason,
    };
  };

  if (!ai) return buildFallback('AI provider key is not configured; showing structured resume checklist.');

  try {
    const prompt = `
You are a technical hiring mentor and Resume & Portfolio Critique Agent for SKILL BRIDGE.
${buildContextBrief(ctx)}

Target Role: ${role}
Student's Resume Bullets / Portfolio Summary:
"""
${params.content.slice(0, 6000)}
"""

Instructions:
- Score honestly (0-100) for a college student applying to internships/early-career ${role} roles (no inflation, no harshness).
- Provide concrete strengths, gapHighlights (cross-reference active skill gaps!), 2-4 specific line-by-line bulletRewrites (original -> improved -> rationale), and 2-3 recommendedAdditions.
- NEVER fabricate metrics or fake job experience the student did not claim—use clear [metric] placeholders like "[X%]" or "[N users]" when suggesting measurable impact.
`;

    const interaction = await ai.interactions.create({
      model: AGENT_MODEL,
      input: prompt,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            targetRole: { type: 'string' },
            overallScore: { type: 'integer' },
            dimensions: {
              type: 'object',
              properties: {
                roleAlignment: { type: 'integer' },
                quantifiedImpact: { type: 'integer' },
                projectDepth: { type: 'integer' },
                keywordCoverage: { type: 'integer' },
              },
              required: ['roleAlignment', 'quantifiedImpact', 'projectDepth', 'keywordCoverage'],
            },
            strengths: { type: 'array', items: { type: 'string' } },
            gapHighlights: { type: 'array', items: { type: 'string' } },
            bulletRewrites: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  original: { type: 'string' },
                  improved: { type: 'string' },
                  rationale: { type: 'string' },
                },
                required: ['original', 'improved', 'rationale'],
              },
            },
            recommendedAdditions: { type: 'array', items: { type: 'string' } },
          },
          required: [
            'targetRole',
            'overallScore',
            'dimensions',
            'strengths',
            'gapHighlights',
            'bulletRewrites',
            'recommendedAdditions',
          ],
        },
      },
      store: false,
    });

    const parsed = ResumeSchema.safeParse(JSON.parse(stripJsonCodeFence(interaction.output_text ?? '{}')));
    if (!parsed.success) return buildFallback('AI resume critique output failed schema validation.');

    return {
      content: `Reviewed your ${parsed.data.targetRole} materials — overall score ${parsed.data.overallScore}/100 with ${parsed.data.bulletRewrites.length} targeted rewrite${parsed.data.bulletRewrites.length === 1 ? '' : 's'}.`,
      payload: parsed.data,
      mode: 'ai_enhanced',
      fallbackReason: null,
    };
  } catch (err) {
    console.warn('[Agents/Resume] Failed:', (err as Error).message);
    return buildFallback('AI resume critic temporarily unavailable.');
  }
}
