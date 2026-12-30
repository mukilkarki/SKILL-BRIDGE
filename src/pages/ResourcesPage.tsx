import React, { useEffect, useState } from 'react';
import { ExternalLink, Plus, Search, Sparkles, X } from 'lucide-react';
import { api } from '../lib/api.ts';
import { useAuthRouter } from '../context/AuthContext.tsx';
import { WorkspaceLayout } from '../components/WorkspaceLayout.tsx';
import type { CareerTrack, LearningResource, RagRetrievedChunk } from '../types/nexora.ts';

export const ResourcesPage: React.FC = () => {
  const { profile, navigate } = useAuthRouter();
  const [careers, setCareers] = useState<CareerTrack[]>([]);
  const [resources, setResources] = useState<LearningResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [careerFilter, setCareerFilter] = useState<string>(profile?.selectedCareerId || 'all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all');
  const [searchText, setSearchText] = useState('');

  // RAG query state
  const [ragQuery, setRagQuery] = useState('');
  const [ragLoading, setRagLoading] = useState(false);
  const [ragResult, setRagResult] = useState<{
    retrievalMethod: 'vector' | 'keyword';
    retrieved: RagRetrievedChunk[];
    synthesis: {
      mode: string;
      fallbackReason: string | null;
      answer: string;
      keyTakeaways: string[];
      citedResourceIds: string[];
    } | null;
  } | null>(null);

  // Resource ingestion modal/drawer state
  const [showIngest, setShowIngest] = useState(false);
  const [ingesting, setIngesting] = useState(false);
  const [ingestMessage, setIngestMessage] = useState<string | null>(null);
  const [ingestForm, setIngestForm] = useState({
    skillId: '',
    title: '',
    provider: '',
    url: '',
    topic: '',
    difficulty: 'Beginner' as 'Beginner' | 'Intermediate' | 'Advanced',
    resourceType: 'Documentation' as 'Documentation' | 'Tutorial' | 'Course' | 'Practice' | 'Video',
    description: '',
    documentContent: '',
  });

  useEffect(() => {
    api
      .listCareers(true)
      .then((res) => {
        setCareers(res.careers);
        const firstSkill = res.careers[0]?.skills?.[0]?.skillId ?? '';
        setIngestForm((f) => ({ ...f, skillId: f.skillId || firstSkill }));
      })
      .catch(() => {});
  }, []);

  const fetchResources = () => {
    setLoading(true);
    api
      .listResources({
        careerId: careerFilter,
        resourceType: typeFilter,
        difficulty: difficultyFilter,
        search: searchText,
      })
      .then((res) => setResources(res.resources))
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchResources();
  }, [careerFilter, typeFilter, difficultyFilter]);

  const handleRagSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ragQuery.trim().length < 2) return;
    setRagLoading(true);
    setError(null);
    try {
      const res = await api.queryRag({
        query: ragQuery.trim(),
        careerId: careerFilter !== 'all' ? careerFilter : undefined,
        topK: 5,
        synthesizeWithAi: true,
      });
      setRagResult(res);
    } catch (err) {
      setError((err as Error).message || 'RAG search failed.');
    } finally {
      setRagLoading(false);
    }
  };

  const handleIngest = async (e: React.FormEvent) => {
    e.preventDefault();
    setIngesting(true);
    setError(null);
    setIngestMessage(null);
    try {
      const res = await api.ingestResource(ingestForm);
      setIngestMessage(
        `Ingested "${res.resource.title}" (${res.chunksCreated} chunk(s), ${res.embeddingsGenerated} vector embedding(s)).`
      );
      setIngestForm((f) => ({
        ...f,
        title: '',
        provider: '',
        url: '',
        topic: '',
        description: '',
        documentContent: '',
      }));
      fetchResources();
    } catch (err) {
      setError((err as Error).message || 'Could not ingest resource.');
    } finally {
      setIngesting(false);
    }
  };

  const allSkills = careers.flatMap((c) =>
    (c.skills ?? []).map((s) => ({ id: s.skillId, label: `${c.name} — ${s.name}` }))
  );

  return (
    <WorkspaceLayout
      title="Learning Resources & RAG Search"
      subtitle="Explore verified curated documentation, courses, and tutorials—or query our Retrieval-Augmented Generation pipeline for grounded study answers with citations."
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/agents?agent=scout')}
            className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>Live Web Scout</span>
          </button>
          <button
            type="button"
            onClick={() => setShowIngest((v) => !v)}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 whitespace-nowrap cursor-pointer"
          >
            {showIngest ? <X className="w-4 h-4 shrink-0" /> : <Plus className="w-4 h-4 shrink-0" />}
            <span>{showIngest ? 'Close Form' : 'Ingest Resource'}</span>
          </button>
        </div>
      }
    >
      {error && (
        <div role="alert" className="mb-6 p-4 rounded-lg bg-rose-950/50 border border-rose-800 text-sm text-rose-200">
          {error}
        </div>
      )}
      {ingestMessage && (
        <div className="mb-6 p-4 rounded-lg bg-emerald-950/50 border border-emerald-800 text-sm text-emerald-200">
          {ingestMessage}
        </div>
      )}

      {/* Optional Resource Ingestion Form */}
      {showIngest && (
        <form
          onSubmit={handleIngest}
          className="mb-8 rounded-xl bg-[#0B1220] border border-cyan-500/40 p-6 space-y-4"
        >
          <div>
            <h2 className="text-base font-semibold text-white">Curated Resource &amp; RAG Chunk Ingestion</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Add a verified external reference and optional study text. SKILL BRIDGE normalizes, splits into overlapping
              chunks, generates vector embeddings when configured, and preserves full source metadata.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label htmlFor="ing-skill" className="block text-xs font-medium text-slate-300 mb-1">
                Associated Skill
              </label>
              <select
                id="ing-skill"
                value={ingestForm.skillId}
                onChange={(e) => setIngestForm({ ...ingestForm, skillId: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#060B14] border border-slate-700 text-xs text-slate-100"
              >
                {allSkills.map((sk) => (
                  <option key={sk.id} value={sk.id}>
                    {sk.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ing-title" className="block text-xs font-medium text-slate-300 mb-1">
                Resource Title
              </label>
              <input
                id="ing-title"
                required
                value={ingestForm.title}
                onChange={(e) => setIngestForm({ ...ingestForm, title: e.target.value })}
                placeholder="e.g. Official Rust Embedded Book"
                className="w-full px-3 py-2 rounded-lg bg-[#060B14] border border-slate-700 text-xs text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="ing-provider" className="block text-xs font-medium text-slate-300 mb-1">
                Provider / Publisher
              </label>
              <input
                id="ing-provider"
                required
                value={ingestForm.provider}
                onChange={(e) => setIngestForm({ ...ingestForm, provider: e.target.value })}
                placeholder="e.g. Mozilla / PyTorch / Arduino"
                className="w-full px-3 py-2 rounded-lg bg-[#060B14] border border-slate-700 text-xs text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="ing-url" className="block text-xs font-medium text-slate-300 mb-1">
                Verified URL (https://)
              </label>
              <input
                id="ing-url"
                type="url"
                required
                value={ingestForm.url}
                onChange={(e) => setIngestForm({ ...ingestForm, url: e.target.value })}
                placeholder="https://developer.mozilla.org/..."
                className="w-full px-3 py-2 rounded-lg bg-[#060B14] border border-slate-700 text-xs text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="ing-type" className="block text-xs font-medium text-slate-300 mb-1">
                Resource Type
              </label>
              <select
                id="ing-type"
                value={ingestForm.resourceType}
                onChange={(e) =>
                  setIngestForm({
                    ...ingestForm,
                    resourceType: e.target.value as typeof ingestForm.resourceType,
                  })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#060B14] border border-slate-700 text-xs text-slate-100"
              >
                <option value="Documentation">Documentation</option>
                <option value="Tutorial">Tutorial</option>
                <option value="Course">Course</option>
                <option value="Practice">Practice</option>
                <option value="Video">Video</option>
              </select>
            </div>
            <div>
              <label htmlFor="ing-diff" className="block text-xs font-medium text-slate-300 mb-1">
                Difficulty
              </label>
              <select
                id="ing-diff"
                value={ingestForm.difficulty}
                onChange={(e) =>
                  setIngestForm({
                    ...ingestForm,
                    difficulty: e.target.value as typeof ingestForm.difficulty,
                  })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#060B14] border border-slate-700 text-xs text-slate-100"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ing-topic" className="block text-xs font-medium text-slate-300 mb-1">
                Core Topic Summary
              </label>
              <input
                id="ing-topic"
                required
                value={ingestForm.topic}
                onChange={(e) => setIngestForm({ ...ingestForm, topic: e.target.value })}
                placeholder="e.g. Async/await, Promises, and error handling"
                className="w-full px-3 py-2 rounded-lg bg-[#060B14] border border-slate-700 text-xs text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="ing-desc" className="block text-xs font-medium text-slate-300 mb-1">
                Short Description
              </label>
              <input
                id="ing-desc"
                required
                value={ingestForm.description}
                onChange={(e) => setIngestForm({ ...ingestForm, description: e.target.value })}
                placeholder="Why this resource helps students learn the skill"
                className="w-full px-3 py-2 rounded-lg bg-[#060B14] border border-slate-700 text-xs text-slate-100"
              />
            </div>
          </div>

          <div>
            <label htmlFor="ing-content" className="block text-xs font-medium text-slate-300 mb-1">
              Optional Document Excerpt / Study Notes (chunked for RAG retrieval)
            </label>
            <textarea
              id="ing-content"
              rows={3}
              value={ingestForm.documentContent}
              onChange={(e) => setIngestForm({ ...ingestForm, documentContent: e.target.value })}
              placeholder="Paste clean, permitted study notes or documentation excerpts to index into RAG chunks..."
              className="w-full px-3 py-2 rounded-lg bg-[#060B14] border border-slate-700 text-xs text-slate-100"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={ingesting}
              className="px-5 py-2 rounded-lg text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
            >
              {ingesting ? 'Chunking & Indexing...' : 'Ingest & Index Resource'}
            </button>
          </div>
        </form>
      )}

      {/* Live RAG Semantic & Keyword Search Panel */}
      <section className="mb-8 rounded-xl bg-[#0B1220] border border-slate-800 p-6">
        <div className="mb-4">
          <p className="text-xs font-medium text-cyan-400 mb-1">Retrieval-Augmented Study Assistant</p>
          <h2 className="text-lg font-bold text-white">Search Grounded Technical Context</h2>
          <p className="text-xs text-slate-400 mt-1">
            Retrieves chunks strictly from our verified resource library using vector similarity or keyword fallback,
            then summarizes with explicit source citations.
          </p>
        </div>

        <form onSubmit={handleRagSearch} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={ragQuery}
              onChange={(e) => setRagQuery(e.target.value)}
              placeholder="Ask a topic question, e.g. 'How do I2C pull-up resistors work?' or 'Why use TypeScript generics?'"
              className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#060B14] border border-slate-700 text-sm text-slate-100 placeholder-slate-500"
            />
          </div>
          <button
            type="submit"
            disabled={ragLoading || ragQuery.trim().length < 2}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>{ragLoading ? 'Retrieving...' : 'Retrieve & Explain'}</span>
          </button>
        </form>

        {ragResult && (
          <div className="mt-6 pt-6 border-t border-slate-800 space-y-5">
            {ragResult.synthesis && (
              <div className="p-5 rounded-lg bg-[#060B14] border border-indigo-500/40 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-indigo-300">
                    {ragResult.synthesis.mode === 'ai_enhanced'
                      ? 'AI-Generated Synthesis (Strictly Grounded in Retrieved Chunks)'
                      : 'Rule-Based Retrieval Summary (AI Fallback)'}
                  </span>
                  <span className="font-mono text-slate-400">
                    Retrieval: {ragResult.retrievalMethod === 'vector' ? 'Vector Similarity' : 'Keyword Fallback'}
                  </span>
                </div>
                {ragResult.synthesis.fallbackReason && (
                  <p className="text-xs text-amber-300">{ragResult.synthesis.fallbackReason}</p>
                )}
                <p className="text-sm text-slate-200 leading-relaxed">{ragResult.synthesis.answer}</p>
                {ragResult.synthesis.keyTakeaways.length > 0 && (
                  <ul className="list-disc pl-5 text-xs text-slate-300 space-y-1">
                    {ragResult.synthesis.keyTakeaways.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div>
              <p className="text-xs font-medium text-slate-400 mb-3">
                Retrieved Curated Chunks ({ragResult.retrieved.length})
              </p>
              {ragResult.retrieved.length === 0 ? (
                <p className="text-sm text-slate-400">No matching curated passages found for this query.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {ragResult.retrieved.map((chunk) => (
                    <div key={chunk.chunkId} className="p-4 rounded-lg bg-[#060B14] border border-slate-800">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-400 mb-1">
                        <span>
                          {chunk.skillName} · {chunk.provider}
                        </span>
                        <span className="font-mono tabular-nums text-cyan-400">
                          Match {(chunk.similarityScore * 100).toFixed(0)}%
                        </span>
                      </div>
                      <a
                        href={chunk.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-white hover:text-cyan-300 underline mb-2"
                      >
                        <span>{chunk.title}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </a>
                      <p className="text-xs text-slate-300 leading-relaxed">{chunk.excerpt}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Filterable Curated Resource Library */}
      <section>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-lg font-bold text-white">Verified Curated Library</h2>
            <p className="text-xs text-slate-400">
              All items below are human-verified external links—distinct from AI-synthesized notes above.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by career track"
              value={careerFilter}
              onChange={(e) => setCareerFilter(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-slate-100"
            >
              <option value="all">All careers</option>
              {careers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by resource type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-slate-100"
            >
              <option value="all">All types</option>
              <option value="Documentation">Documentation</option>
              <option value="Tutorial">Tutorial</option>
              <option value="Course">Course</option>
              <option value="Practice">Practice</option>
              <option value="Video">Video</option>
            </select>

            <select
              aria-label="Filter by difficulty"
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-slate-100"
            >
              <option value="all">All difficulties</option>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                fetchResources();
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Filter by keyword..."
                className="px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-xs text-slate-100 placeholder-slate-500 w-40 sm:w-48"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
              >
                Filter
              </button>
            </form>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-44 rounded-xl bg-[#0B1220] border border-slate-800 animate-pulse" />
            ))}
          </div>
        ) : resources.length === 0 ? (
          <div className="rounded-xl bg-[#0B1220] border border-slate-800 p-8 text-center text-sm text-slate-400">
            No curated resources match your current filters. Try clearing your filter selection.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {resources.map((res) => (
              <article
                key={res.id}
                className="rounded-xl bg-[#0B1220] border border-slate-800 p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mb-1.5">
                    <span className="text-cyan-400 font-medium">{res.skillName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{res.resourceType}</span>
                    <span aria-hidden="true">·</span>
                    <span>{res.difficulty}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-400">Verified Curated</span>
                  </div>
                  <h3 className="text-base font-semibold text-white mb-1">{res.title}</h3>
                  <p className="text-xs text-slate-400 mb-2">
                    Provider: {res.provider} · {res.sourceMetadata.licenseOrAccess}
                  </p>
                  <p className="text-sm text-slate-300 leading-relaxed mb-3">{res.description}</p>
                  {res.reasonForRecommendation && (
                    <p className="text-xs text-slate-400 pt-2.5 border-t border-slate-800/70">
                      <span className="text-slate-300 font-medium">Why recommended: </span>
                      {res.reasonForRecommendation}
                    </p>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/70 flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500 truncate">{res.topic}</span>
                  <a
                    href={res.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-400 hover:text-cyan-300 whitespace-nowrap shrink-0"
                  >
                    <span>Open Source</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </WorkspaceLayout>
  );
};
