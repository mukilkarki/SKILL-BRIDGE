import React, { useEffect, useState } from 'react';
import { CheckCircle2, HelpCircle, Lightbulb, Play, XCircle } from 'lucide-react';
import { api } from '../../lib/api.ts';
import type { AgentSession, SkillGapItem, TutorPayload } from '../../types/nexora.ts';

interface TutorPanelProps {
  session: AgentSession | null;
  topGaps: SkillGapItem[];
  initialSkill?: string;
  onSessionUpdated: (session: AgentSession) => void;
  onError: (msg: string | null) => void;
}

export const TutorPanel: React.FC<TutorPanelProps> = ({
  session,
  topGaps,
  initialSkill,
  onSessionUpdated,
  onError,
}) => {
  const [topic, setTopic] = useState(initialSkill || topGaps[0]?.skillName || 'JavaScript Fundamentals');
  const [difficulty, setDifficulty] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Beginner');
  const [mode, setMode] = useState<'quiz' | 'challenge' | 'explain'>('quiz');
  const [loading, setLoading] = useState(false);

  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [hintsShown, setHintsShown] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (initialSkill) setTopic(initialSkill);
  }, [initialSkill]);

  const latestAssistant = [...(session?.messages ?? [])]
    .reverse()
    .find((m) => m.role === 'assistant' && m.structuredPayload);
  const payload = latestAssistant?.structuredPayload as TutorPayload | undefined;

  useEffect(() => {
    setAnswers({});
    setHintsShown({});
  }, [latestAssistant?.id]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (topic.trim().length < 2) return;
    setLoading(true);
    onError(null);
    try {
      const res = await api.runTutorAgent({
        sessionId: session?.id,
        topic: topic.trim(),
        difficulty,
        mode,
      });
      onSessionUpdated(res.session);
    } catch (err) {
      onError((err as Error).message || 'Could not generate practice quiz.');
    } finally {
      setLoading(false);
    }
  };

  const questions = payload?.questions ?? [];
  const answeredCount = questions.filter((q) => answers[q.id] !== undefined).length;
  const correctCount = questions.filter((q) => answers[q.id] === q.correctIndex).length;

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-800 pb-3">
        <h2 className="text-lg font-bold text-white">Interactive Coding &amp; Quiz Tutor</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Practice weak skills with adaptive multiple-choice quizzes, progressive hints, and mini coding challenges.
        </p>
      </div>

      <form onSubmit={handleGenerate} className="rounded-xl bg-[#0B1220] border border-slate-800 p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6">
            <label htmlFor="tutor-topic" className="block text-xs font-medium text-slate-300 mb-1.5">
              Skill or topic to practice
            </label>
            <input
              id="tutor-topic"
              type="text"
              required
              list="tutor-gap-skills"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. React Hooks, SQL Joins, Pointers in C"
              className="w-full px-3 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
            />
            <datalist id="tutor-gap-skills">
              {topGaps.map((g) => (
                <option key={g.skillId} value={g.skillName} />
              ))}
            </datalist>
          </div>
          <div className="md:col-span-3">
            <label htmlFor="tutor-diff" className="block text-xs font-medium text-slate-300 mb-1.5">
              Difficulty
            </label>
            <select
              id="tutor-diff"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100"
            >
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <label htmlFor="tutor-mode" className="block text-xs font-medium text-slate-300 mb-1.5">
              Format
            </label>
            <select
              id="tutor-mode"
              value={mode}
              onChange={(e) => setMode(e.target.value as typeof mode)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100"
            >
              <option value="quiz">Concept Quiz + Challenge</option>
              <option value="challenge">Hands-on Challenge</option>
              <option value="explain">Guided Primer + Check</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
            {topGaps.slice(0, 3).map((g) => (
              <button
                key={g.skillId}
                type="button"
                onClick={() => setTopic(g.skillName)}
                className="text-cyan-400 hover:text-cyan-300 underline underline-offset-2 cursor-pointer"
              >
                Drill {g.skillName}
              </button>
            ))}
          </div>
          <button
            type="submit"
            disabled={loading || topic.trim().length < 2}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>{loading ? 'Generating session...' : 'Start Practice'}</span>
          </button>
        </div>
      </form>

      {loading ? (
        <div className="h-64 rounded-xl bg-[#0B1220] border border-slate-800 animate-pulse" />
      ) : !payload ? (
        <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-10 text-center">
          <HelpCircle className="w-8 h-8 text-cyan-400/70 mx-auto mb-3" />
          <p className="text-sm font-medium text-white mb-1">Test your recall before moving on</p>
          <p className="text-xs text-slate-400">
            Pick a topic from your active skill gaps to generate instant graded questions and a practical mini-lab.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {latestAssistant?.fallbackReason && (
            <p className="text-xs text-amber-300 bg-amber-950/40 border border-amber-800/60 rounded-lg px-3 py-2">
              Offline fallback: {latestAssistant.fallbackReason}
            </p>
          )}

          {/* Primer + Live Score */}
          <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="max-w-3xl">
              <p className="text-xs text-cyan-400 mb-1">
                {payload.topic} · {payload.difficulty}
              </p>
              <p className="text-sm text-slate-200 leading-relaxed">{payload.lessonSummary}</p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-xs text-slate-400">Score</p>
              <p className="text-2xl font-mono tabular-nums font-bold text-white">
                {correctCount}
                <span className="text-sm text-slate-500">/{questions.length}</span>
              </p>
              <p className="text-xs font-mono tabular-nums text-slate-500">
                {answeredCount}/{questions.length} answered
              </p>
            </div>
          </div>

          {/* Interactive Questions */}
          <div className="space-y-4">
            {questions.map((q, idx) => {
              const chosen = answers[q.id];
              const isAnswered = chosen !== undefined;
              const isCorrect = chosen === q.correctIndex;
              return (
                <section key={q.id} className="rounded-xl bg-[#0B1220] border border-slate-800 p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-400 mb-1 font-mono tabular-nums">
                        Question {idx + 1} · {q.concept}
                      </p>
                      <h3 className="text-sm sm:text-base font-semibold text-white">{q.question}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setHintsShown((h) => ({ ...h, [q.id]: !h[q.id] }))}
                      className="inline-flex items-center gap-1 text-xs text-amber-300 hover:text-amber-200 shrink-0 cursor-pointer"
                    >
                      <Lightbulb className="w-3.5 h-3.5" />
                      <span>{hintsShown[q.id] ? 'Hide hint' : 'Hint'}</span>
                    </button>
                  </div>

                  {hintsShown[q.id] && (
                    <p className="text-xs text-amber-200/90 bg-amber-950/30 border border-amber-800/50 rounded-lg px-3 py-2">
                      Hint: {q.hint}
                    </p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {q.options.map((opt, oi) => {
                      let stateStyle = 'bg-[#060B14] border-slate-800 text-slate-200 hover:border-slate-600';
                      if (isAnswered) {
                        if (oi === q.correctIndex) {
                          stateStyle = 'bg-emerald-950/40 border-emerald-500/60 text-emerald-200';
                        } else if (oi === chosen) {
                          stateStyle = 'bg-rose-950/40 border-rose-500/60 text-rose-200';
                        } else {
                          stateStyle = 'bg-[#060B14] border-slate-800/60 text-slate-500';
                        }
                      }
                      return (
                        <button
                          key={oi}
                          type="button"
                          disabled={isAnswered}
                          onClick={() => setAnswers((a) => ({ ...a, [q.id]: oi }))}
                          className={`text-left px-3.5 py-2.5 rounded-lg border text-xs sm:text-sm transition-colors cursor-pointer disabled:cursor-default ${stateStyle}`}
                        >
                          <span className="font-mono text-slate-500 mr-2">{String.fromCharCode(65 + oi)}.</span>
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  {isAnswered && (
                    <div
                      className={`p-3 rounded-lg text-xs flex items-start gap-2 ${
                        isCorrect
                          ? 'bg-emerald-950/30 text-emerald-200 border border-emerald-800/50'
                          : 'bg-rose-950/30 text-rose-200 border border-rose-800/50'
                      }`}
                    >
                      {isCorrect ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
                      )}
                      <span>
                        <strong>{isCorrect ? 'Correct: ' : 'Not quite: '}</strong>
                        {q.explanation}
                      </span>
                    </div>
                  )}
                </section>
              );
            })}
          </div>

          {payload.codingChallenge && (
            <section className="rounded-xl bg-[#0B1220] border border-indigo-500/40 p-5 space-y-3">
              <p className="text-xs font-semibold text-indigo-300">Hands-On Mini-Challenge</p>
              <h3 className="text-base font-bold text-white">{payload.codingChallenge.title}</h3>
              <p className="text-sm text-slate-300 leading-relaxed">{payload.codingChallenge.prompt}</p>
              <p className="text-xs text-slate-400">
                <span className="text-slate-200 font-medium">Starter hint: </span>
                {payload.codingChallenge.starterHint}
              </p>
              <ul className="list-disc pl-5 space-y-1 text-xs text-slate-300">
                {payload.codingChallenge.acceptanceCriteria.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
