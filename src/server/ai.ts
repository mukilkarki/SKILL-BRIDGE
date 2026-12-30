import { GoogleGenAI, Type } from '@google/genai';
import { z } from 'zod';
import type {
  AiGapExplanation,
  GenerationMode,
  RagRetrievedChunk,
  SkillGapAnalysis,
} from '../types/nexora.ts';
import type { GeneratedRoadmapPlan } from './engines.ts';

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

const GapExplanationSchema = z.object({
  overview: z.string().min(10),
  topFocusGuidance: z.array(
    z.object({
      skillName: z.string().min(1),
      whyItMatters: z.string().min(10),
      beginnerFriendlyAdvice: z.string().min(10),
      firstMilestone: z.string().min(8),
    })
  ),
});

const RoadmapEnrichmentSchema = z.object({
  personalizedSummary: z.string().min(10),
  stageExplanations: z.array(
    z.object({
      stageNumber: z.number().int().min(1).max(5),
      explanation: z.string().min(10),
    })
  ),
});

const RagAnswerSchema = z.object({
  answer: z.string().min(10),
  keyTakeaways: z.array(z.string().min(4)).min(1).max(5),
  citedResourceIds: z.array(z.string()),
});

/**
 * Explains deterministic skill gaps in simple, encouraging student language.
 * Never alters gap numbers or fabricates URLs/resources. Falls back transparently when AI is unavailable.
 */
export async function generateAiGapExplanation(params: {
  studentName: string;
  academicYear: string;
  learningStyle: string;
  gapAnalysis: SkillGapAnalysis;
  groundedSources: RagRetrievedChunk[];
}): Promise<AiGapExplanation> {
  const { studentName, academicYear, learningStyle, gapAnalysis, groundedSources } = params;
  const topGaps = gapAnalysis.gaps.filter((g) => g.gap > 0).slice(0, 4);

  const buildFallback = (reason: string): AiGapExplanation => ({
    mode: 'rule_based_fallback',
    fallbackReason: reason,
    overview:
      topGaps.length === 0
        ? `Strong baseline for ${gapAnalysis.careerName}: your self-assessment meets all core proficiency targets (${gapAnalysis.readinessPercent}% readiness). Focus next on advanced projects and production verification.`
        : `Based on your self-assessment for ${gapAnalysis.careerName}, you are at ${gapAnalysis.readinessPercent}% readiness with ${gapAnalysis.skillsWithGaps} skill gaps to close. Starting with ${topGaps[0].skillName} unlocks downstream competencies efficiently.`,
    topFocusGuidance: topGaps.map((g) => ({
      skillName: g.skillName,
      whyItMatters: `${g.skillName} carries a priority score of ${g.priorityScore}/100 for ${gapAnalysis.careerName} and supports ${g.calculationBreakdown.downstreamCount} downstream skill(s).`,
      beginnerFriendlyAdvice: g.recommendedNextAction,
      firstMilestone: `Reach Level ${Math.min(3, g.currentLevel + 1)} in ${g.skillName} by completing one focused hands-on exercise and documenting what you learned.`,
    })),
    groundedSources,
  });

  const ai = getAiClient();
  if (!ai) {
    return buildFallback('Server-side AI provider key is not configured; using deterministic rule-based guidance.');
  }

  try {
    const contextBlock = groundedSources
      .map((s) => `[${s.resourceId}] ${s.title} (${s.provider}): ${s.excerpt}`)
      .join('\n');

    const prompt = `
You are an engineering mentor for SKILL BRIDGE advising a ${academicYear} college student named ${studentName || 'Student'}.
Target career: ${gapAnalysis.careerName}
Preferred learning style: ${learningStyle}
Computed readiness: ${gapAnalysis.readinessPercent}% (${gapAnalysis.masteredSkills}/${gapAnalysis.totalSkills} skills meet target).

STRICT RULES:
- Do NOT invent new assessment scores or alter required proficiency numbers.
- Do NOT invent URLs or external books/courses outside the retrieved context below.
- Keep language concise, practical, and encouraging for a college student.

Top skill gaps (exact computed data):
${JSON.stringify(
  topGaps.map((g) => ({
    skillName: g.skillName,
    currentLevel: g.currentLevel,
    requiredLevel: g.requiredLevel,
    gap: g.gap,
    priority: g.priority,
    unmetPrerequisites: g.unmetPrerequisites,
  })),
  null,
  2
)}

Retrieved Curated Context:
${contextBlock || 'No additional passages retrieved.'}

Return a JSON object with:
- overview: 2-3 sentence summary explaining their skill-gap profile and best starting strategy.
- topFocusGuidance: array covering each top skill gap listed above with whyItMatters, beginnerFriendlyAdvice, and firstMilestone.
`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overview: { type: Type.STRING },
            topFocusGuidance: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  skillName: { type: Type.STRING },
                  whyItMatters: { type: Type.STRING },
                  beginnerFriendlyAdvice: { type: Type.STRING },
                  firstMilestone: { type: Type.STRING },
                },
                required: ['skillName', 'whyItMatters', 'beginnerFriendlyAdvice', 'firstMilestone'],
              },
            },
          },
          required: ['overview', 'topFocusGuidance'],
        },
      },
    });

    const parsed = GapExplanationSchema.safeParse(JSON.parse(response.text ?? '{}'));
    if (!parsed.success) {
      return buildFallback('AI output failed schema validation; showing deterministic guidance instead.');
    }

    return {
      mode: 'ai_enhanced',
      fallbackReason: null,
      overview: parsed.data.overview,
      topFocusGuidance: parsed.data.topFocusGuidance,
      groundedSources,
    };
  } catch (err) {
    console.warn('[AI] Gap explanation failed, using fallback:', (err as Error).message);
    return buildFallback('AI provider was temporarily unavailable; showing deterministic rule-based guidance.');
  }
}

/**
 * Optionally enriches a rule-based roadmap with personalized stage explanations.
 * Never modifies prerequisite order, durations, or structured skills.
 */
export async function enrichRoadmapWithAi(params: {
  plan: GeneratedRoadmapPlan;
  careerName: string;
  studentName: string;
  academicYear: string;
  learningStyle: string;
  enableAi: boolean;
}): Promise<{
  summary: string;
  stageExplanations: Map<number, string>;
  mode: GenerationMode;
  fallbackReason: string | null;
}> {
  const { plan, careerName, studentName, academicYear, learningStyle, enableAi } = params;
  const stageExplanations = new Map<number, string>();

  if (!enableAi) {
    return {
      summary: plan.summary,
      stageExplanations,
      mode: 'rule_based',
      fallbackReason: null,
    };
  }

  const ai = getAiClient();
  if (!ai) {
    return {
      summary: plan.summary,
      stageExplanations,
      mode: 'rule_based_fallback',
      fallbackReason: 'AI provider key is not configured; roadmap generated with the deterministic prerequisite engine.',
    };
  }

  try {
    const stageSummary = plan.stages.map((s) => ({
      stageNumber: s.stageNumber,
      title: s.title,
      estimatedHours: s.estimatedHours,
      estimatedWeeks: s.estimatedWeeks,
      skills: s.items.map((i) => i.skillName),
    }));

    const prompt = `
You are an engineering curriculum advisor for SKILL BRIDGE.
Personalize the roadmap summary and stage explanations for ${studentName || 'a college student'} (${academicYear}, learning style: ${learningStyle}, ${plan.weeklyHours} hrs/week) pursuing ${careerName}.

STRICT RULES:
- Do NOT invent URLs, alter stage numbers, or change estimated hours/weeks.
- Explain clearly why each stage's skills come in this exact prerequisite order.

Stages:
${JSON.stringify(stageSummary, null, 2)}
`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            personalizedSummary: { type: Type.STRING },
            stageExplanations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  stageNumber: { type: Type.INTEGER },
                  explanation: { type: Type.STRING },
                },
                required: ['stageNumber', 'explanation'],
              },
            },
          },
          required: ['personalizedSummary', 'stageExplanations'],
        },
      },
    });

    const parsed = RoadmapEnrichmentSchema.safeParse(JSON.parse(response.text ?? '{}'));
    if (!parsed.success) {
      return {
        summary: plan.summary,
        stageExplanations,
        mode: 'rule_based_fallback',
        fallbackReason: 'AI response did not match the required JSON schema; using rule-based roadmap descriptions.',
      };
    }

    for (const s of parsed.data.stageExplanations) {
      stageExplanations.set(s.stageNumber, s.explanation);
    }

    return {
      summary: parsed.data.personalizedSummary,
      stageExplanations,
      mode: 'ai_enhanced',
      fallbackReason: null,
    };
  } catch (err) {
    console.warn('[AI] Roadmap enrichment failed, falling back:', (err as Error).message);
    return {
      summary: plan.summary,
      stageExplanations,
      mode: 'rule_based_fallback',
      fallbackReason: 'AI provider unavailable; roadmap saved using deterministic prerequisite engine.',
    };
  }
}

/**
 * Generates a grounded study synthesis strictly from retrieved RAG resource chunks.
 */
export async function summarizeRetrievedResourcesWithAi(params: {
  query: string;
  retrieved: RagRetrievedChunk[];
}): Promise<{
  mode: GenerationMode;
  fallbackReason: string | null;
  answer: string;
  keyTakeaways: string[];
  citedResourceIds: string[];
}> {
  const { query, retrieved } = params;

  if (retrieved.length === 0) {
    return {
      mode: 'rule_based',
      fallbackReason: null,
      answer: `No curated resource chunks matched "${query}". Try searching by a skill name (such as JavaScript, SQL, PyTorch, or Embedded C) or ingesting a verified study resource.`,
      keyTakeaways: ['Search using core skill keywords or filter by your target career track.'],
      citedResourceIds: [],
    };
  }

  const validIds = new Set(retrieved.map((r) => r.resourceId));
  const fallbackAnswer = (reason: string) => ({
    mode: 'rule_based_fallback' as GenerationMode,
    fallbackReason: reason,
    answer: `Retrieved ${retrieved.length} verified resource${retrieved.length === 1 ? '' : 's'} matching "${query}". Start with "${retrieved[0].title}" by ${retrieved[0].provider}: ${retrieved[0].excerpt}`,
    keyTakeaways: retrieved.slice(0, 3).map((r) => `${r.title} (${r.provider}): ${r.topic}`),
    citedResourceIds: retrieved.slice(0, 3).map((r) => r.resourceId),
  });

  const ai = getAiClient();
  if (!ai) {
    return fallbackAnswer('AI synthesis is offline; displaying retrieved curated resource excerpts directly.');
  }

  try {
    const context = retrieved
      .map(
        (r) =>
          `RESOURCE_ID: ${r.resourceId}\nTITLE: ${r.title}\nPROVIDER: ${r.provider}\nTOPIC: ${r.topic}\nEXCERPT: ${r.excerpt}`
      )
      .join('\n---\n');

    const prompt = `
Answer the student's study question strictly using the retrieved curated learning resources below.
Student query: "${query}"

STRICT GROUNDING RULES:
- Cite ONLY RESOURCE_IDs that actually appear below.
- NEVER invent URLs, providers, or facts not supported by the excerpts.
- Keep the answer practical and structured for a college student.

RETRIEVED SOURCES:
${context}
`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            answer: { type: Type.STRING },
            keyTakeaways: { type: Type.ARRAY, items: { type: Type.STRING } },
            citedResourceIds: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['answer', 'keyTakeaways', 'citedResourceIds'],
        },
      },
    });

    const parsed = RagAnswerSchema.safeParse(JSON.parse(response.text ?? '{}'));
    if (!parsed.success) {
      return fallbackAnswer('AI synthesis failed schema validation; showing retrieved curated excerpts directly.');
    }

    // Filter out any IDs not genuinely in the retrieved set (anti-hallucination guard)
    const verifiedCitations = parsed.data.citedResourceIds.filter((id) => validIds.has(id));

    return {
      mode: 'ai_enhanced',
      fallbackReason: null,
      answer: parsed.data.answer,
      keyTakeaways: parsed.data.keyTakeaways,
      citedResourceIds: verifiedCitations.length > 0 ? verifiedCitations : [retrieved[0].resourceId],
    };
  } catch (err) {
    console.warn('[AI] RAG synthesis failed:', (err as Error).message);
    return fallbackAnswer('AI provider unavailable; showing retrieved curated excerpts directly.');
  }
}
