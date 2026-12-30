import type {
  CareerSkillSummary,
  LearningResource,
  PriorityLevel,
  ProficiencyLevel,
  SkillGapAnalysis,
  SkillGapItem,
  StudentSkillEntry,
} from '../types/nexora.ts';

export interface GeneratedRoadmapItemDraft {
  skillId: string;
  skillName: string;
  title: string;
  learningObjectives: string[];
  suggestedTopics: string[];
  practicalAssignment: string;
  estimatedHours: number;
  priority: PriorityLevel;
  resourceIds: string[];
  itemOrder: number;
}

export interface GeneratedRoadmapStageDraft {
  stageNumber: number;
  title: string;
  description: string;
  estimatedHours: number;
  estimatedWeeks: number;
  items: GeneratedRoadmapItemDraft[];
}

export interface GeneratedRoadmapPlan {
  title: string;
  summary: string;
  weeklyHours: number;
  totalEstimatedHours: number;
  totalEstimatedWeeks: number;
  stages: GeneratedRoadmapStageDraft[];
}

const STAGE_DEFINITIONS: Record<number, { title: string; description: string }> = {
  1: {
    title: 'Stage 1: Foundations',
    description: 'Establish core programming, hardware, or mathematical fundamentals that unlock every downstream topic.',
  },
  2: {
    title: 'Stage 2: Core Technical Skills',
    description: 'Build fluency in the primary languages, libraries, and data or circuit primitives of your chosen career.',
  },
  3: {
    title: 'Stage 3: Intermediate Development',
    description: 'Combine core skills into complete architectural systems, APIs, ML pipelines, or deterministic firmware.',
  },
  4: {
    title: 'Stage 4: Practical Projects & Integration',
    description: 'Apply concepts in multi-module applications, driver interfaces, or neural/LLM prototypes.',
  },
  5: {
    title: 'Stage 5: Career Preparation & Production',
    description: 'Ship deployed, tested, portfolio-ready systems with production verification and documentation.',
  },
};

export function proficiencyLabel(level: ProficiencyLevel): string {
  switch (level) {
    case 0:
      return 'Never Practiced (0)';
    case 1:
      return 'Beginner (1)';
    case 2:
      return 'Intermediate (2)';
    case 3:
      return 'Advanced (3)';
  }
}

/**
 * Deterministic Skill-Gap Analysis Engine.
 * Never fabricates scores; every priority score is computed transparently from:
 *  - Gap size (45%)
 *  - Career relevance weight (25%)
 *  - Downstream prerequisite unlock count (20%)
 *  - Learning sequence stage boost (10%)
 */
export function computeSkillGapAnalysis(params: {
  assessmentId: string;
  careerId: string;
  careerName: string;
  assessedAt: string;
  careerSkills: CareerSkillSummary[];
  studentEntries: StudentSkillEntry[];
}): SkillGapAnalysis {
  const { assessmentId, careerId, careerName, assessedAt, careerSkills, studentEntries } = params;

  const entryBySkill = new Map<string, StudentSkillEntry>();
  for (const e of studentEntries) {
    entryBySkill.set(e.skillId, e);
  }

  // Count how many skills in this career depend on each skill (downstream unlock impact)
  const downstreamCounts = new Map<string, number>();
  const careerSkillIds = new Set(careerSkills.map((s) => s.skillId));
  for (const s of careerSkills) {
    for (const pre of s.prerequisites) {
      if (careerSkillIds.has(pre.id)) {
        downstreamCounts.set(pre.id, (downstreamCounts.get(pre.id) ?? 0) + 1);
      }
    }
  }
  const maxDownstream = Math.max(1, ...Array.from(downstreamCounts.values()));

  // First pass: determine raw gap per skill so we can detect unmet prerequisites
  const gapBySkill = new Map<string, number>();
  for (const cs of careerSkills) {
    const entry = entryBySkill.get(cs.skillId);
    const current: ProficiencyLevel = entry
      ? entry.neverPracticed
        ? 0
        : entry.proficiency
      : 0;
    gapBySkill.set(cs.skillId, Math.max(0, cs.recommendedProficiency - current));
  }

  let totalRequiredLevels = 0;
  let totalAchievedLevels = 0;
  let totalGapSum = 0;

  const gaps: SkillGapItem[] = careerSkills.map((cs) => {
    const entry = entryBySkill.get(cs.skillId);
    const neverPracticed = entry ? entry.neverPracticed : true;
    const currentLevel: ProficiencyLevel = entry && !entry.neverPracticed ? entry.proficiency : 0;
    const requiredLevel = cs.recommendedProficiency;
    const gap = Math.max(0, requiredLevel - currentLevel);

    totalRequiredLevels += requiredLevel;
    totalAchievedLevels += Math.min(currentLevel, requiredLevel);
    totalGapSum += gap;

    const downstreamCount = downstreamCounts.get(cs.skillId) ?? 0;
    const unmetPrerequisites = cs.prerequisites
      .filter((pre) => (gapBySkill.get(pre.id) ?? 0) > 0)
      .map((pre) => pre.name);

    let priorityScore = 0;
    let gapComponent = 0;
    let relevanceComponent = 0;
    let prerequisiteImpactComponent = 0;
    let sequenceComponent = 0;

    if (gap > 0) {
      gapComponent = Math.round((gap / 3) * 45 * 10) / 10;
      relevanceComponent = Math.round((cs.priorityWeight / 10) * 25 * 10) / 10;
      prerequisiteImpactComponent = Math.round((downstreamCount / maxDownstream) * 20 * 10) / 10;
      sequenceComponent = Math.round(((6 - cs.stageOrder) / 5) * 10 * 10) / 10;
      priorityScore = Math.round((gapComponent + relevanceComponent + prerequisiteImpactComponent + sequenceComponent) * 10) / 10;
    }

    const priority = classifyPriority(gap, priorityScore);
    const recommendedNextAction = buildNextAction(cs.name, currentLevel, requiredLevel, unmetPrerequisites);

    return {
      skillId: cs.skillId,
      skillSlug: cs.slug,
      skillName: cs.name,
      category: cs.category,
      description: cs.description,
      currentLevel,
      neverPracticed,
      requiredLevel,
      gap,
      priorityScore,
      priority,
      prerequisiteIds: cs.prerequisites.map((p) => p.id),
      prerequisiteNames: cs.prerequisites.map((p) => p.name),
      unmetPrerequisites,
      stageOrder: cs.stageOrder,
      recommendedNextAction,
      evidence: entry?.evidence ?? '',
      calculationBreakdown: {
        gapComponent,
        relevanceComponent,
        prerequisiteImpactComponent,
        sequenceComponent,
        downstreamCount,
        formulaSummary:
          gap === 0
            ? `Current level (${currentLevel}) meets or exceeds required level (${requiredLevel}); gap = 0.`
            : `Gap (${gap}/3 × 45 = ${gapComponent}) + Career Relevance (${cs.priorityWeight}/10 × 25 = ${relevanceComponent}) + Prerequisite Unlock (${downstreamCount}/${maxDownstream} × 20 = ${prerequisiteImpactComponent}) + Stage Sequence (${6 - cs.stageOrder}/5 × 10 = ${sequenceComponent}) = ${priorityScore}/100`,
      },
    };
  });

  // Order gaps by stage learning order, then highest priority score descending
  gaps.sort((a, b) => {
    if (a.gap === 0 && b.gap > 0) return 1;
    if (b.gap === 0 && a.gap > 0) return -1;
    if (a.priorityScore !== b.priorityScore) return b.priorityScore - a.priorityScore;
    return a.stageOrder - b.stageOrder;
  });

  const masteredSkills = gaps.filter((g) => g.gap === 0).length;
  const skillsWithGaps = gaps.length - masteredSkills;
  const readinessPercent =
    totalRequiredLevels > 0 ? Math.round((totalAchievedLevels / totalRequiredLevels) * 100) : 0;
  const averageGap = gaps.length > 0 ? Math.round((totalGapSum / gaps.length) * 100) / 100 : 0;

  return {
    assessmentId,
    careerId,
    careerName,
    assessedAt,
    totalSkills: gaps.length,
    masteredSkills,
    skillsWithGaps,
    readinessPercent,
    averageGap,
    methodologyNote:
      'Gap = max(0, Required Proficiency − Self-Assessed Proficiency). Priority Score (0–100) combines Gap Size (45%), Career Relevance Weight (25%), Downstream Prerequisite Impact (20%), and Foundational Learning Sequence (10%).',
    gaps,
  };
}

function classifyPriority(gap: number, score: number): PriorityLevel {
  if (gap === 0) return 'Mastered';
  if (score >= 70) return 'Critical';
  if (score >= 52) return 'High';
  if (score >= 35) return 'Medium';
  return 'Low';
}

function buildNextAction(
  skillName: string,
  currentLevel: ProficiencyLevel,
  requiredLevel: number,
  unmetPrerequisites: string[]
): string {
  if (currentLevel >= requiredLevel) {
    return `Maintain proficiency in ${skillName} through portfolio projects and code reviews.`;
  }
  if (unmetPrerequisites.length > 0) {
    return `Complete prerequisite${unmetPrerequisites.length > 1 ? 's' : ''} (${unmetPrerequisites.join(', ')}) first, then begin ${skillName}.`;
  }
  if (currentLevel === 0) {
    return `Start with beginner foundations in ${skillName} and complete one guided mini-exercise.`;
  }
  if (currentLevel === 1) {
    return `Bridge from Beginner to ${requiredLevel === 3 ? 'Intermediate then Advanced' : 'Intermediate'} in ${skillName} by building a small applied module.`;
  }
  return `Advance ${skillName} to production depth by implementing real-world edge cases and tests.`;
}

/**
 * Prerequisite-Respecting Topological Sort.
 * Ensures every prerequisite skill is always scheduled strictly before any dependent skill.
 */
export function topologicalOrderSkills(gaps: SkillGapItem[]): SkillGapItem[] {
  const byId = new Map<string, SkillGapItem>(gaps.map((g) => [g.skillId, g]));
  const inDegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();

  for (const g of gaps) {
    inDegree.set(g.skillId, 0);
    dependents.set(g.skillId, []);
  }

  for (const g of gaps) {
    for (const preId of g.prerequisiteIds) {
      if (byId.has(preId)) {
        inDegree.set(g.skillId, (inDegree.get(g.skillId) ?? 0) + 1);
        dependents.get(preId)!.push(g.skillId);
      }
    }
  }

  // Kahn's algorithm with priority-aware queue (earliest stage first, then highest priorityScore)
  const ready: SkillGapItem[] = gaps.filter((g) => (inDegree.get(g.skillId) ?? 0) === 0);
  const sortReady = () => {
    ready.sort((a, b) => {
      if (a.stageOrder !== b.stageOrder) return a.stageOrder - b.stageOrder;
      return b.priorityScore - a.priorityScore;
    });
  };
  sortReady();

  const ordered: SkillGapItem[] = [];
  while (ready.length > 0) {
    const current = ready.shift()!;
    ordered.push(current);

    for (const depId of dependents.get(current.skillId) ?? []) {
      const nextDeg = (inDegree.get(depId) ?? 1) - 1;
      inDegree.set(depId, nextDeg);
      if (nextDeg === 0) {
        ready.push(byId.get(depId)!);
        sortReady();
      }
    }
  }

  // Defensive fallback if any cyclic data existed
  if (ordered.length < gaps.length) {
    const seen = new Set(ordered.map((g) => g.skillId));
    for (const g of gaps) {
      if (!seen.has(g.skillId)) ordered.push(g);
    }
  }

  return ordered;
}

/**
 * Deterministic Rule-Based Personalized Roadmap Generator.
 * Runs first with zero external AI dependencies; LLM enrichment is strictly additive.
 */
export function generateRuleBasedRoadmap(params: {
  careerName: string;
  studentName: string;
  weeklyHours: number;
  learningStyle: string;
  gapAnalysis: SkillGapAnalysis;
  resourcesBySkill: Map<string, LearningResource[]>;
}): GeneratedRoadmapPlan {
  const { careerName, studentName, weeklyHours, learningStyle, gapAnalysis, resourcesBySkill } = params;
  const safeWeeklyHours = Math.max(1, Math.min(60, Math.round(weeklyHours || 8)));

  // Only include skills with gap > 0 in learning stages; if student mastered all skills, include mastery/capstone refreshers
  const targetGaps = gapAnalysis.gaps.filter((g) => g.gap > 0);
  const workingSet = targetGaps.length > 0 ? targetGaps : gapAnalysis.gaps.slice(-3);

  const ordered = topologicalOrderSkills(workingSet);

  // Enforce monotonic stage placement so no skill is placed in an earlier stage than its prerequisites
  const assignedStage = new Map<string, number>();
  for (const item of ordered) {
    let minStage = item.stageOrder;
    for (const preId of item.prerequisiteIds) {
      const preStage = assignedStage.get(preId);
      if (preStage !== undefined && preStage > minStage) {
        minStage = preStage;
      }
    }
    assignedStage.set(item.skillId, Math.min(5, Math.max(1, minStage)));
  }

  const buckets = new Map<number, SkillGapItem[]>();
  for (const item of ordered) {
    const st = assignedStage.get(item.skillId) ?? item.stageOrder;
    if (!buckets.has(st)) buckets.set(st, []);
    buckets.get(st)!.push(item);
  }

  const stages: GeneratedRoadmapStageDraft[] = [];
  let totalEstimatedHours = 0;

  for (let stageNum = 1; stageNum <= 5; stageNum++) {
    const stageSkills = buckets.get(stageNum) ?? [];
    if (stageSkills.length === 0) continue;

    const meta = STAGE_DEFINITIONS[stageNum];
    let stageHours = 0;

    const items: GeneratedRoadmapItemDraft[] = stageSkills.map((g, idx) => {
      // Base hours scale with proficiency gap: 1 level = 8h, 2 levels = 15h, 3 levels = 22h (min 4h for mastery capstone)
      const estimatedHours = g.gap === 0 ? 4 : g.gap === 1 ? 8 : g.gap === 2 ? 15 : 22;
      stageHours += estimatedHours;

      const matchedResources = resourcesBySkill.get(g.skillId) ?? [];
      const objectives = buildDeterministicObjectives(g, learningStyle);
      const topics = buildDeterministicTopics(g);
      const assignment = buildDeterministicAssignment(g, careerName);

      return {
        skillId: g.skillId,
        skillName: g.skillName,
        title:
          g.gap === 0
            ? `Portfolio Mastery Check: ${g.skillName}`
            : `Master ${g.skillName} (${proficiencyLabel(g.currentLevel)} → Level ${g.requiredLevel})`,
        learningObjectives: objectives,
        suggestedTopics: topics,
        practicalAssignment: assignment,
        estimatedHours,
        priority: g.priority,
        resourceIds: matchedResources.map((r) => r.id),
        itemOrder: idx + 1,
      };
    });

    totalEstimatedHours += stageHours;
    const estimatedWeeks = Math.max(1, Math.ceil(stageHours / safeWeeklyHours));

    stages.push({
      stageNumber: stageNum,
      title: meta.title,
      description: meta.description,
      estimatedHours: stageHours,
      estimatedWeeks,
      items,
    });
  }

  const totalEstimatedWeeks = Math.max(1, Math.ceil(totalEstimatedHours / safeWeeklyHours));
  const learnerPrefix = studentName.trim() ? `${studentName.trim()}'s ` : '';

  return {
    title: `${learnerPrefix}${careerName} Learning Roadmap`,
    summary:
      targetGaps.length === 0
        ? `You currently meet all baseline requirements for ${careerName}. This capstone path focuses on sharpening advanced depth and shipping portfolio deliverables at ${safeWeeklyHours} hrs/week.`
        : `Prerequisite-ordered learning path closing ${targetGaps.length} skill gap${targetGaps.length === 1 ? '' : 's'} for ${careerName} across ${stages.length} structured stages (~${totalEstimatedWeeks} weeks at ${safeWeeklyHours} hrs/week).`,
    weeklyHours: safeWeeklyHours,
    totalEstimatedHours,
    totalEstimatedWeeks,
    stages,
  };
}

function buildDeterministicObjectives(gap: SkillGapItem, learningStyle: string): string[] {
  const styleHint =
    learningStyle === 'hands-on-projects'
      ? 'Apply concepts immediately in a working code or hardware mini-build.'
      : learningStyle === 'documentation-first'
        ? 'Read the primary official documentation and summarize core API patterns.'
        : learningStyle === 'video-and-visual'
          ? 'Walk through visual concept explanations and diagram the architecture.'
          : 'Complete structured guided exercises with self-check milestones.';

  return [
    `Close a ${gap.gap}-level proficiency gap in ${gap.skillName} (target: Level ${gap.requiredLevel}/3).`,
    `Demonstrate core competency in ${gap.category.toLowerCase()} concepts: ${gap.description}`,
    styleHint,
  ];
}

function buildDeterministicTopics(gap: SkillGapItem): string[] {
  const rawParts = gap.description
    .replace(/\.$/, '')
    .split(',')
    .map((p) => p.replace(/^and\s+/i, '').trim())
    .filter(Boolean);
  return rawParts.slice(0, 5);
}

function buildDeterministicAssignment(gap: SkillGapItem, careerName: string): string {
  if (gap.currentLevel === 0) {
    return `Create a focused starter repository practicing ${gap.skillName} fundamentals, document 3 key takeaways, and verify every edge case for ${careerName}.`;
  }
  return `Extend an existing ${careerName} mini-project to integrate ${gap.skillName} at Level ${gap.requiredLevel} rigor, including tests and a concise README walkthrough.`;
}
