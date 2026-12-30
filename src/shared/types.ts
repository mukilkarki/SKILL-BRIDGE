export type ProficiencyLevel = 0 | 1 | 2 | 3;

export const PROFICIENCY_LABELS: Record<ProficiencyLevel, string> = {
  0: 'Never Practiced',
  1: 'Beginner',
  2: 'Intermediate',
  3: 'Advanced',
};

export type PriorityTier = 'Critical' | 'High' | 'Medium' | 'Low' | 'Mastered';

export type LearningStyle = 'hands_on' | 'visual' | 'reading' | 'structured_courses' | 'mixed';

export interface UserAccount {
  id: string;
  email: string;
  role: 'student' | 'admin';
  createdAt: string;
}

export interface StudentProfile {
  id: string;
  userId: string;
  fullName: string;
  college: string;
  department: string;
  academicYear: string;
  interests: string[];
  careerGoal: string;
  selectedCareerId: string | null;
  learningStyle: LearningStyle;
  weeklyHours: number;
  existingSkills: string[];
  onboardingCompleted: boolean;
  completionPercent: number;
  updatedAt: string;
}

export interface CareerSummary {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  targetAudience: string;
  accentKey: 'blue' | 'cyan' | 'indigo';
  avgDurationWeeks: number;
  skillCount: number;
  projectCount: number;
}

export interface CareerSkillDetail {
  skillId: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  recommendedProficiency: 1 | 2 | 3;
  priorityWeight: number;
  stageOrder: number;
  relevanceNote: string;
  prerequisiteIds: string[];
  prerequisiteNames: string[];
  relatedSkills: string[];
}

export interface CareerDetail extends CareerSummary {
  skills: CareerSkillDetail[];
}

export interface StudentSkillEntry {
  skillId: string;
  proficiency: ProficiencyLevel;
  neverPracticed: boolean;
  evidence: string;
}

export interface AssessmentRecord {
  id: string;
  userId: string;
  careerId: string;
  status: 'draft' | 'completed';
  notes: string;
  createdAt: string;
  updatedAt: string;
  entries: StudentSkillEntry[];
}

export interface SkillGapItem {
  skillId: string;
  skillName: string;
  category: string;
  currentLevel: ProficiencyLevel;
  requiredLevel: 1 | 2 | 3;
  gap: number;
  priorityScore: number;
  priority: PriorityTier;
  careerRelevance: number;
  dependentSkillCount: number;
  prerequisiteNames: string[];
  unmetPrerequisites: string[];
  stageOrder: number;
  recommendedNextAction: string;
  calculationBreakdown: string;
  evidence: string;
}

export interface SkillGapReport {
  careerId: string;
  careerName: string;
  assessmentId: string;
  assessedAt: string;
  totalSkills: number;
  masteredCount: number;
  gapCount: number;
  readinessPercent: number;
  averageGap: number;
  methodologyExplanation: string;
  gaps: SkillGapItem[];
}

export interface LearningResource {
  id: string;
  skillId: string;
  skillName: string;
  title: string;
  provider: string;
  url: string;
  topic: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  resourceType: 'Official Docs' | 'Tutorial' | 'Course' | 'Practice' | 'Video';
  description: string;
  sourceMetadata: {
    verifiedUrl: boolean;
    licenseOrAccess: string;
    lastVerified: string;
    contentAvailable: boolean;
  };
  isCurated: boolean;
  recommendationReason?: string;
}

export interface RagRetrievalHit {
  chunkId: string;
  resourceId: string;
  title: string;
  provider: string;
  url: string;
  topic: string;
  skillName: string;
  description: string;
  excerpt: string;
  similarityScore: number;
  retrievalMethod: 'vector' | 'keyword';
  sourceMetadata: LearningResource['sourceMetadata'];
}

export interface RoadmapItemRecord {
  id: string;
  stageId: string;
  roadmapId: string;
  skillId: string;
  skillName: string;
  title: string;
  learningObjectives: string[];
  suggestedTopics: string[];
  practicalAssignment: string;
  estimatedHours: number;
  priority: PriorityTier;
  resources: LearningResource[];
  itemOrder: number;
  status: 'not_started' | 'in_progress' | 'completed';
  completedAt: string | null;
}

export interface RoadmapStageRecord {
  id: string;
  roadmapId: string;
  stageNumber: number;
  title: string;
  description: string;
  aiExplanation: string | null;
  estimatedHours: number;
  estimatedWeeks: number;
  items: RoadmapItemRecord[];
}

export interface RoadmapRecord {
  id: string;
  userId: string;
  careerId: string;
  careerName: string;
  assessmentId: string;
  title: string;
  summary: string;
  weeklyHours: number;
  totalEstimatedHours: number;
  totalEstimatedWeeks: number;
  generationMode: 'ai_enhanced' | 'rule_based' | 'rule_based_fallback';
  aiFallbackReason: string | null;
  completionPercent: number;
  completedItems: number;
  totalItems: number;
  createdAt: string;
  updatedAt: string;
  stages: RoadmapStageRecord[];
}

export interface ProjectRecord {
  id: string;
  careerId: string;
  careerName: string;
  title: string;
  description: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  skillsPracticed: string[];
  expectedOutcome: string;
  prerequisites: string[];
  developmentStages: string[];
  estimatedHours: number;
  gapMatchCount: number;
  matchedGapSkills: string[];
  status: 'not_started' | 'in_progress' | 'completed';
  completedAt: string | null;
}

export interface DashboardPayload {
  user: UserAccount;
  profile: StudentProfile;
  selectedCareer: CareerSummary | null;
  assessmentSummary: {
    hasAssessment: boolean;
    assessedCount: number;
    totalCareerSkills: number;
    readinessPercent: number;
    criticalGapCount: number;
    highGapCount: number;
    topGaps: SkillGapItem[];
    assessedAt: string | null;
  };
  roadmapSummary: {
    hasRoadmap: boolean;
    roadmapId: string | null;
    title: string | null;
    generationMode: RoadmapRecord['generationMode'] | null;
    completionPercent: number;
    completedTasks: number;
    totalTasks: number;
    totalEstimatedWeeks: number;
    upcomingTasks: Array<{
      id: string;
      title: string;
      stageTitle: string;
      skillName: string;
      priority: PriorityTier;
      estimatedHours: number;
      status: RoadmapItemRecord['status'];
    }>;
    recentCompletedTasks: Array<{
      id: string;
      title: string;
      skillName: string;
      completedAt: string;
    }>;
  };
  recommendedProjects: ProjectRecord[];
  completedProjectsCount: number;
}
