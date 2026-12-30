import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { api } from '../lib/api.ts';
import { useAuthRouter } from '../context/AuthContext.tsx';
import { WorkspaceLayout } from '../components/WorkspaceLayout.tsx';
import type { DashboardSummary, RoadmapItem } from '../types/nexora.ts';

export const DashboardPage: React.FC = () => {
  const { navigate, setProfile } = useAuthRouter();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = () => {
    api
      .getDashboard()
      .then((res) => {
        setData(res);
        setProfile(res.profile);
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleCompleteTask = async (item: RoadmapItem) => {
    setBusyTaskId(item.id);
    try {
      await api.updateRoadmapItemStatus(item.id, 'completed');
      loadDashboard();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyTaskId(null);
    }
  };

  return (
    <WorkspaceLayout
      title="Dashboard"
      actions={
        <button
          type="button"
          onClick={() =>
            navigate(
              !data?.selectedCareer
                ? '/careers'
                : !data?.latestAssessment
                  ? '/assessment'
                  : !data?.activeRoadmap
                    ? '/roadmap'
                    : '/roadmap'
            )
          }
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 whitespace-nowrap cursor-pointer"
        >
          <span>
            {!data?.selectedCareer
              ? 'Select Career'
              : !data?.latestAssessment
                ? 'Take Assessment'
                : !data?.activeRoadmap
                  ? 'Generate Roadmap'
                  : 'Continue Roadmap'}
          </span>
          <ArrowRight className="w-4 h-4" />
        </button>
      }
    >
      {error && (
        <div role="alert" className="mb-6 p-4 rounded-lg bg-rose-950/50 border border-rose-800 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading || !data ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-28 rounded-xl bg-[#0B1220] border border-slate-800 animate-pulse" />
            ))}
          </div>
          <div className="h-64 rounded-xl bg-[#0B1220] border border-slate-800 animate-pulse" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Welcome Header */}
          <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <p className="text-xs text-cyan-400 mb-1">
                {data.profile.academicYear}
                {data.profile.department ? ` · ${data.profile.department}` : ''}
                {data.profile.college ? ` · ${data.profile.college}` : ''}
              </p>
              <h2 className="text-2xl font-bold text-white tracking-tight">
                Welcome back, {data.profile.fullName || 'Student'}
              </h2>
              <p className="text-sm text-slate-400 mt-1">
                {data.selectedCareer
                  ? `Active Career Track: ${data.selectedCareer.name} · Study Pace: ${data.profile.weeklyHours} hrs/week`
                  : 'Choose a target engineering career track to start your personalized learning path.'}
              </p>
            </div>
            {data.profile.completionPercent < 100 && (
              <button
                type="button"
                onClick={() => navigate('/profile')}
                className="px-4 py-2 rounded-lg text-xs font-medium text-slate-200 border border-slate-700 hover:border-slate-500 whitespace-nowrap self-start md:self-center cursor-pointer"
              >
                Complete Profile ({data.profile.completionPercent}%)
              </button>
            )}
          </div>

          {/* Real DB-Driven KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-4 sm:p-5">
              <p className="text-xs text-slate-400">Profile Completion</p>
              <p className="text-xl sm:text-3xl font-mono tabular-nums font-bold text-white mt-1">
                {data.profile.completionPercent}%
              </p>
              <p className="text-xs text-slate-500 mt-1 truncate">
                {data.selectedCareer ? data.selectedCareer.name : 'No track chosen'}
              </p>
            </div>

            <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-4 sm:p-5">
              <p className="text-xs text-slate-400">Skills Assessed</p>
              <p className="text-xl sm:text-3xl font-mono tabular-nums font-bold text-cyan-300 mt-1">
                {data.latestAssessment ? data.latestAssessment.skills.length : 0}
              </p>
              <p className="text-xs font-mono tabular-nums text-slate-500 mt-1">
                {data.gapAnalysis ? `${data.gapAnalysis.readinessPercent}% readiness` : 'Assessment pending'}
              </p>
            </div>

            <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-4 sm:p-5">
              <p className="text-xs text-slate-400">Roadmap Progress</p>
              <p className="text-xl sm:text-3xl font-mono tabular-nums font-bold text-emerald-400 mt-1">
                {data.progress.roadmapCompletionPercent}%
              </p>
              <p className="text-xs font-mono tabular-nums text-slate-500 mt-1">
                {data.progress.completedRoadmapItems}/{data.progress.totalRoadmapItems} tasks completed
              </p>
            </div>

            <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-4 sm:p-5">
              <p className="text-xs text-slate-400">Projects Built</p>
              <p className="text-xl sm:text-3xl font-mono tabular-nums font-bold text-white mt-1">
                {data.progress.completedProjectsCount}
              </p>
              <p className="text-xs font-mono tabular-nums text-slate-500 mt-1">
                {data.progress.inProgressProjectsCount} in progress
              </p>
            </div>
          </div>

          {/* AI Agents Hub Quick Launchers */}
          <section className="rounded-xl bg-[#0B1220] border border-slate-800 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-white">AI Agents Hub</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Discover verified online courses &amp; GitHub projects, drill weak skills, or plan your week.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
              {[
                { label: 'Course Scout', path: '/agents?agent=scout' },
                { label: 'Quiz Tutor', path: '/agents?agent=tutor' },
                { label: 'Interview Coach', path: '/agents?agent=interview' },
                { label: 'Study Scheduler', path: '/agents?agent=scheduler' },
                { label: 'Code Reviewer', path: '/agents?agent=reviewer' },
                { label: 'Resume Critique', path: '/agents?agent=resume' },
              ].map((link) => (
                <button
                  key={link.path}
                  type="button"
                  onClick={() => navigate(link.path)}
                  className="px-3 py-2 sm:py-1.5 rounded-lg text-xs font-medium text-cyan-300 bg-[#060B14] border border-slate-700 hover:border-cyan-500/50 hover:text-white transition-colors text-center cursor-pointer"
                >
                  {link.label}
                </button>
              ))}
            </div>
          </section>

          {/* Main 2-column Workspace Overview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: Upcoming Tasks + Current Roadmap */}
            <div className="lg:col-span-7 space-y-6">
              <section className="rounded-xl bg-[#0B1220] border border-slate-800 p-6">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <h3 className="text-base font-semibold text-white">Upcoming Learning Tasks</h3>
                  <button
                    type="button"
                    onClick={() => navigate('/roadmap')}
                    className="text-xs font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer"
                  >
                    Open full roadmap
                  </button>
                </div>

                {!data.activeRoadmap ? (
                  <div className="py-6 text-center border-t border-slate-800/80">
                    <p className="text-sm text-slate-300 mb-2">No active roadmap generated yet.</p>
                    <p className="text-xs text-slate-400 mb-4">
                      {data.latestAssessment
                        ? 'Your skill assessment is ready—generate your prerequisite-ordered roadmap now.'
                        : 'Select a target career and complete your baseline skill assessment to generate tasks.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate(data.latestAssessment ? '/roadmap' : '/assessment')}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 cursor-pointer"
                    >
                      <span>{data.latestAssessment ? 'Generate Roadmap' : 'Start Skill Assessment'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : data.upcomingTasks.length === 0 ? (
                  <div className="py-5 border-t border-slate-800/80 text-sm text-emerald-300">
                    All roadmap tasks are complete. Re-assess your skills or pick a new engineering project to level up.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-800/80 border-t border-slate-800/80">
                    {data.upcomingTasks.map((task) => (
                      <div key={task.id} className="py-3.5 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-100 truncate">{task.title}</p>
                          <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
                            {task.skillName} · {task.estimatedHours} hrs · {task.priority} priority
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={busyTaskId === task.id}
                          onClick={() => handleCompleteTask(task)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-emerald-300 bg-emerald-600/15 border border-emerald-500/30 hover:bg-emerald-600/25 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Done</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Completed Tasks Recap */}
              <section className="rounded-xl bg-[#0B1220] border border-slate-800 p-6">
                <div className="flex items-center justify-between gap-3 mb-3">
                  <h3 className="text-base font-semibold text-white">Completed Milestones</h3>
                  <button
                    type="button"
                    onClick={() => navigate('/progress')}
                    className="text-xs font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer"
                  >
                    View progress log
                  </button>
                </div>
                {data.completedTasks.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Completed roadmap modules will appear here as you mark tasks finished.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-800/70">
                    {data.completedTasks.slice(0, 4).map((t) => (
                      <li key={t.id} className="py-2.5 flex items-center justify-between text-xs">
                        <span className="text-slate-200 truncate pr-4">{t.title}</span>
                        <span className="text-emerald-400 font-mono tabular-nums shrink-0">Completed</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            {/* Right Column: Skill-Gap Overview + Recommended Projects */}
            <div className="lg:col-span-5 space-y-6">
              <section className="rounded-xl bg-[#0B1220] border border-slate-800 p-6">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <h3 className="text-base font-semibold text-white">Top Skill Gaps</h3>
                  <button
                    type="button"
                    onClick={() => navigate('/gap-analysis')}
                    className="text-xs font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer"
                  >
                    Full analysis
                  </button>
                </div>

                {!data.gapAnalysis ? (
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Complete your skill assessment to inspect priority-ranked proficiency gaps.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {data.gapAnalysis.gaps
                      .filter((g) => g.gap > 0)
                      .slice(0, 5)
                      .map((g) => (
                        <div
                          key={g.skillId}
                          className="pb-3 border-b border-slate-800/70 last:border-b-0 last:pb-0 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-100 truncate">{g.skillName}</p>
                            <p className="text-xs text-slate-400 font-mono tabular-nums">
                              Lvl {g.currentLevel} → Lvl {g.requiredLevel} (Gap {g.gap})
                            </p>
                          </div>
                          <span
                            className={`text-xs font-semibold shrink-0 ${
                              g.priority === 'Critical'
                                ? 'text-rose-400'
                                : g.priority === 'High'
                                  ? 'text-amber-300'
                                  : 'text-cyan-300'
                            }`}
                          >
                            {g.priority}
                          </span>
                        </div>
                      ))}
                    {data.gapAnalysis.skillsWithGaps === 0 && (
                      <p className="text-xs text-emerald-400">
                        You meet all baseline skill targets for {data.gapAnalysis.careerName}.
                      </p>
                    )}
                  </div>
                )}
              </section>

              <section className="rounded-xl bg-[#0B1220] border border-slate-800 p-6">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <h3 className="text-base font-semibold text-white">Recommended Projects</h3>
                  <button
                    type="button"
                    onClick={() => navigate('/projects')}
                    className="text-xs font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer"
                  >
                    Explore all
                  </button>
                </div>

                {data.recommendedProjects.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Select a career track to view tailored hands-on projects.
                  </p>
                ) : (
                  <div className="space-y-3.5">
                    {data.recommendedProjects.slice(0, 3).map((proj) => (
                      <div
                        key={proj.id}
                        className="pb-3.5 border-b border-slate-800/70 last:border-b-0 last:pb-0"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-400 mb-0.5">
                          <span>
                            {proj.difficulty} · {proj.estimatedHours} hrs
                          </span>
                          <span className="font-mono tabular-nums text-cyan-400">{proj.status.replace('_', ' ')}</span>
                        </div>
                        <p className="text-sm font-semibold text-white">{proj.title}</p>
                        <p className="text-xs text-slate-400 mt-1 line-clamp-2">{proj.recommendationReason}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      )}
    </WorkspaceLayout>
  );
};
