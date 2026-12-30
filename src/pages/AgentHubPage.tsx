import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Code2,
  FileText,
  Globe,
  HelpCircle,
  MessageSquare,
  Plus,
  Trash2,
} from 'lucide-react';
import { api } from '../lib/api.ts';
import { useAuthRouter } from '../context/AuthContext.tsx';
import { WorkspaceLayout } from '../components/WorkspaceLayout.tsx';
import { ScoutPanel } from '../components/agents/ScoutPanel.tsx';
import { TutorPanel } from '../components/agents/TutorPanel.tsx';
import { InterviewPanel } from '../components/agents/InterviewPanel.tsx';
import { SchedulerPanel } from '../components/agents/SchedulerPanel.tsx';
import { ResumePanel, ReviewerPanel } from '../components/agents/ReviewerAndResumePanels.tsx';
import type { AgentSession, AgentType, SkillGapItem } from '../types/nexora.ts';

interface AgentMeta {
  id: AgentType;
  label: string;
  shortLabel: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const AGENTS: AgentMeta[] = [
  {
    id: 'scout',
    label: 'Course & Project Scout',
    shortLabel: 'Scout',
    description: 'Live web search & ranking',
    icon: Globe,
  },
  {
    id: 'tutor',
    label: 'Coding & Quiz Tutor',
    shortLabel: 'Quiz Tutor',
    description: 'Quizzes & mini-challenges',
    icon: HelpCircle,
  },
  {
    id: 'interview',
    label: 'Interview Prep Coach',
    shortLabel: 'Interview',
    description: 'Mock interviews & rubrics',
    icon: MessageSquare,
  },
  {
    id: 'scheduler',
    label: 'Study Scheduler',
    shortLabel: 'Scheduler',
    description: 'Weekly plans & check-ins',
    icon: Calendar,
  },
  {
    id: 'reviewer',
    label: 'Code & Arch Reviewer',
    shortLabel: 'Reviewer',
    description: 'Debugging & architecture',
    icon: Code2,
  },
  {
    id: 'resume',
    label: 'Resume & Portfolio',
    shortLabel: 'Resume',
    description: 'Scorecard & bullet rewrites',
    icon: FileText,
  },
];

function parseQueryParams(): { agent?: AgentType; skill?: string } {
  const qs = new URLSearchParams(window.location.search);
  const rawAgent = qs.get('agent') as AgentType | null;
  const valid = AGENTS.some((a) => a.id === rawAgent);
  return {
    agent: valid && rawAgent ? rawAgent : undefined,
    skill: qs.get('skill') ?? undefined,
  };
}

export const AgentHubPage: React.FC = () => {
  const { profile } = useAuthRouter();
  const initialParams = parseQueryParams();

  const [activeAgent, setActiveAgent] = useState<AgentType>(initialParams.agent ?? 'scout');
  const [initialSkill, setInitialSkill] = useState<string | undefined>(initialParams.skill);
  const [sessions, setSessions] = useState<AgentSession[]>([]);
  const [activeSession, setActiveSession] = useState<AgentSession | null>(null);
  const [topGaps, setTopGaps] = useState<SkillGapItem[]>([]);
  const [careerName, setCareerName] = useState('Software Engineer');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getSkillGaps(profile?.selectedCareerId ?? undefined)
      .then((res) => {
        if (res.gapAnalysis) {
          setCareerName(res.gapAnalysis.careerName);
          setTopGaps(res.gapAnalysis.gaps.filter((g) => g.gap > 0));
        }
      })
      .catch(() => {});
  }, [profile?.selectedCareerId]);

  const loadSessions = (agentType: AgentType) => {
    if (agentType === 'scheduler') {
      setSessions([]);
      return;
    }
    api
      .listAgentSessions(agentType)
      .then((res) => setSessions(res.sessions))
      .catch(() => {});
  };

  useEffect(() => {
    setError(null);
    setActiveSession(null);
    loadSessions(activeAgent);
  }, [activeAgent]);

  const handleSelectAgent = (agent: AgentType) => {
    setActiveAgent(agent);
    if (agent !== 'scout' && agent !== 'tutor') {
      setInitialSkill(undefined);
    }
  };

  const handleLoadSession = async (sessionId: string) => {
    setError(null);
    try {
      const res = await api.getAgentSession(sessionId);
      setActiveSession(res.session);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleDeleteSession = async (e: React.MouseEvent, sessionId: string) => {
    e.stopPropagation();
    try {
      await api.deleteAgentSession(sessionId);
      if (activeSession?.id === sessionId) setActiveSession(null);
      loadSessions(activeAgent);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleSessionUpdated = (updated: AgentSession) => {
    setActiveSession(updated);
    loadSessions(activeAgent);
  };

  return (
    <WorkspaceLayout
      title="AI Agents Hub"
      subtitle="Six specialized career agents connected to your profile, skill gaps, and roadmap—plus live web discovery with verified citations."
      actions={
        activeAgent !== 'scheduler' ? (
          <button
            type="button"
            onClick={() => setActiveSession(null)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-200 border border-slate-700 hover:border-slate-500 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Session</span>
          </button>
        ) : undefined
      }
    >
      {error && (
        <div role="alert" className="mb-5 p-4 rounded-lg bg-rose-950/50 border border-rose-800 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Horizontal Agent Selector Strip */}
      <div
        role="tablist"
        aria-label="Choose AI agent"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 mb-6"
      >
        {AGENTS.map((agent) => {
          const Icon = agent.icon;
          const active = activeAgent === agent.id;
          return (
            <button
              key={agent.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleSelectAgent(agent.id)}
              className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                active
                  ? 'bg-blue-600/15 border-blue-500/50 text-white'
                  : 'bg-[#0B1220] border-slate-800 text-slate-400 hover:text-slate-100 hover:border-slate-700'
              }`}
            >
              <Icon className={`w-4 h-4 mb-2 ${active ? 'text-cyan-400' : 'text-slate-500'}`} />
              <p className="text-xs font-semibold text-inherit truncate">{agent.shortLabel}</p>
              <p className="text-[11px] text-slate-500 truncate mt-0.5">{agent.description}</p>
            </button>
          );
        })}
      </div>

      {/* Main Workspace: Optional Session History Rail + Active Agent */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {activeAgent !== 'scheduler' && (
          <aside className="lg:col-span-3 rounded-xl bg-[#0B1220] border border-slate-800 p-4 order-2 lg:order-1">
            <div className="flex items-center justify-between gap-2 mb-3">
              <p className="text-xs font-semibold text-slate-300">Recent Sessions</p>
              <button
                type="button"
                onClick={() => setActiveSession(null)}
                className="text-[11px] text-cyan-400 hover:text-cyan-300 cursor-pointer"
              >
                New
              </button>
            </div>
            {sessions.length === 0 ? (
              <p className="text-xs text-slate-500 leading-relaxed">
                Your saved runs for this agent will appear here so you can reopen them anytime.
              </p>
            ) : (
              <div className="space-y-1.5">
                {sessions.map((s) => {
                  const selected = activeSession?.id === s.id;
                  return (
                    <div
                      key={s.id}
                      onClick={() => handleLoadSession(s.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') handleLoadSession(s.id);
                      }}
                      className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs cursor-pointer transition-colors ${
                        selected
                          ? 'bg-blue-600/15 text-cyan-200 border border-blue-500/30'
                          : 'text-slate-300 hover:bg-slate-800/60 border border-transparent'
                      }`}
                    >
                      <span className="truncate">{s.title}</span>
                      <button
                        type="button"
                        aria-label={`Delete session ${s.title}`}
                        onClick={(e) => handleDeleteSession(e, s.id)}
                        className="text-slate-500 hover:text-rose-400 opacity-70 group-hover:opacity-100 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </aside>
        )}

        <div className={`${activeAgent === 'scheduler' ? 'lg:col-span-12' : 'lg:col-span-9'} order-1 lg:order-2`}>
          {activeAgent === 'scout' && (
            <ScoutPanel
              session={activeSession}
              topGaps={topGaps}
              initialSkill={initialSkill}
              onSessionUpdated={handleSessionUpdated}
              onError={setError}
            />
          )}
          {activeAgent === 'tutor' && (
            <TutorPanel
              session={activeSession}
              topGaps={topGaps}
              initialSkill={initialSkill}
              onSessionUpdated={handleSessionUpdated}
              onError={setError}
            />
          )}
          {activeAgent === 'interview' && (
            <InterviewPanel
              session={activeSession}
              careerName={careerName}
              onSessionUpdated={handleSessionUpdated}
              onError={setError}
            />
          )}
          {activeAgent === 'scheduler' && (
            <SchedulerPanel defaultWeeklyHours={profile?.weeklyHours ?? 8} onError={setError} />
          )}
          {activeAgent === 'reviewer' && (
            <ReviewerPanel
              session={activeSession}
              onSessionUpdated={handleSessionUpdated}
              onError={setError}
            />
          )}
          {activeAgent === 'resume' && (
            <ResumePanel
              session={activeSession}
              careerName={careerName}
              onSessionUpdated={handleSessionUpdated}
              onError={setError}
            />
          )}
        </div>
      </div>
    </WorkspaceLayout>
  );
};
