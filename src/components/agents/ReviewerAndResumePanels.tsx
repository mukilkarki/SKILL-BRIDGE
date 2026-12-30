import React, { useState } from 'react';
import { Code2, FileText, SearchCheck } from 'lucide-react';
import { api } from '../../lib/api.ts';
import type {
  AgentSession,
  ResumeCritiquePayload,
  ReviewerPayload,
} from '../../types/nexora.ts';

interface ReviewerPanelProps {
  session: AgentSession | null;
  onSessionUpdated: (session: AgentSession) => void;
  onError: (msg: string | null) => void;
}

export const ReviewerPanel: React.FC<ReviewerPanelProps> = ({
  session,
  onSessionUpdated,
  onError,
}) => {
  const [languageOrStack, setLanguageOrStack] = useState('TypeScript / React');
  const [reviewFocus, setReviewFocus] = useState<'debugging' | 'architecture' | 'performance' | 'general'>('debugging');
  const [submission, setSubmission] = useState('');
  const [loading, setLoading] = useState(false);

  const latestAssistant = [...(session?.messages ?? [])]
    .reverse()
    .find((m) => m.role === 'assistant' && m.structuredPayload);
  const payload = latestAssistant?.structuredPayload as ReviewerPayload | undefined;

  const handleReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submission.trim().length < 10) return;
    setLoading(true);
    onError(null);
    try {
      const res = await api.runReviewerAgent({
        sessionId: session?.id,
        languageOrStack: languageOrStack.trim(),
        reviewFocus,
        submission: submission.trim(),
      });
      onSessionUpdated(res.session);
    } catch (err) {
      onError((err as Error).message || 'Could not complete review.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-800 pb-3">
        <h2 className="text-lg font-bold text-white">Project Architecture &amp; Debugging Reviewer</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Paste code snippets, error logs, or system designs for structured root-cause diagnosis and refactor guidance.
        </p>
      </div>

      <form onSubmit={handleReview} className="rounded-xl bg-[#0B1220] border border-slate-800 p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="rev-stack" className="block text-xs font-medium text-slate-300 mb-1.5">
              Language or stack
            </label>
            <input
              id="rev-stack"
              required
              value={languageOrStack}
              onChange={(e) => setLanguageOrStack(e.target.value)}
              placeholder="e.g. Python / PyTorch, C / Arduino, React / Express"
              className="w-full px-3 py-2 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="rev-focus" className="block text-xs font-medium text-slate-300 mb-1.5">
              Review focus
            </label>
            <select
              id="rev-focus"
              value={reviewFocus}
              onChange={(e) => setReviewFocus(e.target.value as typeof reviewFocus)}
              className="w-full px-3 py-2 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100"
            >
              <option value="debugging">Debugging &amp; Root Cause</option>
              <option value="architecture">Architecture &amp; Structure</option>
              <option value="performance">Performance &amp; Efficiency</option>
              <option value="general">General Code Review</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="rev-code" className="block text-xs font-medium text-slate-300 mb-1.5">
            Code, error trace, or architecture description
          </label>
          <textarea
            id="rev-code"
            rows={7}
            required
            value={submission}
            onChange={(e) => setSubmission(e.target.value)}
            placeholder="Paste your failing function, compiler error, database schema, or project folder design..."
            className="w-full px-3 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-xs sm:text-sm font-mono text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading || submission.trim().length < 10}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
          >
            <SearchCheck className="w-4 h-4" />
            <span>{loading ? 'Analyzing...' : 'Run Engineering Review'}</span>
          </button>
        </div>
      </form>

      {loading ? (
        <div className="h-56 rounded-xl bg-[#0B1220] border border-slate-800 animate-pulse" />
      ) : !payload ? (
        <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-10 text-center">
          <Code2 className="w-8 h-8 text-cyan-400/70 mx-auto mb-3" />
          <p className="text-sm font-medium text-white mb-1">Get senior-level code &amp; architecture feedback</p>
          <p className="text-xs text-slate-400">
            Returns root causes, step-by-step fixes, edge cases to test, and a clean refactor recommendation.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {latestAssistant?.fallbackReason && (
            <p className="text-xs text-amber-300 bg-amber-950/40 border border-amber-800/60 rounded-lg px-3 py-2">
              Offline fallback: {latestAssistant.fallbackReason}
            </p>
          )}
          <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-5 space-y-2">
            <p className="text-xs text-slate-400">
              {payload.languageOrStack} · {payload.reviewFocus} · Severity:{' '}
              <span
                className={
                  payload.severity === 'High'
                    ? 'text-rose-400 font-semibold'
                    : payload.severity === 'Medium'
                      ? 'text-amber-300 font-semibold'
                      : 'text-emerald-400 font-semibold'
                }
              >
                {payload.severity}
              </span>
            </p>
            <p className="text-sm text-slate-200 leading-relaxed">{payload.diagnosisSummary}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="rounded-xl bg-[#0B1220] border border-slate-800 p-5">
              <h3 className="text-sm font-semibold text-white mb-2">Root Causes</h3>
              <ul className="list-disc pl-4 space-y-1.5 text-xs text-slate-300">
                {payload.rootCauses.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </section>
            <section className="rounded-xl bg-[#0B1220] border border-slate-800 p-5">
              <h3 className="text-sm font-semibold text-white mb-2">Concrete Fix Steps</h3>
              <ol className="list-decimal pl-4 space-y-1.5 text-xs text-slate-300">
                {payload.fixSteps.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ol>
            </section>
            <section className="rounded-xl bg-[#0B1220] border border-slate-800 p-5">
              <h3 className="text-sm font-semibold text-white mb-2">Architecture Improvements</h3>
              <ul className="list-disc pl-4 space-y-1.5 text-xs text-slate-300">
                {payload.architectureImprovements.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </section>
            <section className="rounded-xl bg-[#0B1220] border border-slate-800 p-5">
              <h3 className="text-sm font-semibold text-white mb-2">Edge Cases to Test</h3>
              <ul className="list-disc pl-4 space-y-1.5 text-xs text-slate-300">
                {payload.edgeCases.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </section>
          </div>

          <section className="rounded-xl bg-[#0B1220] border border-indigo-500/40 p-5 space-y-2">
            <h3 className="text-xs font-semibold text-indigo-300">Suggested Refactor</h3>
            <pre className="text-xs font-mono text-slate-200 whitespace-pre-wrap leading-relaxed bg-[#060B14] border border-slate-800 rounded-lg p-3.5 overflow-x-auto">
              {payload.suggestedRefactor}
            </pre>
          </section>
        </div>
      )}
    </div>
  );
};

interface ResumePanelProps {
  session: AgentSession | null;
  careerName: string;
  onSessionUpdated: (session: AgentSession) => void;
  onError: (msg: string | null) => void;
}

export const ResumePanel: React.FC<ResumePanelProps> = ({
  session,
  careerName,
  onSessionUpdated,
  onError,
}) => {
  const [targetRole, setTargetRole] = useState(careerName);
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);

  const latestAssistant = [...(session?.messages ?? [])]
    .reverse()
    .find((m) => m.role === 'assistant' && m.structuredPayload);
  const payload = latestAssistant?.structuredPayload as ResumeCritiquePayload | undefined;

  const handleCritique = async (e: React.FormEvent) => {
    e.preventDefault();
    if (content.trim().length < 20) return;
    setLoading(true);
    onError(null);
    try {
      const res = await api.runResumeAgent({
        sessionId: session?.id,
        targetRole: targetRole.trim(),
        content: content.trim(),
      });
      onSessionUpdated(res.session);
    } catch (err) {
      onError((err as Error).message || 'Could not evaluate resume.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-800 pb-3">
        <h2 className="text-lg font-bold text-white">Resume &amp; Portfolio Critique</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Benchmark your project descriptions and resume bullets against real role requirements and active skill gaps.
        </p>
      </div>

      <form onSubmit={handleCritique} className="rounded-xl bg-[#0B1220] border border-slate-800 p-5 space-y-4">
        <div>
          <label htmlFor="res-role" className="block text-xs font-medium text-slate-300 mb-1.5">
            Target role
          </label>
          <input
            id="res-role"
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            placeholder="e.g. Full-stack Developer Intern"
            className="w-full sm:max-w-md px-3 py-2 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100"
          />
        </div>

        <div>
          <label htmlFor="res-content" className="block text-xs font-medium text-slate-300 mb-1.5">
            Paste resume bullets or GitHub project summaries
          </label>
          <textarea
            id="res-content"
            rows={6}
            required
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="- Built a weather web app using HTML, CSS, and JavaScript&#10;- Created a Python notebook to classify student grades..."
            className="w-full px-3 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading || content.trim().length < 20}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            <span>{loading ? 'Reviewing...' : 'Critique Resume'}</span>
          </button>
        </div>
      </form>

      {loading ? (
        <div className="h-56 rounded-xl bg-[#0B1220] border border-slate-800 animate-pulse" />
      ) : !payload ? (
        <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-10 text-center">
          <FileText className="w-8 h-8 text-cyan-400/70 mx-auto mb-3" />
          <p className="text-sm font-medium text-white mb-1">Turn class assignments into recruiter-ready bullets</p>
          <p className="text-xs text-slate-400">
            Receive an honest 4-dimension scorecard, line-by-line rewrites, and portfolio gaps tied to your target career.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {latestAssistant?.fallbackReason && (
            <p className="text-xs text-amber-300 bg-amber-950/40 border border-amber-800/60 rounded-lg px-3 py-2">
              Offline fallback: {latestAssistant.fallbackReason}
            </p>
          )}

          {/* Scorecard */}
          <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-5 grid grid-cols-2 lg:grid-cols-5 gap-4 font-mono tabular-nums">
            <div>
              <p className="text-xs text-slate-400 font-sans">Overall</p>
              <p className="text-2xl font-bold text-cyan-300">{payload.overallScore}/100</p>
            </div>
            <div>
              <p className="text-xs text-slate-400 font-sans">Role Alignment</p>
              <p className="text-xl font-bold text-white">{payload.dimensions.roleAlignment}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400 font-sans">Impact</p>
              <p className="text-xl font-bold text-white">{payload.dimensions.quantifiedImpact}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400 font-sans">Project Depth</p>
              <p className="text-xl font-bold text-white">{payload.dimensions.projectDepth}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400 font-sans">Keywords</p>
              <p className="text-xl font-bold text-white">{payload.dimensions.keywordCoverage}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="rounded-xl bg-[#0B1220] border border-slate-800 p-5">
              <h3 className="text-sm font-semibold text-emerald-400 mb-2">Strengths</h3>
              <ul className="list-disc pl-4 space-y-1.5 text-xs text-slate-300">
                {payload.strengths.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </section>
            <section className="rounded-xl bg-[#0B1220] border border-slate-800 p-5">
              <h3 className="text-sm font-semibold text-amber-300 mb-2">Gap Highlights</h3>
              <ul className="list-disc pl-4 space-y-1.5 text-xs text-slate-300">
                {payload.gapHighlights.map((g, i) => (
                  <li key={i}>{g}</li>
                ))}
              </ul>
            </section>
          </div>

          {/* Line-by-line Rewrites */}
          <section className="rounded-xl bg-[#0B1220] border border-slate-800 p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">Suggested Bullet Rewrites</h3>
            <div className="space-y-3">
              {payload.bulletRewrites.map((rw, idx) => (
                <div key={idx} className="p-4 rounded-lg bg-[#060B14] border border-slate-800 space-y-2">
                  <p className="text-xs text-slate-400 line-through">{rw.original}</p>
                  <p className="text-sm text-emerald-200 font-medium">{rw.improved}</p>
                  <p className="text-xs text-slate-400">{rw.rationale}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl bg-[#0B1220] border border-slate-800 p-5">
            <h3 className="text-sm font-semibold text-white mb-2">Recommended Portfolio Additions</h3>
            <ul className="list-disc pl-4 space-y-1.5 text-xs text-slate-300">
              {payload.recommendedAdditions.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
};
