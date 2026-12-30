export type ProficiencyLevel = 0 | 1 | 2 | 3; // 0 = Never practiced, 1 = Beginner, 2 = Intermediate, 3 = Advanced

export type LearningStyle =
  | 'hands-on-projects'
  | 'documentation-first'
  | 'video-and-visual'
  | 'structured-courses'
  | 'mixed';

export type AcademicYear =
  | 'First Year'
  | 'Second Year'
  | 'Third Year'
  | 'Fourth Year'
  | 'Graduate / Other';

export type PriorityLevel = 'Critical' | 'High' | 'Medium' | 'Low' | 'Mastered';

export type GenerationMode = 'ai_enhanced' | 'rule_based' | 'rule_based_fallback';

export interface AuthUser {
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
  academicYear: AcademicYear;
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

export interface CareerSkillSummary {
  skillId: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  recommendedProficiency: 1 | 2 | 3;
  priorityWeight: number;
  stageOrder: number;
  relevanceNote: string;
  prerequisites: { id: string; name: string; slug: string }[];
  relatedSkills: string[];
}

export interface CareerTrack {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  targetAudience: string;
  iconKey: 'fullstack' | 'aiml' | 'embedded' | string;
  accentColor: string;
  avgDurationWeeks: number;
  skillCount: number;
  skills?: CareerSkillSummary[];
}

export interface StudentSkillEntry {
  skillId: string;
  skillName?: string;
  proficiency: ProficiencyLevel;
  neverPracticed: boolean;
  evidence: string;
}

export interface AssessmentRecord {
  id: string;
  userId: string;
  careerId: string;
  careerName: string;
  status: 'draft' | 'completed';
  notes: string;
  skills: StudentSkillEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface SkillGapItem {
  skillId: string;
  skillSlug: string;
  skillName: string;
  category: string;
  description: string;
  currentLevel: ProficiencyLevel;
  neverPracticed: boolean;
  requiredLevel: 1 | 2 | 3;
  gap: number;
  priorityScore: number;
  priority: PriorityLevel;
  prerequisiteIds: string[];
  prerequisiteNames: string[];
  unmetPrerequisites: string[];
  stageOrder: number;
  recommendedNextAction: string;
  evidence: string;
  calculationBreakdown: {
    gapComponent: number;
    relevanceComponent: number;
    prerequisiteImpactComponent: number;
    sequenceComponent: number;
    downstreamCount: number;
    formulaSummary: string;
  };
}

export interface SkillGapAnalysis {
  assessmentId: string;
  careerId: string;
  careerName: string;
  assessedAt: string;
  totalSkills: number;
  masteredSkills: number;
  skillsWithGaps: number;
  readinessPercent: number;
  averageGap: number;
  methodologyNote: string;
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
  resourceType: 'Documentation' | 'Tutorial' | 'Course' | 'Practice' | 'Video';
  description: string;
  sourceMetadata: {
    publisher: string;
    verified: boolean;
    licenseOrAccess: string;
    lastVerified: string;
  };
  isCurated: boolean;
  reasonForRecommendation?: string;
}

export interface RagRetrievedChunk {
  chunkId: string;
  resourceId: string;
  title: string;
  provider: string;
  url: string;
  topic: string;
  skillName: string;
  difficulty: string;
  resourceType: string;
  description: string;
  excerpt: string;
  sourceMetadata: Record<string, unknown>;
  similarityScore: number;
  retrievalMethod: 'vector' | 'keyword';
}

export interface RoadmapItem {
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
  priority: PriorityLevel;
  resources: LearningResource[];
  itemOrder: number;
  status: 'pending' | 'in_progress' | 'completed';
  completedAt: string | null;
}

export interface RoadmapStage {
  id: string;
  roadmapId: string;
  stageNumber: number;
  title: string;
  description: string;
  aiExplanation: string | null;
  estimatedHours: number;
  estimatedWeeks: number;
  items: RoadmapItem[];
}

export interface PersonalizedRoadmap {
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
  generationMode: GenerationMode;
  aiFallbackReason: string | null;
  completionPercent: number;
  completedItemsCount: number;
  totalItemsCount: number;
  stages: RoadmapStage[];
  createdAt: string;
  updatedAt: string;
}

export interface ProjectRecommendation {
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
  matchedGapSkills: string[];
  relevanceScore: number;
  recommendationReason: string;
  status: 'not_started' | 'in_progress' | 'completed';
  completedAt: string | null;
}

export interface ProgressActivity {
  id: string;
  entityType: 'roadmap_item' | 'project';
  entityId: string;
  title: string;
  status: string;
  updatedAt: string;
}

export interface ProgressOverview {
  roadmapCompletionPercent: number;
  completedRoadmapItems: number;
  totalRoadmapItems: number;
  completedProjectsCount: number;
  inProgressProjectsCount: number;
  totalProjectsCount: number;
  stageBreakdown: {
    stageId: string;
    stageNumber: number;
    title: string;
    completed: number;
    total: number;
    percent: number;
  }[];
  recentActivity: ProgressActivity[];
}

export interface DashboardSummary {
  profile: StudentProfile;
  selectedCareer: CareerTrack | null;
  latestAssessment: AssessmentRecord | null;
  gapAnalysis: SkillGapAnalysis | null;
  activeRoadmap: PersonalizedRoadmap | null;
  upcomingTasks: RoadmapItem[];
  completedTasks: RoadmapItem[];
  recommendedProjects: ProjectRecommendation[];
  progress: ProgressOverview;
}

export interface AiGapExplanation {
  mode: GenerationMode;
  fallbackReason: string | null;
  overview: string;
  topFocusGuidance: {
    skillName: string;
    whyItMatters: string;
    beginnerFriendlyAdvice: string;
    firstMilestone: string;
  }[];
  groundedSources: RagRetrievedChunk[];
}

// ==================== AI AGENT HUB ====================

export type AgentType = 'scout' | 'tutor' | 'interview' | 'scheduler' | 'reviewer' | 'resume';

export type AgentRunMode =
  | 'live_search_grounded'
  | 'ai_enhanced'
  | 'rule_based'
  | 'rule_based_fallback'
  | 'curated_fallback';

export interface GroundedSourceCitation {
  url: string;
  title: string;
  domain: string;
  verified: boolean;
}

export interface ScoutRankingBreakdown {
  freeAccessScore: number;      // 0-100
  popularityScore: number;      // 0-100
  skillGapMatchScore: number;   // 0-100
  handsOnGithubScore: number;   // 0-100
  credentialBonusScore: number; // 0-100
  totalScore: number;           // 0-100
  summary: string;
}

export interface ScoutDiscoveryItem {
  id: string;
  kind: 'course' | 'project';
  title: string;
  provider: string;
  url: string;
  costTier: 'free' | 'freemium' | 'paid';
  hasCertificate: boolean;
  isGithubRepo: boolean;
  popularityNote: string;
  skillId: string | null;
  skillName: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  estimatedHours: number;
  description: string;
  whyRecommended: string;
  sourceVerified: boolean;
  origin: 'live_web' | 'curated_catalog';
  ranking: ScoutRankingBreakdown;
}

export interface ScoutSearchPayload {
  query: string;
  focusSkill: string;
  preferences: {
    freeFirst: boolean;
    includePaidCertificates: boolean;
    includeGithubProjects: boolean;
    difficulty: 'All' | 'Beginner' | 'Intermediate' | 'Advanced';
    targetKind: 'all' | 'course' | 'project';
  };
  results: ScoutDiscoveryItem[];
  citations: GroundedSourceCitation[];
  searchNote: string;
}

export interface SavedDiscovery {
  id: string;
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
  savedToRoadmapItemId: string | null;
  savedToResourceId: string | null;
  savedToProjectId: string | null;
  createdAt: string;
}

export interface TutorQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  hint: string;
  explanation: string;
  concept: string;
}

export interface TutorPayload {
  topic: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  mode: 'quiz' | 'challenge' | 'explain';
  lessonSummary: string;
  questions: TutorQuizQuestion[];
  codingChallenge?: {
    title: string;
    prompt: string;
    starterHint: string;
    acceptanceCriteria: string[];
  };
}

export interface InterviewPayload {
  interviewMode: 'technical' | 'project' | 'behavioral';
  targetRole: string;
  question: string;
  evaluation?: {
    clarityScore: number;       // 1-10
    technicalDepthScore: number; // 1-10
    correctnessScore: number;   // 1-10
    strengths: string[];
    missingConcepts: string[];
    improvedAnswerOutline: string;
  };
  followUpDrill: string;
}

export interface StudyBlock {
  id: string;
  day: string;
  focusTitle: string;
  skillName: string;
  roadmapItemId: string | null;
  durationHours: number;
  activityType: 'Learn' | 'Practice' | 'Build' | 'Review';
  goal: string;
  completed: boolean;
}

export interface StudyPlanRecord {
  id: string;
  userId: string;
  weekLabel: string;
  weeklyHours: number;
  blocks: StudyBlock[];
  accountability: {
    checkInNote: string;
    streakTarget: string;
    blockerAdvice: string;
    lastCheckInAt: string | null;
  };
  mode: GenerationMode;
  fallbackReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewerPayload {
  languageOrStack: string;
  reviewFocus: 'debugging' | 'architecture' | 'performance' | 'general';
  diagnosisSummary: string;
  severity: 'Low' | 'Medium' | 'High';
  rootCauses: string[];
  fixSteps: string[];
  architectureImprovements: string[];
  edgeCases: string[];
  suggestedRefactor: string;
}

export interface ResumeCritiquePayload {
  targetRole: string;
  overallScore: number; // 0-100
  dimensions: {
    roleAlignment: number;
    quantifiedImpact: number;
    projectDepth: number;
    keywordCoverage: number;
  };
  strengths: string[];
  gapHighlights: string[];
  bulletRewrites: {
    original: string;
    improved: string;
    rationale: string;
  }[];
  recommendedAdditions: string[];
}

export interface AgentMessage {
  id: string;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  structuredPayload:
    | ScoutSearchPayload
    | TutorPayload
    | InterviewPayload
    | ReviewerPayload
    | ResumeCritiquePayload
    | Record<string, unknown>
    | null;
  sources: GroundedSourceCitation[];
  mode: AgentRunMode;
  fallbackReason: string | null;
  createdAt: string;
}

export interface AgentSession {
  id: string;
  userId: string;
  agentType: AgentType;
  title: string;
  context: Record<string, unknown>;
  messageCount?: number;
  createdAt: string;
  updatedAt: string;
  messages?: AgentMessage[];
}

