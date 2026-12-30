import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Check,
  ExternalLink,
  GitBranch,
  Globe,
  Search,
  Trash2,
} from 'lucide-react';
import { api } from '../../lib/api.ts';
import type {
  AgentSession,
  SavedDiscovery,
  ScoutDiscoveryItem,
  ScoutSearchPayload,
  SkillGapItem,
} from '../../types/nexora.ts';

interface ScoutPanelProps {
  session: AgentSession | null;
  topGaps: SkillGapItem[];
  initialSkill?: string;
  onSessionUpdated: (session: AgentSession) => void;
  onError: (msg: string | null) => void;
}

export const ScoutPanel: React.FC<ScoutPanelProps> = ({
  session,
  topGaps,
  initialSkill,
  onSessionUpdated,
  onError,
}) => {
  const defaultSkill = initialSkill || topGaps[0]?.skillName || '';
  const [query, setQuery] = useState(
    defaultSkill
      ? `Best free popular courses and beginner GitHub projects for ${defaultSkill}`
      : 'Best free popular courses and hands-on GitHub projects for college students'
  );
  const [focusSkill, setFocusSkill] = useState(defaultSkill);
  const [freeFirst, setFreeFirst] = useState(true);
  const [includePaidCertificates, setIncludePaidCertificates] = useState(true);
  const [includeGithubProjects, setIncludeGithubProjects] = useState(true);
  const [difficulty, setDifficulty] = useState<'All' | 'Beginner' | 'Intermediate' | 'Advanced'>('All');
  const [targetKind, setTargetKind] = useState<'all' | 'course' | 'project'>('all');
  const [loading, setLoading] = useState(false);

  const [savedList, setSavedList] = useState<SavedDiscovery[]>([]);
  const [viewMode, setViewMode] = useState<'search' | 'saved'>('search');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadSaved = () => {
    api
      .listDiscoveries()
      .then((res) => setSavedList(res.discoveries))
      .catch(() => {});
  };

  useEffect(() => {
    loadSaved();
  }, []);

  useEffect(() => {
    if (initialSkill) {
      setFocusSkill(initialSkill);
      setQuery(`Best free popular courses and beginner GitHub projects for ${initialSkill}`);
    }
  }, [initialSkill]);

  const savedByUrl = new Map(savedList.map((d) => [d.url.toLowerCase(), d]));

  const latestAssistant = [...(session?.messages ?? [])]
    .reverse()
    .find((m) => m.role === 'assistant' && m.structuredPayload);
  const scoutPayload = latestAssistant?.structuredPayload as ScoutSearchPayload | undefined;

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim().length < 2) return;
    setLoading(true);
    setNotice(null);
    onError(null);
    try {
      const res = await api.runScoutAgent({
        sessionId: session?.id,
        query: query.trim(),
        focusSkill: focusSkill.trim(),
        freeFirst,
        includePaidCertificates,
        includeGithubProjects,
        difficulty,
        targetKind,
      });
      onSessionUpdated(res.session);
      setViewMode('search');
    } catch (err) {
      onError((err as Error).message || 'Course & project search failed.');
    } finally {
      setLoading(false);
    }
  };

  const ensureBookmarked = async (item: ScoutDiscoveryItem): Promise<SavedDiscovery> => {
    const existing = savedByUrl.get(item.url.toLowerCase());
    if (existing) return existing;
    const created = await api.saveDiscovery({
      kind: item.kind,
      title: item.title,
      provider: item.provider,
      url: item.url,
      costTier: item.costTier,
      popularityNote: item.popularityNote,
      skillId: item.skillId,
      skillName: item.skillName,
      difficulty: item.difficulty,
      description: item.description,
      rankingScore: item.ranking.totalScore,
      sourceMetadata: {
        origin: item.origin,
        hasCertificate: item.hasCertificate,
        isGithubRepo: item.isGithubRepo,
      },
    });
    loadSaved();
    return created.discovery;
  };

  const handleBookmark = async (item: ScoutDiscoveryItem) => {
    setBusyKey(`bm-${item.id}`);
    setNotice(null);
    onError(null);
    try {
      await ensureBookmarked(item);
      setNotice(`Saved "${item.title}" to your bookmarks.`);
    } catch (err) {
      onError((err as Error).message);
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveToLibrary = async (item: ScoutDiscoveryItem) => {
    setBusyKey(`lib-${item.id}`);
    setNotice(null);
    onError(null);
    try {
      const disc = await ensureBookmarked(item);
      await api.saveDiscoveryToLibrary(disc.id);
      loadSaved();
      setNotice(`Added "${item.title}" to your Learning Library & RAG index.`);
    } catch (err) {
      onError((err as Error).message);
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveToRoadmap = async (item: ScoutDiscoveryItem) => {
    setBusyKey(`rm-${item.id}`);
    setNotice(null);
    onError(null);
    try {
      const disc = await ensureBookmarked(item);
      await api.saveDiscoveryToRoadmap(disc.id, item.estimatedHours);
      loadSaved();
      setNotice(`Added "${item.title}" directly to your active Roadmap.`);
    } catch (err) {
      onError((err as Error).message);
    } finally {
      setBusyKey(null);
    }
  };

  const handleSavedAction = async (disc: SavedDiscovery, target: 'library' | 'roadmap' | 'delete') => {
    setBusyKey(`${target}-${disc.id}`);
    setNotice(null);
    onError(null);
    try {
      if (target === 'delete') {
        await api.deleteDiscovery(disc.id);
        setNotice(`Removed "${disc.title}" from bookmarks.`);
      } else if (target === 'library') {
        await api.saveDiscoveryToLibrary(disc.id);
        setNotice(`Saved "${disc.title}" to your Learning Library.`);
      } else {
        await api.saveDiscoveryToRoadmap(disc.id);
        setNotice(`Added "${disc.title}" to your active Roadmap.`);
      }
      loadSaved();
    } catch (err) {
      onError((err as Error).message);
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation: Search vs Saved Bookmarks */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-lg font-bold text-white">Course &amp; Project Scout</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Searches the live web for top-ranked courses and GitHub repositories with verified source links.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('search')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
              viewMode === 'search'
                ? 'bg-blue-600/20 text-cyan-300 border border-blue-500/40'
                : 'text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            Live Search
          </button>
          <button
            type="button"
            onClick={() => setViewMode('saved')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors font-mono tabular-nums ${
              viewMode === 'saved'
                ? 'bg-blue-600/20 text-cyan-300 border border-blue-500/40'
                : 'text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            Saved ({savedList.length})
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-lg bg-emerald-950/50 border border-emerald-800/80 text-xs text-emerald-200 flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{notice}</span>
        </div>
      )}

      {viewMode === 'search' ? (
        <>
          <form onSubmit={handleSearch} className="rounded-xl bg-[#0B1220] border border-slate-800 p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-8">
                <label htmlFor="scout-query" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Search query
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="scout-query"
                    type="text"
                    required
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="e.g. Best free TypeScript & React courses with GitHub projects"
                    className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>
              <div className="md:col-span-4">
                <label htmlFor="scout-skill" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Target skill gap
                </label>
                <input
                  id="scout-skill"
                  type="text"
                  list="scout-gap-skills"
                  value={focusSkill}
                  onChange={(e) => setFocusSkill(e.target.value)}
                  placeholder="e.g. React, SQL, Embedded C"
                  className="w-full px-3 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                />
                <datalist id="scout-gap-skills">
                  {topGaps.map((g) => (
                    <option key={g.skillId} value={g.skillName} />
                  ))}
                </datalist>
              </div>
            </div>

            {topGaps.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-400">
                <span>Quick gap focus:</span>
                {topGaps.slice(0, 4).map((g) => (
                  <button
                    key={g.skillId}
                    type="button"
                    onClick={() => {
                      setFocusSkill(g.skillName);
                      setQuery(`Best free popular courses and beginner GitHub projects for ${g.skillName}`);
                    }}
                    className="text-cyan-400 hover:text-cyan-300 underline underline-offset-2 cursor-pointer"
                  >
                    {g.skillName}
                  </button>
                ))}
              </div>
            )}

            <div className="pt-3 border-t border-slate-800/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={freeFirst}
                    onChange={(e) => setFreeFirst(e.target.checked)}
                    className="accent-cyan-500"
                  />
                  <span>Free first</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includePaidCertificates}
                    onChange={(e) => setIncludePaidCertificates(e.target.checked)}
                    className="accent-cyan-500"
                  />
                  <span>Paid certificates</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeGithubProjects}
                    onChange={(e) => setIncludeGithubProjects(e.target.checked)}
                    className="accent-cyan-500"
                  />
                  <span>GitHub projects</span>
                </label>
                <select
                  aria-label="Filter resource type"
                  value={targetKind}
                  onChange={(e) => setTargetKind(e.target.value as typeof targetKind)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#060B14] border border-slate-700 text-xs text-slate-200"
                >
                  <option value="all">Courses &amp; projects</option>
                  <option value="course">Courses only</option>
                  <option value="project">Projects only</option>
                </select>
                <select
                  aria-label="Filter difficulty"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#060B14] border border-slate-700 text-xs text-slate-200"
                >
                  <option value="All">All levels</option>
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={loading || query.trim().length < 2}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                <Globe className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                <span>{loading ? 'Searching live web...' : 'Scout & Rank'}</span>
              </button>
            </div>
          </form>

          {/* Search Status & Results */}
          {loading ? (
            <div className="space-y-4">
              <div className="text-xs text-cyan-400">
                Searching live web sources, verifying citations, and applying the 5-factor ranking rubric...
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-56 rounded-xl bg-[#0B1220] border border-slate-800 animate-pulse" />
                ))}
              </div>
            </div>
          ) : !scoutPayload ? (
            <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-10 text-center">
              <Globe className="w-8 h-8 text-cyan-400/70 mx-auto mb-3" />
              <p className="text-sm font-medium text-white mb-1">Find verified courses and hands-on repos</p>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Every live result is grounded against real web search citations and ranked by free access, popularity,
                skill-gap match, beginner-friendly GitHub projects, and credential options.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Source mode summary */}
              <div className="rounded-lg bg-[#0B1220] border border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="space-y-0.5">
                  <p className={latestAssistant?.mode === 'live_search_grounded' ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'}>
                    {latestAssistant?.mode === 'live_search_grounded'
                      ? 'Live Web Search · Verified Search Citations'
                      : 'Curated Catalog Fallback (Live web search offline)'}
                  </p>
                  <p className="text-slate-300">{latestAssistant?.content}</p>
                </div>
                <span className="font-mono tabular-nums text-slate-400 shrink-0">
                  {scoutPayload.results.length} ranked · {scoutPayload.citations.length} citations
                </span>
              </div>

              {scoutPayload.results.length === 0 ? (
                <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-8 text-center text-sm text-slate-400">
                  No results matched those strict filters. Try allowing paid certificates or switching difficulty to All levels.
                </div>
              ) : (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  {scoutPayload.results.map((item) => {
                    const saved = savedByUrl.get(item.url.toLowerCase());
                    const isInRoadmap = Boolean(saved?.savedToRoadmapItemId);
                    const isInLibrary = Boolean(saved?.savedToResourceId);
                    return (
                      <article
                        key={item.id}
                        className="rounded-xl bg-[#0B1220] border border-slate-800 p-5 flex flex-col justify-between gap-4"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3 mb-2">
                            <p className="text-xs text-slate-400">
                              <span className="text-cyan-400 font-medium capitalize">{item.kind}</span>
                              {' · '}
                              <span className={item.costTier === 'free' ? 'text-emerald-400' : item.costTier === 'freemium' ? 'text-amber-300' : 'text-indigo-300'}>
                                {item.costTier === 'free' ? 'Free' : item.costTier === 'freemium' ? 'Freemium' : 'Paid Cert'}
                              </span>
                              {' · '}
                              <span>{item.difficulty}</span>
                              {' · '}
                              <span className="font-mono tabular-nums">{item.estimatedHours}h</span>
                              {item.isGithubRepo ? ' · GitHub' : ''}
                            </p>
                            <span className="font-mono tabular-nums text-sm font-bold text-white shrink-0">
                              {item.ranking.totalScore}
                              <span className="text-[11px] font-normal text-slate-500">/100</span>
                            </span>
                          </div>

                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-start gap-1.5 text-base font-semibold text-white hover:text-cyan-300 transition-colors"
                          >
                            <span>{item.title}</span>
                            <ExternalLink className="w-3.5 h-3.5 mt-1 shrink-0 text-cyan-400" />
                          </a>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {item.provider} · {item.skillName} · {item.popularityNote}
                          </p>
                          <p className="text-sm text-slate-300 leading-relaxed mt-2.5">{item.description}</p>
                          <p className="text-xs text-slate-400 mt-2">
                            <span className="text-slate-200 font-medium">Why ranked high: </span>
                            {item.whyRecommended}
                          </p>

                          {/* Transparent 5-Factor Score Strip */}
                          <div className="mt-3 pt-3 border-t border-slate-800/80 grid grid-cols-3 sm:grid-cols-5 gap-2 text-[11px] font-mono tabular-nums">
                            <div>
                              <span className="block text-slate-500">Free</span>
                              <span className="text-slate-200">{item.ranking.freeAccessScore}</span>
                            </div>
                            <div>
                              <span className="block text-slate-500">Pop.</span>
                              <span className="text-slate-200">{item.ranking.popularityScore}</span>
                            </div>
                            <div>
                              <span className="block text-slate-500">Gap</span>
                              <span className="text-cyan-300">{item.ranking.skillGapMatchScore}</span>
                            </div>
                            <div>
                              <span className="block text-slate-500">GitHub</span>
                              <span className="text-slate-200">{item.ranking.handsOnGithubScore}</span>
                            </div>
                            <div>
                              <span className="block text-slate-500">Cert</span>
                              <span className="text-slate-200">{item.ranking.credentialBonusScore}</span>
                            </div>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={busyKey === `rm-${item.id}` || isInRoadmap}
                            onClick={() => handleSaveToRoadmap(item)}
                            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                              isInRoadmap
                                ? 'bg-emerald-600/15 text-emerald-300 border border-emerald-500/30 cursor-default'
                                : 'bg-blue-600 hover:bg-blue-500 text-white'
                            }`}
                          >
                            {isInRoadmap ? <Check className="w-3.5 h-3.5" /> : <GitBranch className="w-3.5 h-3.5" />}
                            <span>{isInRoadmap ? 'In Roadmap' : 'Save to Roadmap'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={busyKey === `lib-${item.id}` || isInLibrary}
                            onClick={() => handleSaveToLibrary(item)}
                            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg text-xs font-medium cursor-pointer border transition-colors ${
                              isInLibrary
                                ? 'border-emerald-500/30 text-emerald-300 bg-emerald-600/10 cursor-default'
                                : 'border-slate-700 text-slate-200 hover:border-slate-500'
                            }`}
                          >
                            {isInLibrary ? <Check className="w-3.5 h-3.5" /> : <BookOpen className="w-3.5 h-3.5" />}
                            <span>{isInLibrary ? 'In Library' : 'Save to Library'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={busyKey === `bm-${item.id}` || Boolean(saved)}
                            onClick={() => handleBookmark(item)}
                            className="inline-flex items-center justify-center gap-1 px-2.5 py-2 sm:py-1.5 rounded-lg text-xs text-slate-300 hover:text-white border border-slate-800 hover:border-slate-600 cursor-pointer sm:ml-auto"
                            title={saved ? 'Bookmarked' : 'Bookmark discovery'}
                          >
                            {saved ? <BookmarkCheck className="w-3.5 h-3.5 text-cyan-400" /> : <Bookmark className="w-3.5 h-3.5" />}
                            <span>{saved ? 'Saved' : 'Save'}</span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {/* Verified Grounding Citations Footer */}
              {scoutPayload.citations.length > 0 && (
                <section className="rounded-xl bg-[#0B1220] border border-slate-800 p-5">
                  <p className="text-xs font-semibold text-slate-300 mb-3">
                    Verified Source Citations ({scoutPayload.citations.length})
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {scoutPayload.citations.map((c) => (
                      <a
                        key={c.url}
                        href={c.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#060B14] border border-slate-800 hover:border-slate-600 text-xs text-slate-300 hover:text-cyan-300 transition-colors"
                      >
                        <span className="truncate">
                          {c.title} <span className="text-slate-500">({c.domain})</span>
                        </span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </>
      ) : (
        /* Saved Discoveries Tab */
        <div className="space-y-3">
          {savedList.length === 0 ? (
            <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-10 text-center text-sm text-slate-400">
              No saved discoveries yet. Run a search and click Save, Save to Library, or Save to Roadmap.
            </div>
          ) : (
            savedList.map((disc) => (
              <div
                key={disc.id}
                className="rounded-xl bg-[#0B1220] border border-slate-800 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="text-xs text-slate-400 mb-1">
                    <span className="text-cyan-400 capitalize">{disc.kind}</span> · {disc.provider} · {disc.difficulty} ·{' '}
                    <span className="font-mono tabular-nums">Score {disc.rankingScore}</span>
                  </p>
                  <a
                    href={disc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-white hover:text-cyan-300"
                  >
                    <span>{disc.title}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2">{disc.description}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={Boolean(disc.savedToRoadmapItemId) || busyKey === `roadmap-${disc.id}`}
                    onClick={() => handleSavedAction(disc, 'roadmap')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      disc.savedToRoadmapItemId
                        ? 'bg-emerald-600/15 text-emerald-300 border border-emerald-500/30 cursor-default'
                        : 'bg-blue-600 hover:bg-blue-500 text-white'
                    }`}
                  >
                    {disc.savedToRoadmapItemId ? 'In Roadmap' : 'Add to Roadmap'}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(disc.savedToResourceId) || busyKey === `library-${disc.id}`}
                    onClick={() => handleSavedAction(disc, 'library')}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-200 border border-slate-700 hover:border-slate-500 cursor-pointer disabled:opacity-60"
                  >
                    {disc.savedToResourceId ? 'In Library' : 'Add to Library'}
                  </button>
                  <button
                    type="button"
                    disabled={busyKey === `delete-${disc.id}`}
                    onClick={() => handleSavedAction(disc, 'delete')}
                    aria-label={`Remove ${disc.title}`}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
