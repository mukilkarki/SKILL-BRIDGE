import React, { useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { api } from '../../lib/api.ts';
import type { AgentSession, InterviewPayload } from '../../types/nexora.ts';

interface InterviewPanelProps {
  session: AgentSession | null;
  careerName: string;
  onSessionUpdated: (session: AgentSession) => void;
  onError: (msg: string | null) => void;
}

export const InterviewPanel: React.FC<InterviewPanelProps> = ({
  session,
  careerName,
  onSessionUpdated,
  onError,
}) => {
  const [interviewMode, setInterviewMode] = useState<'technical' | 'project' | 'behavioral'>('technical');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const messages = session?.messages ?? [];

  const handleSend = async (customMessage?: string) => {
    const text = (customMessage ?? message).trim();
    if (text.length < 2) return;
    setLoading(true);
    onError(null);
    try {
      const res = await api.runInterviewAgent({
        sessionId: session?.id,
        interviewMode,
        message: text,
      });
      onSessionUpdated(res.session);
      setMessage('');
    } catch (err) {
      onError((err as Error).message || 'Interview turn failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-lg font-bold text-white">Career &amp; Interview Prep Coach</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Run multi-turn mock interviews for {careerName} with structured rubric feedback on every response.
          </p>
        </div>
        <select
          aria-label="Interview mode"
          value={interviewMode}
          onChange={(e) => setInterviewMode(e.target.value as typeof interviewMode)}
          className="px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-slate-100"
        >
          <option value="technical">Technical Interview</option>
          <option value="project">Project Deep-Dive</option>
          <option value="behavioral">Behavioral Interview</option>
        </select>
      </div>

      {/* Thread History */}
      {messages.length === 0 ? (
        <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-10 text-center space-y-4">
          <MessageSquare className="w-8 h-8 text-cyan-400/70 mx-auto" />
          <div>
            <p className="text-sm font-medium text-white mb-1">Start a realistic mock interview</p>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Answer naturally like you would in an internship screen. The coach scores clarity, depth, and technical
              correctness before asking your next question.
            </p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => handleSend(`Start a ${interviewMode} mock interview for a ${careerName} internship.`)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
          >
            <span>{loading ? 'Preparing question...' : 'Ask First Question'}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {messages.map((m) => {
            if (m.role === 'user') {
              return (
                <div key={m.id} className="ml-auto max-w-3xl rounded-xl bg-blue-600/15 border border-blue-500/30 p-4">
                  <p className="text-[11px] font-medium text-cyan-300 mb-1">Your Response</p>
                  <p className="text-sm text-slate-100 whitespace-pre-wrap leading-relaxed">{m.content}</p>
                </div>
              );
            }
            const payload = m.structuredPayload as InterviewPayload | null;
            return (
              <div key={m.id} className="rounded-xl bg-[#0B1220] border border-slate-800 p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="text-cyan-400 font-medium capitalize">
                    {payload?.interviewMode ?? interviewMode} Coach · {payload?.targetRole ?? careerName}
                  </span>
                  {m.fallbackReason && <span className="text-amber-300">Fallback mode</span>}
                </div>

                {payload?.evaluation && (
                  <div className="p-4 rounded-lg bg-[#060B14] border border-slate-800 space-y-3">
                    <div className="grid grid-cols-3 gap-4 font-mono tabular-nums">
                      <div>
                        <p className="text-[11px] text-slate-400">Clarity</p>
                        <p className="text-lg font-bold text-white">{payload.evaluation.clarityScore}/10</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">Tech Depth</p>
                        <p className="text-lg font-bold text-cyan-300">{payload.evaluation.technicalDepthScore}/10</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">Correctness</p>
                        <p className="text-lg font-bold text-emerald-400">{payload.evaluation.correctnessScore}/10</p>
                      </div>
                    </div>

                    {payload.evaluation.strengths.length > 0 && (
                      <div className="text-xs text-emerald-200">
                        <span className="font-semibold text-emerald-400">Strengths: </span>
                        {payload.evaluation.strengths.join(' · ')}
                      </div>
                    )}
                    {payload.evaluation.missingConcepts.length > 0 && (
                      <div className="text-xs text-amber-200">
                        <span className="font-semibold text-amber-300">Missing concepts: </span>
                        {payload.evaluation.missingConcepts.join(' · ')}
                      </div>
                    )}
                    <p className="text-xs text-slate-300 leading-relaxed">
                      <span className="text-slate-100 font-medium">Stronger outline: </span>
                      {payload.evaluation.improvedAnswerOutline}
                    </p>
                  </div>
                )}

                <div>
                  <p className="text-xs font-medium text-slate-400 mb-1">Next Question</p>
                  <p className="text-sm sm:text-base font-semibold text-white leading-relaxed">
                    {payload?.question ?? m.content}
                  </p>
                </div>

                {payload?.followUpDrill && (
                  <p className="text-xs text-slate-400 pt-2 border-t border-slate-800/80">
                    <span className="text-slate-200 font-medium">Follow-up drill: </span>
                    {payload.followUpDrill}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="rounded-xl bg-[#0B1220] border border-slate-800 p-4 space-y-3"
      >
        <label htmlFor="interview-answer" className="block text-xs font-medium text-slate-300">
          Your answer
        </label>
        <textarea
          id="interview-answer"
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Type your interview answer or ask for a specific topic (e.g., REST APIs, overfitting, team conflict)..."
          className="w-full px-3 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
        />
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading || message.trim().length < 2}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>{loading ? 'Evaluating...' : 'Submit Answer'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
