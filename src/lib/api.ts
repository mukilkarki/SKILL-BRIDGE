import type {
  AgentSession,
  AgentType,
  AiGapExplanation,
  AssessmentRecord,
  AuthUser,
  CareerTrack,
  DashboardSummary,
  LearningResource,
  PersonalizedRoadmap,
  ProgressOverview,
  ProjectRecommendation,
  RagRetrievedChunk,
  SavedDiscovery,
  ScoutSearchPayload,
  SkillGapAnalysis,
  StudentProfile,
  StudentSkillEntry,
  StudyBlock,
  StudyPlanRecord,
} from '../types/nexora.ts';

let authTokenMemory: string | null = null;

export function setInMemoryToken(token: string | null): void {
  authTokenMemory = token;
}

export function getInMemoryToken(): string | null {
  return authTokenMemory;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const API_BASE_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (authTokenMemory) {
    headers.Authorization = `Bearer ${authTokenMemory}`;
  }

  const targetUrl = url.startsWith('http://') || url.startsWith('https://') ? url : `${API_BASE_URL}${url}`;

  const res = await fetch(targetUrl, {
    ...options,
    headers,
  });

  const isJson = res.headers.get('content-type')?.includes('application/json');
  const payload = isJson ? await res.json() : null;

  if (!res.ok) {
    const msg =
      (payload && typeof payload.error === 'string' && payload.error) ||
      `Request failed (${res.status})`;
    throw new ApiError(msg, res.status);
  }

  return payload as T;
}

export const api = {
  // Public
  listCareers: (includeSkills = false) =>
    request<{ careers: CareerTrack[] }>(`/api/careers?includeSkills=${includeSkills}`),

  getCareer: (id: string) => request<{ career: CareerTrack }>(`/api/careers/${encodeURIComponent(id)}`),

  // Auth
  register: (body: { email: string; password: string; fullName: string }) =>
    request<{ token: string; expiresAt: string; user: AuthUser; profile: StudentProfile }>(
      '/api/auth/register',
      { method: 'POST', body: JSON.stringify(body) }
    ),

  login: (body: { email: string; password: string }) =>
    request<{ token: string; expiresAt: string; user: AuthUser; profile: StudentProfile }>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify(body) }
    ),

  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  me: () => request<{ user: AuthUser; profile: StudentProfile }>('/api/auth/me'),

  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    request<{ ok: boolean }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  // Profile
  getProfile: () => request<{ profile: StudentProfile }>('/api/profile'),

  updateProfile: (patch: Partial<StudentProfile>) =>
    request<{ profile: StudentProfile }>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  // Dashboard
  getDashboard: () => request<DashboardSummary>('/api/dashboard'),

  // Assessments
  getLatestAssessment: (careerId?: string) =>
    request<{ assessment: AssessmentRecord | null }>(
      careerId ? `/api/assessments/latest?careerId=${encodeURIComponent(careerId)}` : '/api/assessments/latest'
    ),

  submitAssessment: (body: { careerId: string; notes: string; skills: StudentSkillEntry[] }) =>
    request<{ assessment: AssessmentRecord; gapAnalysis: SkillGapAnalysis }>('/api/assessments', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  // Skill Gaps
  getSkillGaps: (careerId?: string) =>
    request<{ gapAnalysis: SkillGapAnalysis | null }>(
      careerId ? `/api/skill-gaps?careerId=${encodeURIComponent(careerId)}` : '/api/skill-gaps'
    ),

  explainSkillGaps: (careerId?: string) =>
    request<{ explanation: AiGapExplanation }>('/api/skill-gaps/explain', {
      method: 'POST',
      body: JSON.stringify({ careerId }),
    }),

  // Roadmaps
  getLatestRoadmap: (careerId?: string) =>
    request<{ roadmap: PersonalizedRoadmap | null }>(
      careerId ? `/api/roadmaps/latest?careerId=${encodeURIComponent(careerId)}` : '/api/roadmaps/latest'
    ),

  generateRoadmap: (body: { careerId?: string; useAiEnhancement?: boolean }) =>
    request<{ roadmap: PersonalizedRoadmap }>('/api/roadmaps/generate', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateRoadmapItemStatus: (itemId: string, status: 'pending' | 'in_progress' | 'completed') =>
    request<{ roadmap: PersonalizedRoadmap }>(`/api/roadmap-items/${encodeURIComponent(itemId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  // Resources & RAG
  listResources: (params: {
    careerId?: string;
    skillId?: string;
    difficulty?: string;
    resourceType?: string;
    search?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params.careerId) qs.set('careerId', params.careerId);
    if (params.skillId) qs.set('skillId', params.skillId);
    if (params.difficulty) qs.set('difficulty', params.difficulty);
    if (params.resourceType) qs.set('resourceType', params.resourceType);
    if (params.search) qs.set('search', params.search);
    return request<{ resources: LearningResource[] }>(`/api/resources?${qs.toString()}`);
  },

  queryRag: (body: {
    query: string;
    skillId?: string;
    careerId?: string;
    topK?: number;
    synthesizeWithAi?: boolean;
  }) =>
    request<{
      retrievalMethod: 'vector' | 'keyword';
      retrieved: RagRetrievedChunk[];
      synthesis: {
        mode: string;
        fallbackReason: string | null;
        answer: string;
        keyTakeaways: string[];
        citedResourceIds: string[];
      } | null;
    }>('/api/rag/query', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  ingestResource: (body: {
    skillId: string;
    title: string;
    provider: string;
    url: string;
    topic: string;
    difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
    resourceType: 'Documentation' | 'Tutorial' | 'Course' | 'Practice' | 'Video';
    description: string;
    documentContent?: string;
    licenseOrAccess?: string;
  }) =>
    request<{ resource: LearningResource; chunksCreated: number; embeddingsGenerated: number }>(
      '/api/rag/ingest',
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    ),

  // Projects
  listProjects: (careerId?: string) =>
    request<{ projects: ProjectRecommendation[] }>(
      careerId ? `/api/projects?careerId=${encodeURIComponent(careerId)}` : '/api/projects'
    ),

  updateProjectStatus: (projectId: string, status: 'not_started' | 'in_progress' | 'completed') =>
    request<{ project: ProjectRecommendation }>(`/api/projects/${encodeURIComponent(projectId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  // Progress & Export
  getProgress: () =>
    request<{
      progress: ProgressOverview;
      roadmap: PersonalizedRoadmap | null;
      projects: ProjectRecommendation[];
    }>('/api/progress'),

  exportAccountData: () => request<Record<string, unknown>>('/api/account/export'),

  // AI Agent Hub
  listAgentSessions: (agentType?: AgentType) =>
    request<{ sessions: AgentSession[] }>(
      agentType ? `/api/agents/sessions?agentType=${encodeURIComponent(agentType)}` : '/api/agents/sessions'
    ),

  getAgentSession: (sessionId: string) =>
    request<{ session: AgentSession }>(`/api/agents/sessions/${encodeURIComponent(sessionId)}`),

  deleteAgentSession: (sessionId: string) =>
    request<{ ok: boolean }>(`/api/agents/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
    }),

  runScoutAgent: (body: {
    sessionId?: string;
    query: string;
    focusSkill?: string;
    freeFirst?: boolean;
    includePaidCertificates?: boolean;
    includeGithubProjects?: boolean;
    difficulty?: ScoutSearchPayload['preferences']['difficulty'];
    targetKind?: ScoutSearchPayload['preferences']['targetKind'];
  }) =>
    request<{ session: AgentSession; message: AgentSession['messages'] extends (infer M)[] | undefined ? M : never }>(
      '/api/agents/scout',
      { method: 'POST', body: JSON.stringify(body) }
    ),

  runTutorAgent: (body: {
    sessionId?: string;
    topic: string;
    difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
    mode: 'quiz' | 'challenge' | 'explain';
  }) =>
    request<{ session: AgentSession }>('/api/agents/tutor', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  runInterviewAgent: (body: {
    sessionId?: string;
    interviewMode: 'technical' | 'project' | 'behavioral';
    message: string;
  }) =>
    request<{ session: AgentSession }>('/api/agents/interview', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  runReviewerAgent: (body: {
    sessionId?: string;
    languageOrStack: string;
    reviewFocus: 'debugging' | 'architecture' | 'performance' | 'general';
    submission: string;
  }) =>
    request<{ session: AgentSession }>('/api/agents/reviewer', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  runResumeAgent: (body: {
    sessionId?: string;
    targetRole?: string;
    content: string;
  }) =>
    request<{ session: AgentSession }>('/api/agents/resume', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getLatestStudyPlan: () => request<{ studyPlan: StudyPlanRecord | null }>('/api/agents/study-plans/latest'),

  generateStudyPlan: (body: {
    weeklyHours?: number;
    weekLabel?: string;
    checkInNote?: string;
    missedDays?: string[];
  }) =>
    request<{ studyPlan: StudyPlanRecord }>('/api/agents/study-plans/generate', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateStudyPlan: (planId: string, patch: { blocks?: StudyBlock[]; checkInNote?: string }) =>
    request<{ studyPlan: StudyPlanRecord }>(`/api/agents/study-plans/${encodeURIComponent(planId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  listDiscoveries: () => request<{ discoveries: SavedDiscovery[] }>('/api/discoveries'),

  saveDiscovery: (body: {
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
    sourceMetadata?: Record<string, unknown>;
  }) =>
    request<{ discovery: SavedDiscovery }>('/api/discoveries', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  deleteDiscovery: (id: string) =>
    request<{ ok: boolean }>(`/api/discoveries/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  saveDiscoveryToLibrary: (id: string) =>
    request<{ discovery: SavedDiscovery; resourceId: string }>(
      `/api/discoveries/${encodeURIComponent(id)}/save-to-library`,
      { method: 'POST', body: JSON.stringify({}) }
    ),

  saveDiscoveryToRoadmap: (id: string, estimatedHours?: number) =>
    request<{ discovery: SavedDiscovery; roadmap: PersonalizedRoadmap; roadmapItemId: string }>(
      `/api/discoveries/${encodeURIComponent(id)}/save-to-roadmap`,
      { method: 'POST', body: JSON.stringify({ estimatedHours }) }
    ),
};
