import React, { useEffect, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { api } from '../lib/api.ts';
import { useAuthRouter } from '../context/AuthContext.tsx';
import { WorkspaceLayout } from '../components/WorkspaceLayout.tsx';
import { CareerVisual } from '../components/CareerSchematics.tsx';
import type { CareerTrack } from '../types/nexora.ts';

export const CareersPage: React.FC = () => {
  const { profile, setProfile, navigate } = useAuthRouter();
  const [careers, setCareers] = useState<CareerTrack[]>([]);
  const [loading, setLoading] = useState(true);
  const [inspectId, setInspectId] = useState<string>('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .listCareers(true)
      .then((res) => {
        setCareers(res.careers);
        setInspectId(profile?.selectedCareerId || res.careers[0]?.id || '');
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, []);

  const handleSelectCareer = async (careerId: string, goToAssessment = false) => {
    setSavingId(careerId);
    setError(null);
    try {
      const res = await api.updateProfile({ selectedCareerId: careerId });
      setProfile(res.profile);
      setInspectId(careerId);
      if (goToAssessment) {
        navigate('/assessment');
      }
    } catch (err) {
      setError((err as Error).message || 'Unable to update career selection.');
    } finally {
      setSavingId(null);
    }
  };

  const inspectedCareer = careers.find((c) => c.id === inspectId) ?? careers[0] ?? null;

  return (
    <WorkspaceLayout
      title="Career Tracks"
      subtitle="Compare structured engineering skill blueprints, inspect prerequisite dependencies, and choose your active target career."
    >
      {error && (
        <div role="alert" className="mb-6 p-4 rounded-lg bg-rose-950/50 border border-rose-800 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-72 rounded-xl bg-[#0B1220] border border-slate-800 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          {/* Track Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {careers.map((career) => {
              const isSelected = profile?.selectedCareerId === career.id;
              const isInspecting = inspectedCareer?.id === career.id;
              return (
                <div
                  key={career.id}
                  className={`rounded-xl bg-[#0B1220] border p-5 flex flex-col justify-between transition-colors ${
                    isSelected
                      ? 'border-blue-500'
                      : isInspecting
                        ? 'border-cyan-500/60'
                        : 'border-slate-800'
                  }`}
                >
                  <div>
                    <div className="mb-4 rounded-lg overflow-hidden border border-slate-800">
                      <CareerVisual iconKey={career.iconKey} className="w-full h-32" />
                    </div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <p className="text-xs font-mono tabular-nums text-slate-400">
                        {career.skillCount} skills · ~{career.avgDurationWeeks} weeks
                      </p>
                      {isSelected && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-cyan-300">
                          <Check className="w-3.5 h-3.5" />
                          Active target
                        </span>
                      )}
                    </div>
                    <h2 className="text-lg font-semibold text-white mb-2">{career.name}</h2>
                    <p className="text-sm text-slate-400 leading-relaxed mb-4">{career.description}</p>
                  </div>

                  <div className="pt-4 border-t border-slate-800/80 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setInspectId(career.id)}
                      className="flex-1 py-2 px-3 rounded-lg text-xs font-medium text-slate-200 border border-slate-700 hover:border-slate-500 cursor-pointer"
                    >
                      Inspect Skills
                    </button>
                    <button
                      type="button"
                      disabled={savingId === career.id}
                      onClick={() => handleSelectCareer(career.id, false)}
                      className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-slate-800 text-cyan-300 hover:bg-slate-700'
                          : 'bg-blue-600 text-white hover:bg-blue-500'
                      }`}
                    >
                      {savingId === career.id ? 'Saving...' : isSelected ? 'Selected' : 'Set as Target'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Inspected Career Skill Matrix */}
          {inspectedCareer && inspectedCareer.skills && (
            <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-800">
                <div>
                  <p className="text-xs text-cyan-400 mb-1">Structured Career Knowledge System</p>
                  <h3 className="text-xl font-bold text-white">{inspectedCareer.name} — Required Skill Graph</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Target audience: {inspectedCareer.targetAudience}. Requirements are stored in structured database
                    tables and never invented by the AI.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleSelectCareer(inspectedCareer.id, true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Assess Skills for This Track</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-xs text-slate-400">
                      <th className="py-3 pr-4 font-medium">Stage</th>
                      <th className="py-3 pr-4 font-medium">Skill</th>
                      <th className="py-3 pr-4 font-medium">Category</th>
                      <th className="py-3 pr-4 font-medium">Prerequisites</th>
                      <th className="py-3 pr-4 font-medium text-right">Target Level</th>
                      <th className="py-3 font-medium text-right">Weight</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 text-sm">
                    {inspectedCareer.skills.map((skill) => (
                      <tr key={skill.skillId} className="hover:bg-slate-800/30 align-top">
                        <td className="py-3.5 pr-4 font-mono tabular-nums text-xs text-cyan-400 whitespace-nowrap">
                          Stage {skill.stageOrder}
                        </td>
                        <td className="py-3.5 pr-4 min-w-[200px]">
                          <p className="font-medium text-white">{skill.name}</p>
                          <p className="text-xs text-slate-400 mt-0.5">{skill.description}</p>
                        </td>
                        <td className="py-3.5 pr-4 text-xs text-slate-300 whitespace-nowrap">{skill.category}</td>
                        <td className="py-3.5 pr-4 text-xs text-slate-400 min-w-[160px]">
                          {skill.prerequisites.length > 0
                            ? skill.prerequisites.map((p) => p.name).join(', ')
                            : 'None (entry point)'}
                        </td>
                        <td className="py-3.5 pr-4 text-right font-mono tabular-nums text-xs text-slate-200 whitespace-nowrap">
                          {skill.recommendedProficiency === 3
                            ? 'Advanced (3)'
                            : skill.recommendedProficiency === 2
                              ? 'Intermediate (2)'
                              : 'Beginner (1)'}
                        </td>
                        <td className="py-3.5 text-right font-mono tabular-nums text-xs text-slate-400 whitespace-nowrap">
                          {skill.priorityWeight}/10
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </WorkspaceLayout>
  );
};
