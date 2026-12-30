import React, { useEffect, useState } from 'react';
import { Check, Clock } from 'lucide-react';
import { api } from '../lib/api.ts';
import { useAuthRouter } from '../context/AuthContext.tsx';
import { WorkspaceLayout } from '../components/WorkspaceLayout.tsx';
import type { CareerTrack, ProjectRecommendation } from '../types/nexora.ts';

export const ProjectsPage: React.FC = () => {
  const { profile } = useAuthRouter();
  const [careers, setCareers] = useState<CareerTrack[]>([]);
  const [careerFilter, setCareerFilter] = useState<string>(profile?.selectedCareerId || 'all');
  const [projects, setProjects] = useState<ProjectRecommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.listCareers(false).then((res) => setCareers(res.careers)).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    api
      .listProjects(careerFilter)
      .then((res) => setProjects(res.projects))
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, [careerFilter]);

  const handleStatusChange = async (
    projectId: string,
    status: 'not_started' | 'in_progress' | 'completed'
  ) => {
    setUpdatingId(projectId);
    setError(null);
    try {
      const res = await api.updateProjectStatus(projectId, status);
      setProjects((prev) => prev.map((p) => (p.id === projectId ? res.project : p)));
    } catch (err) {
      setError((err as Error).message || 'Could not update project status.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <WorkspaceLayout
      title="Project Recommendations"
      subtitle="Structured practical engineering builds ranked against your active skill gaps. Track which projects you are building or have completed."
      actions={
        <select
          aria-label="Filter projects by career track"
          value={careerFilter}
          onChange={(e) => setCareerFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs sm:text-sm text-slate-100"
        >
          <option value="all">All Career Tracks</option>
          {careers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      }
    >
      {error && (
        <div role="alert" className="mb-6 p-4 rounded-lg bg-rose-950/50 border border-rose-800 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-56 rounded-xl bg-[#0B1220] border border-slate-800 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-5">
          {projects.map((proj) => (
            <article key={proj.id} className="rounded-xl bg-[#0B1220] border border-slate-800 p-6">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-4 border-b border-slate-800/80">
                <div className="max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mb-1.5">
                    <span className="text-cyan-400 font-medium">{proj.careerName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{proj.difficulty}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <Clock className="w-3 h-3" />
                      {proj.estimatedHours} hrs
                    </span>
                    {proj.matchedGapSkills.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-emerald-400 font-mono tabular-nums">
                          {proj.relevanceScore}% gap match
                        </span>
                      </>
                    )}
                  </div>
                  <h2 className="text-lg font-bold text-white">{proj.title}</h2>
                  <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">{proj.description}</p>
                  <p className="text-xs text-cyan-300/90 mt-2">{proj.recommendationReason}</p>
                </div>

                {/* Segmented Project Status Control */}
                <div className="flex items-center gap-1 p-1 bg-[#060B14] border border-slate-800 rounded-lg shrink-0 self-start">
                  {(
                    [
                      { value: 'not_started', label: 'Planned' },
                      { value: 'in_progress', label: 'Building' },
                      { value: 'completed', label: 'Completed' },
                    ] as const
                  ).map((opt) => {
                    const active = proj.status === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={updatingId === proj.id}
                        onClick={() => handleStatusChange(proj.id, opt.value)}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? opt.value === 'completed'
                              ? 'bg-emerald-600 text-white'
                              : opt.value === 'in_progress'
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-700 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {opt.value === 'completed' && active && (
                          <Check className="w-3 h-3 inline mr-1 -mt-0.5" />
                        )}
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-6 text-sm">
                <div className="lg:col-span-5 space-y-3">
                  <div>
                    <p className="text-xs font-medium text-slate-400 mb-1">Skills Practiced</p>
                    <p className="text-xs text-slate-200 leading-relaxed">{proj.skillsPracticed.join(' · ')}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-400 mb-1">Prerequisites</p>
                    <p className="text-xs text-slate-400">{proj.prerequisites.join(' · ')}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-400 mb-1">Expected Outcome</p>
                    <p className="text-xs text-slate-300 leading-relaxed">{proj.expectedOutcome}</p>
                  </div>
                </div>

                <div className="lg:col-span-7">
                  <p className="text-xs font-medium text-slate-400 mb-2">Suggested Development Stages</p>
                  <ol className="space-y-2 text-xs text-slate-300">
                    {proj.developmentStages.map((stg, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="font-mono tabular-nums text-cyan-400 shrink-0">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        <span>{stg}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </WorkspaceLayout>
  );
};
