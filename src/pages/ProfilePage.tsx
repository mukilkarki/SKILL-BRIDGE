import React, { useEffect, useState } from 'react';
import { Check, Save } from 'lucide-react';
import { api } from '../lib/api.ts';
import { useAuthRouter } from '../context/AuthContext.tsx';
import { WorkspaceLayout } from '../components/WorkspaceLayout.tsx';
import type { AcademicYear, CareerTrack, LearningStyle } from '../types/nexora.ts';

const ACADEMIC_YEARS: AcademicYear[] = [
  'First Year',
  'Second Year',
  'Third Year',
  'Fourth Year',
  'Graduate / Other',
];

const LEARNING_STYLE_OPTIONS: { value: LearningStyle; label: string }[] = [
  { value: 'hands-on-projects', label: 'Hands-on projects' },
  { value: 'documentation-first', label: 'Documentation-first' },
  { value: 'video-and-visual', label: 'Video & visual walkthroughs' },
  { value: 'structured-courses', label: 'Structured courses' },
  { value: 'mixed', label: 'Balanced mix' },
];

export const ProfilePage: React.FC = () => {
  const { profile, setProfile } = useAuthRouter();
  const [careers, setCareers] = useState<CareerTrack[]>([]);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [college, setCollege] = useState(profile?.college ?? '');
  const [department, setDepartment] = useState(profile?.department ?? '');
  const [academicYear, setAcademicYear] = useState<AcademicYear>(profile?.academicYear ?? 'First Year');
  const [interestsText, setInterestsText] = useState((profile?.interests ?? []).join(', '));
  const [careerGoal, setCareerGoal] = useState(profile?.careerGoal ?? '');
  const [selectedCareerId, setSelectedCareerId] = useState<string>(profile?.selectedCareerId ?? '');
  const [learningStyle, setLearningStyle] = useState<LearningStyle>(
    profile?.learningStyle ?? 'hands-on-projects'
  );
  const [weeklyHours, setWeeklyHours] = useState<number>(profile?.weeklyHours ?? 8);
  const [existingSkillsText, setExistingSkillsText] = useState((profile?.existingSkills ?? []).join(', '));

  useEffect(() => {
    api.listCareers(false).then((res) => setCareers(res.careers)).catch(() => {});
    api
      .getProfile()
      .then((res) => {
        const p = res.profile;
        setProfile(p);
        setFullName(p.fullName);
        setCollege(p.college);
        setDepartment(p.department);
        setAcademicYear(p.academicYear);
        setInterestsText(p.interests.join(', '));
        setCareerGoal(p.careerGoal);
        setSelectedCareerId(p.selectedCareerId ?? '');
        setLearningStyle(p.learningStyle);
        setWeeklyHours(p.weeklyHours);
        setExistingSkillsText(p.existingSkills.join(', '));
      })
      .catch(() => {});
  }, []);

  const parseCsv = (raw: string) =>
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedBanner(false);

    if (fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (weeklyHours < 1 || weeklyHours > 60) {
      setError('Available weekly learning hours must be between 1 and 60.');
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
        careerGoal: careerGoal.trim(),
        selectedCareerId: selectedCareerId || null,
        learningStyle,
        weeklyHours,
        existingSkills: parseCsv(existingSkillsText),
        onboardingCompleted: true,
      });
      setProfile(res.profile);
      setSavedBanner(true);
    } catch (err) {
      setError((err as Error).message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <WorkspaceLayout
      title="Student Profile"
      subtitle="All profile fields persist directly to your database record and calibrate your roadmap duration and study recommendations."
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8">
          <form onSubmit={handleSubmit} className="rounded-xl bg-[#0B1220] border border-slate-800 p-6 space-y-5">
            {error && (
              <div role="alert" className="p-3.5 rounded-lg bg-rose-950/50 border border-rose-800 text-sm text-rose-200">
                {error}
              </div>
            )}
            {savedBanner && (
              <div className="p-3.5 rounded-lg bg-emerald-950/50 border border-emerald-800/80 text-sm text-emerald-200 flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>Student profile saved to database.</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prof-name" className="block text-sm font-medium text-slate-200 mb-1.5">
                  Full name
                </label>
                <input
                  id="prof-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="prof-year" className="block text-sm font-medium text-slate-200 mb-1.5">
                  Current academic year
                </label>
                <select
                  id="prof-year"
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

              <div>
                <label htmlFor="prof-college" className="block text-sm font-medium text-slate-200 mb-1.5">
                  College / University
                </label>
                <input
                  id="prof-college"
                  type="text"
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                  placeholder="Your college name"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="prof-dept" className="block text-sm font-medium text-slate-200 mb-1.5">
                  Department
                </label>
                <input
                  id="prof-dept"
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Computer Science, ECE, etc."
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="prof-career" className="block text-sm font-medium text-slate-200 mb-1.5">
                  Target career track
                </label>
                <select
                  id="prof-career"
                  value={selectedCareerId}
                  onChange={(e) => setSelectedCareerId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100"
                >
                  <option value="">Select a career track...</option>
                  {careers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="prof-style" className="block text-sm font-medium text-slate-200 mb-1.5">
                  Preferred learning style
                </label>
                <select
                  id="prof-style"
                  value={learningStyle}
                  onChange={(e) => setLearningStyle(e.target.value as LearningStyle)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100"
                >
                  {LEARNING_STYLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="prof-hours" className="block text-sm font-medium text-slate-200 mb-1.5">
                  Available weekly learning time (hours)
                </label>
                <input
                  id="prof-hours"
                  type="number"
                  min={1}
                  max={60}
                  value={weeklyHours}
                  onChange={(e) => setWeeklyHours(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm font-mono tabular-nums text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="prof-interests" className="block text-sm font-medium text-slate-200 mb-1.5">
                  Interests (comma-separated)
                </label>
                <input
                  id="prof-interests"
                  type="text"
                  value={interestsText}
                  onChange={(e) => setInterestsText(e.target.value)}
                  placeholder="Distributed systems, Robotics, AI safety"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100"
                />
              </div>
            </div>

            <div>
              <label htmlFor="prof-skills" className="block text-sm font-medium text-slate-200 mb-1.5">
                Existing technical skills (comma-separated)
              </label>
              <input
                id="prof-skills"
                type="text"
                value={existingSkillsText}
                onChange={(e) => setExistingSkillsText(e.target.value)}
                placeholder="HTML, Python, C basics, Git"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="prof-goal" className="block text-sm font-medium text-slate-200 mb-1.5">
                Career goal statement
              </label>
              <textarea
                id="prof-goal"
                rows={3}
                value={careerGoal}
                onChange={(e) => setCareerGoal(e.target.value)}
                placeholder="Describe what you want to achieve by the end of this academic year."
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100"
              />
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Saving...' : 'Save Profile'}</span>
              </button>
            </div>
          </form>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-6">
            <p className="text-xs text-slate-400 mb-1">Profile Completeness</p>
            <p className="text-3xl font-mono tabular-nums font-bold text-white mb-3">
              {profile?.completionPercent ?? 0}%
            </p>
            <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden mb-4">
              <div
                className="h-full bg-cyan-400 transition-all"
                style={{ width: `${profile?.completionPercent ?? 0}%` }}
              />
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Completing your academic year, weekly hours, learning style, and target career ensures your roadmap
              estimates and study guidance are accurately tailored.
            </p>
          </div>
        </div>
      </div>
    </WorkspaceLayout>
  );
};
