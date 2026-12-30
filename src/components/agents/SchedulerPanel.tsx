import React, { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Circle, RefreshCw, Save } from 'lucide-react';
import { api } from '../../lib/api.ts';
import type { StudyPlanRecord } from '../../types/nexora.ts';

interface SchedulerPanelProps {
  defaultWeeklyHours: number;
  onError: (msg: string | null) => void;
}

export const SchedulerPanel: React.FC<SchedulerPanelProps> = ({ defaultWeeklyHours, onError }) => {
  const [plan, setPlan] = useState<StudyPlanRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [weeklyHours, setWeeklyHours] = useState(defaultWeeklyHours || 8);
  const [checkInNote, setCheckInNote] = useState('');
  const [missedDays, setMissedDays] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  useEffect(() => {
    api
      .getLatestStudyPlan()
      .then((res) => {
        setPlan(res.studyPlan);
        if (res.studyPlan) {
          setWeeklyHours(res.studyPlan.weeklyHours);
          setCheckInNote(res.studyPlan.accountability.checkInNote);
        }
      })
      .catch((err) => onError((err as Error).message))
      .finally(() => setLoading(false));
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setNotice(null);
    onError(null);
    try {
      const res = await api.generateStudyPlan({
        weeklyHours,
        checkInNote: checkInNote.trim() || undefined,
        missedDays: missedDays.length > 0 ? missedDays : undefined,
      });
      setPlan(res.studyPlan);
      setNotice('Generated and saved your weekly study schedule.');
    } catch (err) {
      onError((err as Error).message || 'Could not generate study schedule.');
    } finally {
      setGenerating(false);
    }
  };

  const handleToggleBlock = async (blockId: string) => {
    if (!plan) return;
    const nextBlocks = plan.blocks.map((b) =>
      b.id === blockId ? { ...b, completed: !b.completed } : b
    );
    setPlan({ ...plan, blocks: nextBlocks });
    try {
      const res = await api.updateStudyPlan(plan.id, { blocks: nextBlocks });
      setPlan(res.studyPlan);
    } catch (err) {
      onError((err as Error).message);
    }
  };

  const handleSaveCheckIn = async () => {
    if (!plan) return;
    setSavingNote(true);
    setNotice(null);
    onError(null);
    try {
      const res = await api.updateStudyPlan(plan.id, { checkInNote });
      setPlan(res.studyPlan);
      setNotice('Accountability check-in saved.');
    } catch (err) {
      onError((err as Error).message);
    } finally {
      setSavingNote(false);
    }
  };

  const toggleMissedDay = (day: string) => {
    setMissedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const totalHours = (plan?.blocks ?? []).reduce((acc, b) => acc + b.durationHours, 0);
  const doneCount = (plan?.blocks ?? []).filter((b) => b.completed).length;

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-800 pb-3">
        <h2 className="text-lg font-bold text-white">Weekly Study Scheduler &amp; Accountability</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Turns your active roadmap backlog into balanced daily blocks sized to your weekly hour budget.
        </p>
      </div>

      {notice && (
        <div className="p-3 rounded-lg bg-emerald-950/50 border border-emerald-800/70 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      <form onSubmit={handleGenerate} className="rounded-xl bg-[#0B1220] border border-slate-800 p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-3">
            <label htmlFor="sched-hours" className="block text-xs font-medium text-slate-300 mb-1.5">
              Weekly study hours
            </label>
            <input
              id="sched-hours"
              type="number"
              min={2}
              max={40}
              value={weeklyHours}
              onChange={(e) => setWeeklyHours(Number(e.target.value) || 8)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm font-mono tabular-nums text-slate-100"
            />
          </div>
          <div className="md:col-span-9">
            <p className="text-xs font-medium text-slate-300 mb-1.5">Skip unavailable days (optional)</p>
            <div className="flex flex-wrap gap-2">
              {days.map((d) => {
                const skipped = missedDays.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleMissedDay(d)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs border transition-colors cursor-pointer ${
                      skipped
                        ? 'bg-rose-950/40 border-rose-500/40 text-rose-300 line-through'
                        : 'bg-[#060B14] border-slate-700 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {d.slice(0, 3)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={generating}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} />
            <span>{generating ? 'Building schedule...' : plan ? 'Re-plan Week' : 'Generate Weekly Plan'}</span>
          </button>
        </div>
      </form>

      {loading ? (
        <div className="h-56 rounded-xl bg-[#0B1220] border border-slate-800 animate-pulse" />
      ) : !plan ? (
        <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-10 text-center">
          <Calendar className="w-8 h-8 text-cyan-400/70 mx-auto mb-3" />
          <p className="text-sm font-medium text-white mb-1">No active weekly plan yet</p>
          <p className="text-xs text-slate-400">
            Generate a week of concrete Learn, Practice, Build, and Review blocks linked straight to your roadmap.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs text-cyan-400">{plan.weekLabel}</p>
              <p className="text-sm font-medium text-white mt-0.5">{plan.accountability.streakTarget}</p>
              <p className="text-xs text-slate-400 mt-1">{plan.accountability.blockerAdvice}</p>
              {plan.fallbackReason && (
                <p className="text-xs text-amber-300 mt-2">Fallback: {plan.fallbackReason}</p>
              )}
            </div>
            <div className="text-right shrink-0 font-mono tabular-nums">
              <p className="text-xl font-bold text-white">
                {doneCount}/{plan.blocks.length}
              </p>
              <p className="text-xs text-slate-400">{totalHours.toFixed(1)} hrs scheduled</p>
            </div>
          </div>

          <div className="rounded-xl bg-[#0B1220] border border-slate-800 divide-y divide-slate-800/80">
            {plan.blocks.map((blk) => (
              <div key={blk.id} className="p-4 sm:p-5 flex items-start gap-3.5">
                <button
                  type="button"
                  onClick={() => handleToggleBlock(blk.id)}
                  aria-label={`Mark ${blk.focusTitle} as ${blk.completed ? 'incomplete' : 'complete'}`}
                  className="mt-0.5 text-slate-400 hover:text-emerald-400 shrink-0 cursor-pointer"
                >
                  {blk.completed ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <Circle className="w-5 h-5" />
                  )}
                </button>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-slate-400 font-mono tabular-nums mb-0.5">
                    {blk.day} · {blk.activityType} · {blk.durationHours}h · {blk.skillName}
                  </p>
                  <p
                    className={`text-sm font-semibold ${
                      blk.completed ? 'text-slate-500 line-through' : 'text-white'
                    }`}
                  >
                    {blk.focusTitle}
                  </p>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">{blk.goal}</p>
                </div>
              </div>
            ))}
          </div>

          <section className="rounded-xl bg-[#0B1220] border border-slate-800 p-5 space-y-3">
            <label htmlFor="sched-checkin" className="block text-xs font-semibold text-slate-200">
              Accountability Check-In &amp; Reflection
            </label>
            <textarea
              id="sched-checkin"
              rows={2}
              value={checkInNote}
              onChange={(e) => setCheckInNote(e.target.value)}
              placeholder="What slowed you down this week? What win are you proud of?"
              className="w-full px-3 py-2 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100 placeholder-slate-500"
            />
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                {plan.accountability.lastCheckInAt
                  ? `Last saved ${new Date(plan.accountability.lastCheckInAt).toLocaleDateString()}`
                  : 'Not saved yet'}
              </span>
              <button
                type="button"
                disabled={savingNote}
                onClick={handleSaveCheckIn}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingNote ? 'Saving...' : 'Save Check-In'}</span>
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
