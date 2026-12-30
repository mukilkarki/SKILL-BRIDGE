import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { api } from '../lib/api.ts';
import { useAuthRouter } from '../context/AuthContext.tsx';
import { CareerVisual } from '../components/CareerSchematics.tsx';
import type { AcademicYear, CareerTrack, LearningStyle } from '../types/nexora.ts';

const ACADEMIC_YEARS: AcademicYear[] = [
  'First Year',
  'Second Year',
  'Third Year',
  'Fourth Year',
  'Graduate / Other',
];

const LEARNING_STYLES: { value: LearningStyle; label: string; desc: string }[] = [
  {
    value: 'hands-on-projects',
    label: 'Hands-on projects',
    desc: 'Learn concepts quickly by building working prototypes and mini-assignments.',
  },
  {
    value: 'documentation-first',
    label: 'Documentation-first',
    desc: 'Read official technical docs and specifications before coding.',
  },
  {
    value: 'video-and-visual',
    label: 'Visual & video walkthroughs',
    desc: 'Build mental models through diagrams and guided lectures first.',
  },
  {
    value: 'structured-courses',
    label: 'Structured courses',
    desc: 'Follow sequenced university-style modules and weekly drills.',
  },
  {
    value: 'mixed',
    label: 'Balanced mix',
    desc: 'Combine official docs, exercises, and applied builds.',
  },
];

export const OnboardingPage: React.FC = () => {
  const { profile, setProfile, navigate } = useAuthRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [careers, setCareers] = useState<CareerTrack[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [college, setCollege] = useState(profile?.college ?? '');
  const [department, setDepartment] = useState(profile?.department ?? '');
  const [academicYear, setAcademicYear] = useState<AcademicYear>(profile?.academicYear ?? 'First Year');
  const [interestsText, setInterestsText] = useState((profile?.interests ?? []).join(', '));
  const [existingSkillsText, setExistingSkillsText] = useState((profile?.existingSkills ?? []).join(', '));
  const [careerGoal, setCareerGoal] = useState(profile?.careerGoal ?? '');
  const [learningStyle, setLearningStyle] = useState<LearningStyle>(
    profile?.learningStyle ?? 'hands-on-projects'
  );
  const [weeklyHours, setWeeklyHours] = useState<number>(profile?.weeklyHours ?? 10);
  const [selectedCareerId, setSelectedCareerId] = useState<string>(profile?.selectedCareerId ?? '');

  useEffect(() => {
    api
      .listCareers(false)
      .then((res) => {
        setCareers(res.careers);
        if (!selectedCareerId && res.careers.length > 0) {
          setSelectedCareerId(res.careers[0].id);
        }
      })
      .catch(() => setError('Failed to load career tracks.'));
  }, []);

  const parseCsv = (raw: string) =>
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const handleNext = () => {
    setError(null);
    if (step === 1) {
      if (fullName.trim().length < 2) {
        setError('Please enter your full name.');
        return;
      }
      if (college.trim().length < 2 || department.trim().length < 2) {
        setError('Please enter your college and department so we can personalize your workspace.');
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (weeklyHours < 1 || weeklyHours > 60) {
        setError('Weekly study time must be between 1 and 60 hours.');
        return;
      }
      setStep(3);
    }
  };

  const handleFinish = async (destination: '/assessment' | '/dashboard') => {
    setError(null);
    if (!selectedCareerId) {
      setError('Please choose a target career track to continue.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.updateProfile({
        fullName: fullName.trim(),
        college: college.trim(),
        department: department.trim(),
        academicYear,
        interests: parseCsv(interestsText),
        existingSkills: parseCsv(existingSkillsText),
        careerGoal: careerGoal.trim() || `Prepare for a career as a ${careers.find((c) => c.id === selectedCareerId)?.name ?? 'Software Engineer'}`,
        learningStyle,
        weeklyHours,
        selectedCareerId,
        onboardingCompleted: true,
      });
      setProfile(res.profile);
      navigate(destination, true);
    } catch (err) {
      setError((err as Error).message || 'Could not save onboarding profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#060B14] text-slate-100 py-10 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <span className="text-base font-bold tracking-tight text-white">SKILL BRIDGE</span>
          <span className="text-xs font-mono tabular-nums text-slate-400">Step {step} of 3</span>
        </div>

        {/* Progress step bar */}
        <div className="grid grid-cols-3 gap-2 mb-8">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className={`h-1.5 rounded-full transition-colors ${
                s <= step ? 'bg-blue-500' : 'bg-slate-800'
              }`}
            />
          ))}
        </div>

        <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-6 sm:p-8">
          {error && (
            <div
              role="alert"
              className="mb-6 p-3.5 rounded-lg bg-rose-950/50 border border-rose-800 text-sm text-rose-200"
            >
              {error}
            </div>
          )}

          {step === 1 && (
            <div>
              <p className="text-xs text-cyan-400 mb-1">Step 01 · Academic Profile</p>
              <h1 className="text-2xl font-bold text-white mb-2">Tell us about your academic background</h1>
              <p className="text-sm text-slate-400 mb-6">
                SKILL BRIDGE tailors explanations and milestone pacing for first-year and undergraduate students.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="ob-name" className="block text-sm font-medium text-slate-200 mb-1.5">
                    Full name
                  </label>
                  <input
                    id="ob-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Rohan Kulkarni"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100"
                  />
                </div>

                <div>
                  <label htmlFor="ob-college" className="block text-sm font-medium text-slate-200 mb-1.5">
                    College / University
                  </label>
                  <input
                    id="ob-college"
                    type="text"
                    value={college}
                    onChange={(e) => setCollege(e.target.value)}
                    placeholder="e.g. National Institute of Technology"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100"
                  />
                </div>

                <div>
                  <label htmlFor="ob-dept" className="block text-sm font-medium text-slate-200 mb-1.5">
                    Department / Major
                  </label>
                  <input
                    id="ob-dept"
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="e.g. Computer Science / ECE"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="ob-year" className="block text-sm font-medium text-slate-200 mb-1.5">
                    Current academic year
                  </label>
                  <select
                    id="ob-year"
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value as AcademicYear)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100"
                  >
                    {ACADEMIC_YEARS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <p className="text-xs text-cyan-400 mb-1">Step 02 · Study Capacity &amp; Preferences</p>
              <h1 className="text-2xl font-bold text-white mb-2">Configure your weekly learning pace</h1>
              <p className="text-sm text-slate-400 mb-6">
                Your available weekly hours directly determine stage duration calculations in your roadmap.
              </p>

              <div className="space-y-5">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="ob-hours" className="text-sm font-medium text-slate-200">
                      Available weekly learning time
                    </label>
                    <span className="text-sm font-mono tabular-nums font-semibold text-cyan-300">
                      {weeklyHours} hrs / week
                    </span>
                  </div>
                  <input
                    id="ob-hours"
                    type="range"
                    min={2}
                    max={35}
                    value={weeklyHours}
                    onChange={(e) => setWeeklyHours(Number(e.target.value))}
                    className="w-full accent-blue-500"
                  />
                  <div className="flex justify-between text-xs text-slate-500 font-mono tabular-nums mt-1">
                    <span>2 hrs</span>
                    <span>15 hrs</span>
                    <span>35 hrs</span>
                  </div>
                </div>

                <div>
                  <p className="text-sm font-medium text-slate-200 mb-2">Preferred learning style</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {LEARNING_STYLES.map((style) => (
                      <button
                        key={style.value}
                        type="button"
                        onClick={() => setLearningStyle(style.value)}
                        className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                          learningStyle === style.value
                            ? 'bg-blue-600/15 border-blue-500 text-white'
                            : 'bg-[#060B14] border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <p className="text-sm font-semibold">{style.label}</p>
                        <p className="text-xs text-slate-400 mt-1">{style.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="ob-interests" className="block text-sm font-medium text-slate-200 mb-1.5">
                      Technical interests (comma-separated)
                    </label>
                    <input
                      id="ob-interests"
                      type="text"
                      value={interestsText}
                      onChange={(e) => setInterestsText(e.target.value)}
                      placeholder="Web apps, Robotics, LLMs"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100"
                    />
                  </div>
                  <div>
                    <label htmlFor="ob-existing" className="block text-sm font-medium text-slate-200 mb-1.5">
                      Existing technical skills (optional)
                    </label>
                    <input
                      id="ob-existing"
                      type="text"
                      value={existingSkillsText}
                      onChange={(e) => setExistingSkillsText(e.target.value)}
                      placeholder="HTML, Python basics, C"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="ob-goal" className="block text-sm font-medium text-slate-200 mb-1.5">
                    Personal career goal
                  </label>
                  <textarea
                    id="ob-goal"
                    rows={2}
                    value={careerGoal}
                    onChange={(e) => setCareerGoal(e.target.value)}
                    placeholder="e.g. Land a software engineering internship by sophomore summer."
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100"
                  />
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div>
              <p className="text-xs text-cyan-400 mb-1">Step 03 · Target Career Track</p>
              <h1 className="text-2xl font-bold text-white mb-2">Choose your primary engineering path</h1>
              <p className="text-sm text-slate-400 mb-6">
                You can switch or compare tracks at any time without losing previous skill assessments.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {careers.map((career) => {
                  const selected = selectedCareerId === career.id;
                  return (
                    <button
                      key={career.id}
                      type="button"
                      onClick={() => setSelectedCareerId(career.id)}
                      className={`text-left rounded-xl p-4 border transition-colors flex flex-col justify-between cursor-pointer ${
                        selected
                          ? 'bg-blue-600/15 border-blue-500'
                          : 'bg-[#060B14] border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div>
                        <div className="mb-3 rounded-md overflow-hidden border border-slate-800">
                          <CareerVisual iconKey={career.iconKey} className="w-full h-24" />
                        </div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <h3 className="text-sm font-semibold text-white">{career.name}</h3>
                          {selected && <Check className="w-4 h-4 text-cyan-400 shrink-0" />}
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed mb-3">{career.tagline}</p>
                      </div>
                      <p className="text-xs font-mono tabular-nums text-slate-400">
                        {career.skillCount} skills · ~{career.avgDurationWeeks} wks
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-8 pt-6 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-slate-300 border border-slate-700 hover:border-slate-500 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="text-sm text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                Skip to dashboard
              </button>
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 cursor-pointer"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <div className="flex flex-col sm:flex-row w-full sm:w-auto gap-2.5 sm:gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleFinish('/dashboard')}
                  className="w-full sm:w-auto justify-center px-4 py-2.5 rounded-lg text-sm font-medium text-slate-200 border border-slate-700 hover:border-slate-500 disabled:opacity-60 cursor-pointer"
                >
                  Save &amp; Go to Dashboard
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleFinish('/assessment')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
                >
                  <span>{saving ? 'Saving...' : 'Save & Start Skill Assessment'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
