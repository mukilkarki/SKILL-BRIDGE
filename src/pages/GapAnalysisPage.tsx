import React, { useEffect, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, ExternalLink, Sparkles } from 'lucide-react';
import { api } from '../lib/api.ts';
import { useAuthRouter } from '../context/AuthContext.tsx';
import { WorkspaceLayout } from '../components/WorkspaceLayout.tsx';
import type { AiGapExplanation, PriorityLevel, SkillGapAnalysis } from '../types/nexora.ts';

function levelText(level: number): string {
  if (level === 0) return 'Never Practiced (0)';
  if (level === 1) return 'Beginner (1)';
  if (level === 2) return 'Intermediate (2)';
  return 'Advanced (3)';
}

function priorityColor(priority: PriorityLevel): string {
  switch (priority) {
    case 'Critical':
      return 'text-rose-400';
    case 'High':
      return 'text-amber-300';
    case 'Medium':
      return 'text-cyan-300';
    case 'Low':
      return 'text-blue-300';
    case 'Mastered':
      return 'text-emerald-400';
  }
}

export const GapAnalysisPage: React.FC = () => {
  const { profile, navigate } = useAuthRouter();
  const [analysis, setAnalysis] = useState<SkillGapAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedSkillId, setExpandedSkillId] = useState<string | null>(null);
  const [aiExplanation, setAiExplanation] = useState<AiGapExplanation | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getSkillGaps(profile?.selectedCareerId ?? undefined)
      .then((res) => setAnalysis(res.gapAnalysis))
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, [profile?.selectedCareerId]);

  const handleExplainGaps = async () => {
    if (!analysis) return;
    setLoadingAi(true);
    setError(null);
    try {
      const res = await api.explainSkillGaps(analysis.careerId);
      setAiExplanation(res.explanation);
    } catch (err) {
      setError((err as Error).message || 'Could not generate skill-gap coaching.');
    } finally {
      setLoadingAi(false);
    }
  };

  return (
    <WorkspaceLayout
      title="Skill-Gap Analysis"
      subtitle="Deterministic comparison between your self-assessed proficiency and the structured requirements of your chosen engineering career."
      actions={
        analysis && (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/assessment')}
              className="px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium text-slate-200 border border-slate-700 hover:border-slate-500 whitespace-nowrap cursor-pointer"
            >
              Update Assessment
            </button>
            <button
              type="button"
              onClick={() => navigate('/roadmap')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 whitespace-nowrap cursor-pointer"
            >
              <span>Build Roadmap</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )
      }
    >
      {error && (
        <div role="alert" className="mb-6 p-4 rounded-lg bg-rose-950/50 border border-rose-800 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          <div className="h-28 rounded-xl bg-[#0B1220] border border-slate-800 animate-pulse" />
          <div className="h-80 rounded-xl bg-[#0B1220] border border-slate-800 animate-pulse" />
        </div>
      ) : !analysis ? (
        <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-10 text-center max-w-xl mx-auto">
          <h2 className="text-xl font-bold text-white mb-2">No skill assessment recorded yet</h2>
          <p className="text-sm text-slate-400 mb-6">
            Complete your baseline skill self-assessment to calculate exact proficiency gaps, prerequisite blockers, and
            weighted priorities.
          </p>
          <button
            type="button"
            onClick={() => navigate('/assessment')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 cursor-pointer"
          >
            <span>Start Skill Assessment</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-4 sm:p-5">
              <p className="text-xs text-slate-400">Career Readiness</p>
              <p className="text-xl sm:text-3xl font-mono tabular-nums font-bold text-cyan-300 mt-1">
                {analysis.readinessPercent}%
              </p>
              <p className="text-xs text-slate-500 mt-1 truncate">{analysis.careerName}</p>
            </div>
            <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-4 sm:p-5">
              <p className="text-xs text-slate-400">Skills Meeting Target</p>
              <p className="text-xl sm:text-3xl font-mono tabular-nums font-bold text-emerald-400 mt-1">
                {analysis.masteredSkills} / {analysis.totalSkills}
              </p>
              <p className="text-xs text-slate-500 mt-1">Zero remaining gap</p>
            </div>
            <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-4 sm:p-5">
              <p className="text-xs text-slate-400">Active Skill Gaps</p>
              <p className="text-xl sm:text-3xl font-mono tabular-nums font-bold text-white mt-1">
                {analysis.skillsWithGaps}
              </p>
              <p className="text-xs text-slate-500 mt-1">Prioritized by impact</p>
            </div>
            <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-4 sm:p-5">
              <p className="text-xs text-slate-400">Average Proficiency Gap</p>
              <p className="text-xl sm:text-3xl font-mono tabular-nums font-bold text-amber-300 mt-1">
                {analysis.averageGap.toFixed(2)}
              </p>
              <p className="text-xs text-slate-500 mt-1">Levels per required skill</p>
            </div>
          </div>

          {/* Transparent Calculation Methodology */}
          <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="max-w-3xl">
              <p className="text-xs font-medium text-cyan-400 mb-1">How Your Results Were Calculated</p>
              <p className="text-sm text-slate-300 leading-relaxed">{analysis.methodologyNote}</p>
            </div>
            <button
              type="button"
              disabled={loadingAi}
              onClick={handleExplainGaps}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>{loadingAi ? 'Analyzing...' : 'Explain Gaps with AI Mentor'}</span>
            </button>
          </div>

          {/* Optional AI Grounded Coaching Panel */}
          {aiExplanation && (
            <div className="rounded-xl bg-[#0B1220] border border-indigo-500/40 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-800">
                <div>
                  <h2 className="text-base font-semibold text-white">Personalized Skill-Gap Guidance</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {aiExplanation.mode === 'ai_enhanced'
                      ? 'Generated by server-side AI using your exact gap data and retrieved curated docs.'
                      : 'Rule-based fallback active — AI provider unavailable.'}
                  </p>
                </div>
                <span className="text-xs font-mono text-cyan-300">
                  {aiExplanation.mode === 'ai_enhanced' ? 'AI-Enhanced (Zod Validated)' : 'Rule-Based Fallback'}
                </span>
              </div>

              {aiExplanation.fallbackReason && (
                <p className="text-xs text-amber-300 bg-amber-950/40 border border-amber-800/60 rounded-lg px-3.5 py-2.5">
                  Fallback notice: {aiExplanation.fallbackReason}
                </p>
              )}

              <p className="text-sm text-slate-200 leading-relaxed">{aiExplanation.overview}</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {aiExplanation.topFocusGuidance.map((item) => (
                  <div key={item.skillName} className="p-4 rounded-lg bg-[#060B14] border border-slate-800">
                    <h3 className="text-sm font-semibold text-white mb-1.5">{item.skillName}</h3>
                    <p className="text-xs text-slate-300 leading-relaxed mb-2">{item.whyItMatters}</p>
                    <p className="text-xs text-slate-400 leading-relaxed mb-2">{item.beginnerFriendlyAdvice}</p>
                    <p className="text-xs text-cyan-300">First milestone: {item.firstMilestone}</p>
                  </div>
                ))}
              </div>

              {aiExplanation.groundedSources.length > 0 && (
                <div className="pt-4 border-t border-slate-800">
                  <p className="text-xs font-medium text-slate-400 mb-2">Retrieved Verified Sources Used as Context</p>
                  <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs">
                    {aiExplanation.groundedSources.map((src) => (
                      <a
                        key={src.chunkId}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-cyan-400 hover:text-cyan-300 underline"
                      >
                        <span>
                          {src.title} ({src.provider})
                        </span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Detailed Skill-Gap Table */}
          <div className="rounded-xl bg-[#0B1220] border border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#080F1C] text-xs text-slate-400">
                    <th className="py-3.5 px-4 font-medium">Skill</th>
                    <th className="py-3.5 px-4 font-medium">Current</th>
                    <th className="py-3.5 px-4 font-medium">Required</th>
                    <th className="py-3.5 px-4 font-medium text-right">Gap</th>
                    <th className="py-3.5 px-4 font-medium text-right">Priority</th>
                    <th className="py-3.5 px-4 font-medium">Recommended Next Action</th>
                    <th className="py-3.5 px-4 font-medium text-right">Math</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-sm">
                  {analysis.gaps.map((g) => {
                    const isOpen = expandedSkillId === g.skillId;
                    return (
                      <React.Fragment key={g.skillId}>
                        <tr className="hover:bg-slate-800/30 align-top">
                          <td className="py-3.5 px-4 min-w-[180px]">
                            <p className="font-medium text-white">{g.skillName}</p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {g.category} · Stage {g.stageOrder}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-slate-300 whitespace-nowrap">
                            {levelText(g.currentLevel)}
                          </td>
                          <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-slate-200 whitespace-nowrap">
                            {levelText(g.requiredLevel)}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs font-semibold text-white whitespace-nowrap">
                            {g.gap > 0 ? `-${g.gap} lvl` : '0'}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <span className={`text-xs font-semibold ${priorityColor(g.priority)}`}>
                              {g.priority}
                            </span>
                            <span className="block text-[11px] font-mono tabular-nums text-slate-500">
                              {g.priorityScore}/100
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-300 leading-relaxed min-w-[240px]">
                            {g.recommendedNextAction}
                            {g.unmetPrerequisites.length > 0 && (
                              <span className="block text-amber-300/90 mt-1">
                                Prerequisite blocker: {g.unmetPrerequisites.join(', ')}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              aria-expanded={isOpen}
                              aria-label={`Inspect score formula for ${g.skillName}`}
                              onClick={() => setExpandedSkillId(isOpen ? null : g.skillId)}
                              className="p-1.5 text-slate-400 hover:text-cyan-300 cursor-pointer"
                            >
                              {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </button>
                          </td>
                        </tr>
                        {isOpen && (
                          <tr className="bg-[#060B14]">
                            <td colSpan={7} className="px-4 py-3 text-xs text-slate-300 font-mono">
                              <span className="text-cyan-400">Formula breakdown: </span>
                              {g.calculationBreakdown.formulaSummary}
                              {g.evidence && (
                                <span className="block font-sans text-slate-400 mt-1">
                                  Logged evidence: {g.evidence}
                                </span>
                              )}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </WorkspaceLayout>
  );
};
