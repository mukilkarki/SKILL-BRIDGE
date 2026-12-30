import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, Info } from 'lucide-react';
import { api } from '../lib/api.ts';
import { useAuthRouter } from '../context/AuthContext.tsx';
import { WorkspaceLayout } from '../components/WorkspaceLayout.tsx';
import type { CareerTrack, ProficiencyLevel, StudentSkillEntry } from '../types/nexora.ts';

interface SkillRatingState {
  proficiency: ProficiencyLevel;
  neverPracticed: boolean;
  evidence: string;
  touched: boolean;
}

const LEVELS: { value: ProficiencyLevel; label: string; short: string }[] = [
  { value: 0, label: 'Never Practiced', short: '0 · None' },
  { value: 1, label: 'Beginner', short: '1 · Beginner' },
  { value: 2, label: 'Intermediate', short: '2 · Intermediate' },
  { value: 3, label: 'Advanced', short: '3 · Advanced' },
];

export const AssessmentPage: React.FC = () => {
  const { profile, setProfile, navigate } = useAuthRouter();
  const [careers, setCareers] = useState<CareerTrack[]>([]);
  const [selectedCareerId, setSelectedCareerId] = useState<string>(profile?.selectedCareerId ?? '');
  const [ratings, setRatings] = useState<Record<string, SkillRatingState>>({});
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completedAt, setCompletedAt] = useState<string | null>(null);

  useEffect(() => {
    api
      .listCareers(true)
      .then((res) => {
        setCareers(res.careers);
        const initialId = profile?.selectedCareerId || res.careers[0]?.id || '';
        setSelectedCareerId(initialId);
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, []);

  const activeCareer = careers.find((c) => c.id === selectedCareerId) ?? null;

  useEffect(() => {
    if (!activeCareer || !activeCareer.skills) return;

    let cancelled = false;
    api
      .getLatestAssessment(activeCareer.id)
      .then((res) => {
        if (cancelled) return;
        const prevMap = new Map((res.assessment?.skills ?? []).map((s) => [s.skillId, s]));
        const nextRatings: Record<string, SkillRatingState> = {};

        for (const skill of activeCareer.skills!) {
          const prev = prevMap.get(skill.skillId);
          nextRatings[skill.skillId] = prev
            ? {
                proficiency: prev.neverPracticed ? 0 : prev.proficiency,
                neverPracticed: prev.neverPracticed,
                evidence: prev.evidence || '',
                touched: true,
              }
            : {
                proficiency: 0,
                neverPracticed: true,
                evidence: '',
                touched: false,
              };
        }

        setRatings(nextRatings);
        setNotes(res.assessment?.notes ?? '');
        setCompletedAt(res.assessment?.updatedAt ?? null);
      })
      .catch(() => {
        // Initialize fresh defaults
        const fresh: Record<string, SkillRatingState> = {};
        for (const skill of activeCareer.skills!) {
          fresh[skill.skillId] = {
            proficiency: 0,
            neverPracticed: true,
            evidence: '',
            touched: false,
          };
        }
        setRatings(fresh);
      });

    return () => {
      cancelled = true;
    };
  }, [activeCareer?.id]);

  const setSkillLevel = (skillId: string, level: ProficiencyLevel) => {
    setRatings((prev) => ({
      ...prev,
      [skillId]: {
        ...(prev[skillId] ?? { evidence: '' }),
        proficiency: level,
        neverPracticed: level === 0,
        touched: true,
      },
    }));
  };

  const setSkillEvidence = (skillId: string, evidence: string) => {
    setRatings((prev) => ({
      ...prev,
      [skillId]: {
        ...(prev[skillId] ?? { proficiency: 0, neverPracticed: true }),
        evidence,
        touched: true,
      },
    }));
  };

  const totalSkills = activeCareer?.skills?.length ?? 0;
  const ratedCount = Object.values(ratings).filter((r) => r.touched).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCareer || !activeCareer.skills) return;
    setError(null);
    setSubmitting(true);

    try {
      const payloadSkills: StudentSkillEntry[] = activeCareer.skills.map((s) => {
        const state = ratings[s.skillId] ?? { proficiency: 0, neverPracticed: true, evidence: '' };
        return {
          skillId: s.skillId,
          proficiency: state.neverPracticed ? 0 : state.proficiency,
          neverPracticed: state.neverPracticed,
          evidence: state.evidence.trim(),
        };
      });

      const res = await api.submitAssessment({
        careerId: activeCareer.id,
        notes: notes.trim(),
        skills: payloadSkills,
      });

      setCompletedAt(res.assessment.updatedAt);
      if (profile && profile.selectedCareerId !== activeCareer.id) {
        const profRes = await api.getProfile();
        setProfile(profRes.profile);
      }
      navigate('/gap-analysis');
    } catch (err) {
      setError((err as Error).message || 'Could not save assessment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <WorkspaceLayout
      title="Skill Assessment"
      subtitle="Rate your current comfort level across every required competency in your target career. You can revisit and update your ratings as you learn."
      actions={
        <div className="flex items-center gap-3">
          <select
            aria-label="Select career track to assess"
            value={selectedCareerId}
            onChange={(e) => setSelectedCareerId(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs sm:text-sm text-slate-100"
          >
            {careers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      }
    >
      {/* Explicit Self-Assessment Transparency Notice */}
      <div className="mb-6 p-4 rounded-xl bg-[#0B1220] border border-slate-800 flex items-start gap-3">
        <Info className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
        <div className="text-sm text-slate-300 leading-relaxed">
          <span className="font-semibold text-white">Self-Assessment Notice: </span>
          These ratings are student self-assessments used to compute your personalized learning path, not verified
          industry certifications. Be honest about skills you have never practiced (0) so prerequisites are sequenced
          safely.
          <span className="block text-xs text-slate-400 mt-1 font-mono tabular-nums">
            Scale: 0 = Never Practiced · 1 = Beginner · 2 = Intermediate · 3 = Advanced
          </span>
        </div>
      </div>

      {error && (
        <div role="alert" className="mb-6 p-4 rounded-lg bg-rose-950/50 border border-rose-800 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading || !activeCareer || !activeCareer.skills ? (
        <div className="space-y-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 rounded-xl bg-[#0B1220] border border-slate-800 animate-pulse" />
          ))}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3 px-4 rounded-lg bg-[#0B1220] border border-slate-800 text-xs text-slate-400">
            <span>
              Assessing <strong className="text-white">{activeCareer.name}</strong> ({totalSkills} structured skills)
            </span>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums">
              <span className="text-cyan-300">
                {ratedCount}/{totalSkills} reviewed
              </span>
              {completedAt && (
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  Previous saved assessment loaded
                </span>
              )}
            </div>
          </div>

          {activeCareer.skills.map((skill, idx) => {
            const state = ratings[skill.skillId] ?? {
              proficiency: 0,
              neverPracticed: true,
              evidence: '',
              touched: false,
            };

            return (
              <div
                key={skill.skillId}
                className="rounded-xl bg-[#0B1220] border border-slate-800 p-4 sm:p-5"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="max-w-xl">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mb-1">
                      <span className="font-mono tabular-nums text-cyan-400">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <span>{skill.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        Career target: Level {skill.recommendedProficiency}/3
                      </span>
                    </div>
                    <h2 className="text-base font-semibold text-white">{skill.name}</h2>
                    <p className="text-sm text-slate-400 mt-1">{skill.description}</p>
                    {skill.prerequisites.length > 0 && (
                      <p className="text-xs text-slate-500 mt-1.5">
                        Prerequisites: {skill.prerequisites.map((p) => p.name).join(', ')}
                      </p>
                    )}
                  </div>

                  {/* Interactive Segmented Proficiency Selector */}
                  <div
                    className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-[#060B14] border border-slate-800 rounded-lg shrink-0"
                    role="radiogroup"
                    aria-label={`Proficiency for ${skill.name}`}
                  >
                    {LEVELS.map((lvl) => {
                      const active = state.proficiency === lvl.value;
                      return (
                        <button
                          key={lvl.value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setSkillLevel(skill.skillId, lvl.value)}
                          className={`px-3 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? lvl.value === 0
                                ? 'bg-slate-700 text-white'
                                : 'bg-blue-600 text-white'
                              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                          }`}
                        >
                          {lvl.short}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Evidence / project notes */}
                <div className="mt-4 pt-3 border-t border-slate-800/70">
                  <label
                    htmlFor={`evidence-${skill.skillId}`}
                    className="block text-xs font-medium text-slate-400 mb-1.5"
                  >
                    Project or coursework evidence (optional)
                  </label>
                  <input
                    id={`evidence-${skill.skillId}`}
                    type="text"
                    value={state.evidence}
                    onChange={(e) => setSkillEvidence(skill.skillId, e.target.value)}
                    placeholder="e.g. Built a semester lab project, completed CS50 problem sets, or wrote a GitHub repo..."
                    className="w-full px-3 py-2 rounded-lg bg-[#060B14] border border-slate-800 text-xs sm:text-sm text-slate-200 placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              </div>
            );
          })}

          <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-5">
            <label htmlFor="assessment-notes" className="block text-sm font-medium text-slate-200 mb-1.5">
              Overall assessment notes (optional)
            </label>
            <textarea
              id="assessment-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Note any upcoming exams, project deadlines, or topics you want to prioritize this semester."
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100"
            />

            <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
              <p className="text-xs text-slate-400">
                Submitting saves your self-assessment to the database and immediately computes your Skill-Gap Analysis.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                <span>{submitting ? 'Saving Assessment...' : 'Save & Analyze Skill Gaps'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </form>
      )}
    </WorkspaceLayout>
  );
};
