import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { api } from '../lib/api.ts';
import { useAuthRouter } from '../context/AuthContext.tsx';
import { WorkspaceLayout } from '../components/WorkspaceLayout.tsx';
import type { PersonalizedRoadmap, RoadmapItem } from '../types/nexora.ts';

export const RoadmapPage: React.FC = () => {
  const { profile, navigate } = useAuthRouter();
  const [roadmap, setRoadmap] = useState<PersonalizedRoadmap | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [useAi, setUseAi] = useState(true);
  const [updatingItemId, setUpdatingItemId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getLatestRoadmap(profile?.selectedCareerId ?? undefined)
      .then((res) => setRoadmap(res.roadmap))
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, [profile?.selectedCareerId]);

  const handleGenerate = async () => {
    setError(null);
    setGenerating(true);
    try {
      const res = await api.generateRoadmap({
        careerId: profile?.selectedCareerId ?? undefined,
        useAiEnhancement: useAi,
      });
      setRoadmap(res.roadmap);
    } catch (err) {
      setError((err as Error).message || 'Could not generate roadmap.');
    } finally {
      setGenerating(false);
    }
  };

  const handleToggleItem = async (item: RoadmapItem) => {
    const nextStatus = item.status === 'completed' ? 'pending' : 'completed';
    setUpdatingItemId(item.id);
    setError(null);
    try {
      const res = await api.updateRoadmapItemStatus(item.id, nextStatus);
      setRoadmap(res.roadmap);
    } catch (err) {
      setError((err as Error).message || 'Failed to update activity status.');
    } finally {
      setUpdatingItemId(null);
    }
  };

  return (
    <WorkspaceLayout
      title="Personalized Roadmap"
      subtitle="Prerequisite-ordered learning stages calculated from your skill gaps and available weekly study hours."
      actions={
        <div className="flex items-center gap-3">
          <label className="hidden sm:flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={useAi}
              onChange={(e) => setUseAi(e.target.checked)}
              className="rounded border-slate-600 bg-[#060B14] accent-blue-500"
            />
            <span className="whitespace-nowrap">AI stage explanations</span>
          </label>
          <button
            type="button"
            onClick={() => navigate('/agents?agent=scheduler')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-200 border border-slate-700 hover:border-cyan-500/50 hover:text-white whitespace-nowrap cursor-pointer"
          >
            <span>Plan Week</span>
          </button>
          <button
            type="button"
            disabled={generating}
            onClick={handleGenerate}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} />
            <span>{generating ? 'Generating...' : roadmap ? 'Regenerate Roadmap' : 'Generate Roadmap'}</span>
          </button>
        </div>
      }
    >
      {error && (
        <div role="alert" className="mb-6 p-4 rounded-lg bg-rose-950/50 border border-rose-800 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          <div className="h-32 rounded-xl bg-[#0B1220] border border-slate-800 animate-pulse" />
          <div className="h-64 rounded-xl bg-[#0B1220] border border-slate-800 animate-pulse" />
        </div>
      ) : !roadmap ? (
        <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-10 text-center max-w-xl mx-auto">
          <h2 className="text-xl font-bold text-white mb-2">Generate your personalized engineering roadmap</h2>
          <p className="text-sm text-slate-400 mb-6">
            Our deterministic topological engine arranges your skill gaps into ordered stages respecting every
            prerequisite, then calculates realistic weekly durations from your profile ({profile?.weeklyHours ?? 8}{' '}
            hrs/week).
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={generating}
              onClick={handleGenerate}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
            >
              <span>{generating ? 'Generating...' : 'Generate Roadmap Now'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/assessment')}
              className="px-4 py-2.5 rounded-lg text-sm font-medium text-slate-200 border border-slate-700 hover:border-slate-500 cursor-pointer"
            >
              Complete Assessment First
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Roadmap Summary Header */}
          <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-4 sm:p-6">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-5 border-b border-slate-800/80">
              <div className="max-w-3xl">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mb-1.5">
                  <span className="text-cyan-400 font-medium">{roadmap.careerName}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Mode:{' '}
                    {roadmap.generationMode === 'ai_enhanced'
                      ? 'Rule-Based + AI Explanations'
                      : roadmap.generationMode === 'rule_based_fallback'
                        ? 'Rule-Based Fallback'
                        : 'Deterministic Rule-Based'}
                  </span>
                </div>
                <h2 className="text-xl font-bold text-white">{roadmap.title}</h2>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed">{roadmap.summary}</p>
                {roadmap.aiFallbackReason && (
                  <p className="mt-3 text-xs text-amber-300 bg-amber-950/40 border border-amber-800/60 rounded-lg px-3 py-2">
                    Fallback status: {roadmap.aiFallbackReason}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-3 gap-4 sm:gap-5 shrink-0 text-left lg:text-right">
                <div>
                  <p className="text-xs text-slate-400">Progress</p>
                  <p className="text-xl font-mono tabular-nums font-bold text-cyan-300 mt-0.5">
                    {roadmap.completionPercent}%
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Est. Hours</p>
                  <p className="text-xl font-mono tabular-nums font-bold text-white mt-0.5">
                    {roadmap.totalEstimatedHours}h
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Timeline</p>
                  <p className="text-xl font-mono tabular-nums font-bold text-white mt-0.5">
                    {roadmap.totalEstimatedWeeks}w
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
              <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-blue-500 transition-all"
                  style={{ width: `${roadmap.completionPercent}%` }}
                />
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {roadmap.completedItemsCount} / {roadmap.totalItemsCount} modules completed · {roadmap.weeklyHours}{' '}
                hrs/wk pace
              </span>
            </div>
          </div>

          {/* Ordered Stages */}
          {roadmap.stages.map((stage) => (
            <section key={stage.id} className="rounded-xl bg-[#0B1220] border border-slate-800 overflow-hidden">
              <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-800 bg-[#080F1C] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-white">{stage.title}</h3>
                  <p className="text-xs text-slate-400 mt-1">{stage.description}</p>
                  {stage.aiExplanation && (
                    <p className="text-xs text-cyan-200/90 mt-2 leading-relaxed">
                      <span className="font-semibold text-cyan-400">Personalized note: </span>
                      {stage.aiExplanation}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-300 shrink-0">
                  <Clock className="w-3.5 h-3.5 text-cyan-400" />
                  <span>
                    {stage.estimatedHours} hrs (~{stage.estimatedWeeks} wk{stage.estimatedWeeks > 1 ? 's' : ''})
                  </span>
                </div>
              </div>

              <div className="divide-y divide-slate-800/80">
                {stage.items.map((item) => {
                  const isDone = item.status === 'completed';
                  return (
                    <div key={item.id} className="p-4 sm:p-6">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mb-1">
                            <span className="font-medium text-cyan-400">{item.skillName}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{item.estimatedHours} hrs</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.priority} priority</span>
                            <span aria-hidden="true">·</span>
                            <span className={isDone ? 'text-emerald-400 font-medium' : 'text-slate-400'}>
                              {isDone ? 'Completed' : 'In Progress / Planned'}
                            </span>
                          </div>

                          <h4
                            className={`text-base font-semibold ${
                              isDone ? 'text-slate-400 line-through' : 'text-white'
                            }`}
                          >
                            {item.title}
                          </h4>

                          <div className="mt-3 grid grid-cols-1 lg:grid-cols-2 gap-5">
                            <div>
                              <p className="text-xs font-medium text-slate-400 mb-1.5">Learning Objectives</p>
                              <ul className="space-y-1 text-xs text-slate-300 list-disc pl-4">
                                {item.learningObjectives.map((obj, i) => (
                                  <li key={i}>{obj}</li>
                                ))}
                              </ul>
                              {item.suggestedTopics.length > 0 && (
                                <p className="mt-2.5 text-xs text-slate-400">
                                  <span className="text-slate-300 font-medium">Topics: </span>
                                  {item.suggestedTopics.join(' · ')}
                                </p>
                              )}
                            </div>

                            <div>
                              <p className="text-xs font-medium text-slate-400 mb-1.5">Practical Assignment</p>
                              <p className="text-xs text-slate-300 leading-relaxed mb-3">{item.practicalAssignment}</p>

                              {item.resources.length > 0 && (
                                <div>
                                  <p className="text-xs font-medium text-slate-400 mb-1">Verified Curated Resources</p>
                                  <div className="space-y-1">
                                    {item.resources.map((res) => (
                                      <a
                                        key={res.id}
                                        href={res.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-center gap-1.5 text-xs text-cyan-400 hover:text-cyan-300 underline"
                                      >
                                        <span>
                                          {res.title} ({res.provider})
                                        </span>
                                        <ExternalLink className="w-3 h-3 shrink-0" />
                                      </a>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0">
                          <button
                            type="button"
                            disabled={updatingItemId === item.id}
                            onClick={() => handleToggleItem(item)}
                            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                              isDone
                                ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                                : 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-600/30'
                            }`}
                          >
                            {isDone ? (
                              <>
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Reopen</span>
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Mark Complete</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </WorkspaceLayout>
  );
};
