import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, ChevronRight, Menu, X } from 'lucide-react';
import { api } from '../lib/api.ts';
import { useAuthRouter } from '../context/AuthContext.tsx';
import { CareerVisual } from '../components/CareerSchematics.tsx';
import type { CareerTrack } from '../types/nexora.ts';

const PREVIEW_SAMPLES: Record<
  string,
  {
    career: string;
    readiness: string;
    weeklyPace: string;
    gaps: { skill: string; current: string; required: string; priority: string; stage: string }[];
  }
> = {
  fullstack: {
    career: 'Full-stack Developer',
    readiness: '38%',
    weeklyPace: '10 hrs / week',
    gaps: [
      { skill: 'JavaScript', current: 'Lvl 1', required: 'Lvl 3', priority: 'Critical', stage: 'Stage 2' },
      { skill: 'SQL', current: 'Lvl 0', required: 'Lvl 2', priority: 'High', stage: 'Stage 2' },
      { skill: 'React', current: 'Lvl 1', required: 'Lvl 3', priority: 'High', stage: 'Stage 3' },
      { skill: 'Next.js', current: 'Lvl 0', required: 'Lvl 2', priority: 'Medium', stage: 'Stage 4' },
    ],
  },
  aiml: {
    career: 'AI/ML Engineer',
    readiness: '31%',
    weeklyPace: '12 hrs / week',
    gaps: [
      { skill: 'Python', current: 'Lvl 1', required: 'Lvl 3', priority: 'Critical', stage: 'Stage 1' },
      { skill: 'Statistics', current: 'Lvl 1', required: 'Lvl 2', priority: 'High', stage: 'Stage 1' },
      { skill: 'Machine learning fundamentals', current: 'Lvl 0', required: 'Lvl 3', priority: 'Critical', stage: 'Stage 3' },
      { skill: 'LLM concepts', current: 'Lvl 0', required: 'Lvl 2', priority: 'Medium', stage: 'Stage 4' },
    ],
  },
  embedded: {
    career: 'Embedded Systems Engineer',
    readiness: '29%',
    weeklyPace: '8 hrs / week',
    gaps: [
      { skill: 'C programming', current: 'Lvl 1', required: 'Lvl 3', priority: 'Critical', stage: 'Stage 1' },
      { skill: 'Microcontrollers', current: 'Lvl 0', required: 'Lvl 3', priority: 'Critical', stage: 'Stage 2' },
      { skill: 'Embedded C', current: 'Lvl 0', required: 'Lvl 3', priority: 'High', stage: 'Stage 3' },
      { skill: 'Communication protocols', current: 'Lvl 0', required: 'Lvl 3', priority: 'High', stage: 'Stage 3' },
    ],
  },
};

export const LandingPage: React.FC = () => {
  const { navigate, isAuthenticated } = useAuthRouter();
  const [careers, setCareers] = useState<CareerTrack[]>([]);
  const [previewKey, setPreviewKey] = useState<'fullstack' | 'aiml' | 'embedded'>('fullstack');
  const [expandedCareerId, setExpandedCareerId] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    api
      .listCareers(true)
      .then((res) => setCareers(res.careers))
      .catch(() => {
        // Silent fallback if backend not yet warm
      });
  }, []);

  const activePreview = PREVIEW_SAMPLES[previewKey];

  return (
    <div className="min-h-screen bg-[#060B14] text-slate-100">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#060B14]/90 backdrop-blur-md border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setMobileNavOpen(false);
              navigate('/');
            }}
            className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            SKILL BRIDGE
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300" aria-label="Primary">
            <a href="#how-it-works" className="hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0">
              How it works
            </a>
            <a href="#features" className="hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#careers" className="hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0">
              Career tracks
            </a>
            <button
              type="button"
              onClick={() => navigate(isAuthenticated ? '/dashboard' : '/login')}
              className="hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAuthenticated ? 'Dashboard' : 'Sign in'}
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate(isAuthenticated ? '/dashboard' : '/register')}
              className="px-3.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAuthenticated ? 'Open Workspace' : 'Get Started'}
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen((open) => !open)}
              aria-label={mobileNavOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileNavOpen}
              className="md:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileNavOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden border-t border-slate-800/80 bg-[#0B1220] px-4 py-3 space-y-1"
          >
            <a
              href="#how-it-works"
              onClick={() => setMobileNavOpen(false)}
              className="block px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-slate-800/70"
            >
              How it works
            </a>
            <a
              href="#features"
              onClick={() => setMobileNavOpen(false)}
              className="block px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-slate-800/70"
            >
              Features
            </a>
            <a
              href="#careers"
              onClick={() => setMobileNavOpen(false)}
              className="block px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-slate-800/70"
            >
              Career tracks
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                navigate(isAuthenticated ? '/dashboard' : '/login');
              }}
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-cyan-300 hover:bg-slate-800/70 cursor-pointer"
            >
              {isAuthenticated ? 'Dashboard' : 'Sign in'}
            </button>
          </nav>
        )}
      </header>

      {/* Hero Section */}
      <section id="top" className="border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-cyan-400 mb-4">
                Built for first-year engineering &amp; computer science students
              </p>
              <h1
                className="font-bold tracking-tight text-white leading-[1.12] mb-6"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.6rem)' }}
              >
                Discover Your Skills. Bridge Your Gaps. Build Your Future.
              </h1>
              <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl mb-8">
                SKILL BRIDGE turns career confusion into a prerequisite-ordered engineering roadmap. Assess where you
                stand today, measure exact skill gaps against industry requirements, and follow curated resources and
                practical projects at your weekly pace.
              </p>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={() => navigate(isAuthenticated ? '/dashboard' : '/register')}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer w-full sm:w-auto"
                >
                  <span>{isAuthenticated ? 'Continue Your Path' : 'Start Free Skill Assessment'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#careers"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-medium text-slate-300 hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0 w-full sm:w-auto"
                >
                  <span>Explore career blueprints</span>
                  <ChevronRight className="w-4 h-4" />
                </a>
              </div>

              <div className="mt-8 sm:mt-10 pt-6 border-t border-slate-800/80 flex flex-wrap items-center gap-x-4 sm:gap-x-6 gap-y-2 text-xs text-slate-400">
                <span>34 structured technical skills</span>
                <span aria-hidden="true">·</span>
                <span>Prerequisite DAG ordering</span>
                <span aria-hidden="true">·</span>
                <span>Verified documentation &amp; RAG search</span>
              </div>
            </div>

            {/* Interactive Sample Gap-to-Roadmap Mechanism Panel */}
            <div className="lg:col-span-6 flex">
              <div className="w-full rounded-xl bg-[#0B1220] border border-slate-800 p-4 sm:p-6 flex flex-col justify-between min-w-0">
                <div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800/80">
                    <div>
                      <p className="text-xs text-slate-400">Interactive preview</p>
                      <h2 className="text-base font-semibold text-white mt-0.5">
                        Skill-Gap &amp; Sequence Engine
                      </h2>
                    </div>

                    <div className="flex items-center gap-1 p-1 bg-[#060B14] border border-slate-800 rounded-lg self-start sm:self-auto">
                      {(['fullstack', 'aiml', 'embedded'] as const).map((key) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setPreviewKey(key)}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                            previewKey === key
                              ? 'bg-blue-600 text-white'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {key === 'fullstack' ? 'Full-stack' : key === 'aiml' ? 'AI/ML' : 'Embedded'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4 py-4 border-b border-slate-800/80">
                    <div>
                      <p className="text-xs text-slate-400">Target Track</p>
                      <p className="text-sm font-semibold text-white mt-1 truncate">{activePreview.career}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Sample Readiness</p>
                      <p className="text-sm font-mono tabular-nums font-semibold text-cyan-300 mt-1">
                        {activePreview.readiness}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Study Pace</p>
                      <p className="text-sm font-mono tabular-nums font-semibold text-slate-200 mt-1">
                        {activePreview.weeklyPace}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-800 text-xs text-slate-400">
                          <th className="py-2 font-medium">Skill</th>
                          <th className="py-2 font-medium text-right">Current</th>
                          <th className="py-2 font-medium text-right">Target</th>
                          <th className="py-2 font-medium text-right">Priority</th>
                          <th className="py-2 font-medium text-right">Scheduled</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70 text-sm">
                        {activePreview.gaps.map((row) => (
                          <tr key={row.skill} className="hover:bg-slate-800/30">
                            <td className="py-2.5 font-medium text-slate-100 pr-2">{row.skill}</td>
                            <td className="py-2.5 text-right font-mono tabular-nums text-xs text-slate-400">
                              {row.current}
                            </td>
                            <td className="py-2.5 text-right font-mono tabular-nums text-xs text-slate-200">
                              {row.required}
                            </td>
                            <td
                              className={`py-2.5 text-right text-xs font-medium ${
                                row.priority === 'Critical'
                                  ? 'text-rose-400'
                                  : row.priority === 'High'
                                    ? 'text-amber-300'
                                    : 'text-cyan-300'
                              }`}
                            >
                              {row.priority}
                            </td>
                            <td className="py-2.5 text-right font-mono tabular-nums text-xs text-slate-400">
                              {row.stage}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <p className="mt-5 pt-4 border-t border-slate-800/80 text-xs text-slate-400 leading-relaxed">
                  Sample illustration only. Your workspace computes exact gap scores from your own self-assessment and
                  enforces every skill prerequisite automatically.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Product Introduction & How It Works */}
      <section id="how-it-works" className="border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="max-w-2xl mb-10 sm:mb-14">
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight mb-4">
              From career confusion to a structured four-step study loop
            </h2>
            <p className="text-slate-300 leading-relaxed">
              Most college students bounce between disconnected tutorials without knowing what prerequisites they are
              missing. SKILL BRIDGE anchors your learning to a transparent career skill graph backed by verified
              documentation.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              {
                num: '01.',
                title: 'Profile & Career Target',
                body: 'Set your academic year, weekly study hours, learning preference, and choose between Full-stack, AI/ML, or Embedded Systems.',
              },
              {
                num: '02.',
                title: 'Honest Skill Assessment',
                body: 'Rate each required skill from Never Practiced (0) to Advanced (3) and log project evidence. Self-assessments can be updated anytime.',
              },
              {
                num: '03.',
                title: 'Deterministic Gap Engine',
                body: 'Calculate exact proficiency gaps and weighted priorities using career relevance, downstream prerequisite unlocks, and stage order.',
              },
              {
                num: '04.',
                title: 'Roadmap, RAG & Projects',
                body: 'Generate a 5-stage prerequisite-safe roadmap with curated docs, retrieval-grounded study notes, practical builds, and progress persistence.',
              },
            ].map((step) => (
              <div key={step.num} className="pt-5 border-t border-slate-800">
                <p className="text-sm font-mono tabular-nums text-cyan-400 mb-3">{step.num}</p>
                <h3 className="text-lg font-semibold text-white mb-2">{step.title}</h3>
                <p className="text-sm text-slate-400 leading-relaxed">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Main Features — Asymmetric Bento */}
      <section id="features" className="border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="max-w-2xl mb-10 sm:mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight mb-3">
              Engineered for accuracy, not guesswork
            </h2>
            <p className="text-slate-300">
              Deterministic rules control your skill requirements and prerequisite sequence; server-side AI adds clear
              explanations grounded strictly in verified sources.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-xl bg-[#0B1220] border border-slate-800 p-5 sm:p-7">
              <p className="text-xs text-cyan-400 mb-2">Prerequisite-Aware Sequencing</p>
              <h3 className="text-xl font-semibold text-white mb-3">
                Topological Roadmap Engine with Honest Time Budgets
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed mb-6">
                You will never be told to build Next.js apps before learning JavaScript, or write Embedded C interrupt
                handlers before mastering C pointers and digital logic. Every stage calculates real hours and weeks from
                your weekly schedule.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5 border-t border-slate-800/80 text-sm">
                <div>
                  <p className="font-mono tabular-nums text-lg font-semibold text-white">5 Stages</p>
                  <p className="text-xs text-slate-400 mt-1">Foundations to Career Prep</p>
                </div>
                <div>
                  <p className="font-mono tabular-nums text-lg font-semibold text-white">100% DAG</p>
                  <p className="text-xs text-slate-400 mt-1">Zero unmet prerequisite jumps</p>
                </div>
                <div>
                  <p className="font-mono tabular-nums text-lg font-semibold text-white">Rule Fallback</p>
                  <p className="text-xs text-slate-400 mt-1">Works even if LLM is offline</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-xl bg-[#0B1220] border border-slate-800 p-5 sm:p-7">
              <p className="text-xs text-indigo-400 mb-2">Retrieval-Augmented Generation</p>
              <h3 className="text-xl font-semibold text-white mb-3">
                Grounded Curated Library &amp; Semantic Search
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed mb-5">
                Query official documentation (MDN, TypeScript, React, PyTorch, Scikit-learn, Arduino, Arm) through
                chunked vector retrieval with automatic keyword fallback and explicit source citations.
              </p>
              <ul className="space-y-2.5 text-sm text-slate-300">
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                  <span>Verified external links separated from AI notes</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                  <span>Ingest additional curated docs with auto-chunking</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                  <span>Zero fabricated URLs or invented citations</span>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-5 rounded-xl bg-[#0B1220] border border-slate-800 p-5 sm:p-7">
              <p className="text-xs text-blue-400 mb-2">Transparent Math</p>
              <h3 className="text-xl font-semibold text-white mb-3">
                Explainable Skill-Gap Priority Scoring
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Every priority score displays its exact breakdown across gap size (45%), career relevance (25%),
                downstream prerequisite impact (20%), and learning sequence (10%)—never opaque random percentages.
              </p>
            </div>

            <div className="lg:col-span-7 rounded-xl bg-[#0B1220] border border-slate-800 p-5 sm:p-7">
              <p className="text-xs text-cyan-400 mb-2">Applied Learning &amp; Persistence</p>
              <h3 className="text-xl font-semibold text-white mb-3">
                Gap-Matched Engineering Projects &amp; Progress Tracking
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Every career includes structured beginner-to-advanced build projects with development stages and expected
                outcomes. Check off roadmap activities, reopen items to review, and track real completion statistics
                persisted directly to your database account.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Career Paths Section */}
      <section id="careers" className="border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
            <div className="max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight mb-3">
                Structured engineering career tracks
              </h2>
              <p className="text-slate-300">
                Built around three high-demand first-year engineering tracks with a database-driven catalog ready to
                expand to new careers without rewriting code.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {careers.map((career) => {
              const isExpanded = expandedCareerId === career.id;
              return (
                <div
                  key={career.id}
                  className="rounded-xl bg-[#0B1220] border border-slate-800 p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="mb-5 rounded-lg overflow-hidden border border-slate-800/80">
                      <CareerVisual iconKey={career.iconKey} className="w-full h-36" />
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-400 mb-2">
                      <span className="font-mono tabular-nums">{career.skillCount} core skills</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">~{career.avgDurationWeeks} weeks baseline</span>
                    </div>
                    <h3 className="text-xl font-semibold text-white mb-2">{career.name}</h3>
                    <p className="text-sm text-slate-300 leading-relaxed mb-4">{career.description}</p>

                    {career.skills && career.skills.length > 0 && (
                      <div className="pt-4 border-t border-slate-800/80">
                        <p className="text-xs font-medium text-slate-400 mb-2">Core Skill Blueprint</p>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          {(isExpanded ? career.skills : career.skills.slice(0, 6))
                            .map((s) => s.name)
                            .join(' · ')}
                        </p>
                        {career.skills.length > 6 && (
                          <button
                            type="button"
                            onClick={() => setExpandedCareerId(isExpanded ? null : career.id)}
                            className="mt-2 text-xs font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer"
                          >
                            {isExpanded ? 'Show fewer skills' : `View all ${career.skills.length} skills`}
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-6 pt-4 border-t border-slate-800/80">
                    <button
                      type="button"
                      onClick={() => navigate(isAuthenticated ? '/careers' : '/register')}
                      className="w-full py-2.5 px-4 rounded-lg text-sm font-medium text-white bg-slate-800 hover:bg-blue-600 transition-colors cursor-pointer"
                    >
                      {isAuthenticated ? `Inspect ${career.name}` : `Start ${career.name} Path`}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Benefits & CTA */}
      <section className="border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-6 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-6 sm:gap-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight mb-3">
                Ready to map your engineering skills with clarity?
              </h2>
              <p className="text-slate-300 leading-relaxed">
                Create your free student account in under a minute, complete your baseline skill assessment, and leave
                with a saved, prerequisite-ordered roadmap you can follow week by week.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4 shrink-0 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => navigate(isAuthenticated ? '/dashboard' : '/register')}
                className="px-6 py-3 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 transition-colors whitespace-nowrap cursor-pointer w-full sm:w-auto text-center"
              >
                {isAuthenticated ? 'Go to Dashboard' : 'Create Student Account'}
              </button>
              {!isAuthenticated && (
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="px-5 py-3 rounded-lg text-sm font-medium text-slate-200 border border-slate-700 hover:border-slate-500 transition-colors whitespace-nowrap cursor-pointer w-full sm:w-auto text-center"
                >
                  Sign In
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-[#060B14]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-sm text-slate-400">
          <div>
            <p className="font-bold text-white tracking-tight">SKILL BRIDGE</p>
            <p className="text-xs text-slate-500 mt-1">
              Discover Your Skills. Bridge Your Gaps. Build Your Future.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs">
            <button
              type="button"
              onClick={() => navigate('/privacy')}
              className="hover:text-slate-200 transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => navigate('/terms')}
              className="hover:text-slate-200 transition-colors cursor-pointer"
            >
              Terms of Service
            </button>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="hover:text-slate-200 transition-colors cursor-pointer"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => navigate('/register')}
              className="hover:text-slate-200 transition-colors cursor-pointer"
            >
              Register
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
