import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, RotateCcw } from 'lucide-react';
import { api } from '../lib/api.ts';
import { useAuthRouter } from '../context/AuthContext.tsx';
import { WorkspaceLayout } from '../components/WorkspaceLayout.tsx';
import type {
  PersonalizedRoadmap,
  ProgressOverview,
  ProjectRecommendation,
  RoadmapItem,
} from '../types/nexora.ts';

export const ProgressPage: React.FC = () => {
  const { navigate } = useAuthRouter();
  const [progress, setProgress] = useState<ProgressOverview | null>(null);
  const [roadmap, setRoadmap] = useState<PersonalizedRoadmap | null>(null);
  const [projects, setProjects] = useState<ProjectRecommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = () => {
    api
      .getProgress()
      .then((res) => {
        setProgress(res.progress);
        setRoadmap(res.roadmap);
        setProjects(res.projects);
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const toggleItem = async (item: RoadmapItem) => {
    setBusyId(item.id);
    setError(null);
    try {
      await api.updateRoadmapItemStatus(item.id, item.status === 'completed' ? 'pending' : 'completed');
      loadData();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const completedProjects = projects.filter((p) => p.status === 'completed');

  return (
    <WorkspaceLayout
      title="Progress Tracking"
      subtitle="Every completion percentage is calculated directly from your saved roadmap items and project builds in the database."
    >
      {error && (
        <div role="alert" className="mb-6 p-4 rounded-lg bg-rose-950/50 border border-rose-800 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading || !progress ? (
        <div className="space-y-4">
          <div className="h-28 rounded-xl bg-[#0B1220] border border-slate-800 animate-pulse" />
          <div className="h-64 rounded-xl bg-[#0B1220] border border-slate-800 animate-pulse" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Summary Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-5">
              <p className="text-xs text-slate-400">Roadmap Completion</p>
              <p className="text-3xl font-mono tabular-nums font-bold text-cyan-300 mt-1">
                {progress.roadmapCompletionPercent}%
              </p>
              <p className="text-xs font-mono tabular-nums text-slate-500 mt-1">
                {progress.completedRoadmapItems} of {progress.totalRoadmapItems} modules finished
              </p>
            </div>
            <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-5">
              <p className="text-xs text-slate-400">Completed Projects</p>
              <p className="text-3xl font-mono tabular-nums font-bold text-emerald-400 mt-1">
                {progress.completedProjectsCount}
              </p>
              <p className="text-xs font-mono tabular-nums text-slate-500 mt-1">
                {progress.inProgressProjectsCount} currently in progress
              </p>
            </div>
            <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-5">
              <p className="text-xs text-slate-400">Logged Activity Updates</p>
              <p className="text-3xl font-mono tabular-nums font-bold text-white mt-1">
                {progress.recentActivity.length}
              </p>
              <p className="text-xs text-slate-500 mt-1">Persisted milestones</p>
            </div>
          </div>

          {!roadmap ? (
            <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-8 text-center">
              <h2 className="text-lg font-bold text-white mb-2">No active roadmap to track yet</h2>
              <p className="text-sm text-slate-400 mb-5">
                Generate a personalized roadmap after your skill assessment to unlock stage-by-stage tracking.
              </p>
              <button
                type="button"
                onClick={() => navigate('/roadmap')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 cursor-pointer"
              >
                <span>Go to Roadmap</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Stage Progress & Activities */}
              <div className="lg:col-span-8 space-y-5">
                <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-6">
                  <h2 className="text-base font-semibold text-white mb-4">Stage Completion Breakdown</h2>
                  <div className="space-y-4">
                    {progress.stageBreakdown.map((stg) => (
                      <div key={stg.stageId}>
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="font-medium text-slate-200">{stg.title}</span>
                          <span className="font-mono tabular-nums text-slate-400">
                            {stg.completed}/{stg.total} ({stg.percent}%)
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-blue-500 transition-all"
                            style={{ width: `${stg.percent}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl bg-[#0B1220] border border-slate-800 overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-800">
                    <h2 className="text-base font-semibold text-white">Roadmap Activities Checklist</h2>
                  </div>
                  <div className="divide-y divide-slate-800/70">
                    {roadmap.stages.flatMap((stage) =>
                      stage.items.map((item) => {
                        const isDone = item.status === 'completed';
                        return (
                          <div
                            key={item.id}
                            className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-800/20"
                          >
                            <div className="min-w-0">
                              <p
                                className={`text-sm font-medium truncate ${
                                  isDone ? 'text-slate-400 line-through' : 'text-slate-100'
                                }`}
                              >
                                {item.title}
                              </p>
                              <p className="text-xs text-slate-500 font-mono tabular-nums">
                                Stage {stage.stageNumber} · {item.estimatedHours} hrs · {item.priority}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => toggleItem(item)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                                isDone
                                  ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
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
                                  <span>Complete</span>
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              {/* Completed Projects & Activity Feed */}
              <div className="lg:col-span-4 space-y-5">
                <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-6">
                  <h2 className="text-base font-semibold text-white mb-3">Completed Projects</h2>
                  {completedProjects.length === 0 ? (
                    <p className="text-xs text-slate-400 leading-relaxed">
                      No projects marked completed yet. Visit the Projects tab to log builds you finish.
                    </p>
                  ) : (
                    <ul className="space-y-3">
                      {completedProjects.map((p) => (
                        <li key={p.id} className="pb-3 border-b border-slate-800/70 last:border-b-0 last:pb-0">
                          <p className="text-sm font-medium text-white">{p.title}</p>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {p.difficulty} · {p.careerName}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-6">
                  <h2 className="text-base font-semibold text-white mb-3">Recent Activity</h2>
                  {progress.recentActivity.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Check off a roadmap module or start a project to begin logging progress history.
                    </p>
                  ) : (
                    <ul className="space-y-3">
                      {progress.recentActivity.map((act) => (
                        <li key={act.id} className="text-xs pb-2.5 border-b border-slate-800/70 last:border-b-0 last:pb-0">
                          <p className="text-slate-200 font-medium">{act.title}</p>
                          <p className="text-slate-500 mt-0.5 font-mono tabular-nums">
                            {act.status.replace('_', ' ')} · {act.updatedAt.slice(0, 16).replace('T', ' ')}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </WorkspaceLayout>
  );
};
