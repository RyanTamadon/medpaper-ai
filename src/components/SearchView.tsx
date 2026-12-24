'use client';

import React, { useState } from 'react';
import {
  Search,
  Sparkles,
  SlidersHorizontal,
  Download,
  FileDown,
  BookmarkPlus,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  CheckSquare,
  Square,
  Copy,
  Check,
  Wand2,
} from 'lucide-react';
import {
  AppSettings,
  ArticleType,
  Paper,
  QueryBuilderResult,
  SearchResponse,
  SOURCE_META,
  SortOption,
  SourceId,
} from '@/lib/types';
import { downloadTextFile, toBibTeX, toCSV, toRIS } from '@/lib/export';
import { isRtlText } from '@/lib/utils';
import PaperCard from './PaperCard';

const ALL_SOURCES: SourceId[] = [
  'pubmed',
  'europepmc',
  'openalex',
  'semanticscholar',
  'preprints',
  'clinicaltrials',
];

const QUICK_TOPICS = [
  'metformin PCOS systematic review',
  'semaglutide cardiovascular outcomes',
  'amoxicillin pediatric otitis media',
  'warfarin drug interactions',
];

interface SearchViewProps {
  settings: AppSettings;
  searchResult: SearchResponse | null;
  loading: boolean;
  onRunSearch: (params: {
    query: string;
    sources: SourceId[];
    yearFrom?: number;
    yearTo?: number;
    articleType: ArticleType;
    oaOnly: boolean;
    maxResults: number;
    sortBy: SortOption;
  }) => Promise<void>;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onSetSelectedIds: (ids: Set<string>) => void;
  savedIds: Set<string>;
  onToggleSave: (paper: Paper) => void;
  onSaveMultiple: (papers: Paper[]) => void;
  onSendToAi: (papers: Paper[]) => void;
  onToast: (msg: string, type?: 'info' | 'error' | 'success') => void;
}

export default function SearchView({
  settings,
  searchResult,
  loading,
  onRunSearch,
  selectedIds,
  onToggleSelect,
  onSetSelectedIds,
  savedIds,
  onToggleSave,
  onSaveMultiple,
  onSendToAi,
  onToast,
}: SearchViewProps) {
  const [query, setQuery] = useState(searchResult?.query || '');
  const [sources, setSources] = useState<SourceId[]>([
    'pubmed',
    'europepmc',
    'openalex',
    'semanticscholar',
    'preprints',
    'clinicaltrials',
  ]);
  const [showFilters, setShowFilters] = useState(false);
  const [yearFrom, setYearFrom] = useState('');
  const [yearTo, setYearTo] = useState('');
  const [articleType, setArticleType] = useState<ArticleType>('all');
  const [oaOnly, setOaOnly] = useState(false);
  const [maxResults, setMaxResults] = useState(15);
  const [sortBy, setSortBy] = useState<SortOption>('relevance');

  // AI Query Builder state
  const [showAiBuilder, setShowAiBuilder] = useState(false);
  const [aiTopic, setAiTopic] = useState('');
  const [aiBuilding, setAiBuilding] = useState(false);
  const [aiResult, setAiResult] = useState<QueryBuilderResult | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [zipping, setZipping] = useState(false);

  const papers = searchResult?.papers || [];
  const selectedPapers = papers.filter((p) => selectedIds.has(p.id));
  const oaPapers = papers.filter((p) => p.isOpenAccess && p.pdfUrl);

  const toggleSource = (src: SourceId) => {
    setSources((prev) =>
      prev.includes(src)
        ? prev.length > 1
          ? prev.filter((s) => s !== src)
          : prev
        : [...prev, src]
    );
  };

  const handleSubmit = async (e?: React.FormEvent, overrideQuery?: string) => {
    e?.preventDefault();
    const q = (overrideQuery ?? query).trim();
    if (!q) {
      onToast('Enter a medical/pharmacy search query first.', 'info');
      return;
    }
    if (overrideQuery) setQuery(overrideQuery);
    await onRunSearch({
      query: q,
      sources,
      yearFrom: yearFrom ? Number(yearFrom) : undefined,
      yearTo: yearTo ? Number(yearTo) : undefined,
      articleType,
      oaOnly,
      maxResults,
      sortBy,
    });
  };

  const handleBuildAiQuery = async () => {
    if (!aiTopic.trim()) return;
    setAiBuilding(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (settings.geminiApiKey) headers['x-gemini-api-key'] = settings.geminiApiKey;
      const res = await fetch('/api/ai/query-builder', {
        method: 'POST',
        headers,
        body: JSON.stringify({ topic: aiTopic.trim() }),
      });
      const data = (await res.json()) as QueryBuilderResult & { error?: string };
      if (!res.ok) throw new Error(data.error || 'AI Query Builder failed');
      setAiResult(data);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Query builder failed', 'error');
    } finally {
      setAiBuilding(false);
    }
  };

  const copyText = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 1500);
  };

  const handleBatchZip = async () => {
    const targets = selectedPapers.length > 0 ? selectedPapers : oaPapers;
    if (targets.length === 0) {
      onToast('Select at least one open-access paper to download.', 'info');
      return;
    }
    setZipping(true);
    try {
      const res = await fetch('/api/batch-zip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ papers: targets }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || 'Batch ZIP failed');
      }
      const summaryRaw = res.headers.get('X-Zip-Summary');
      const summary = summaryRaw
        ? (JSON.parse(summaryRaw) as { downloaded: number; skipped: number; total: number })
        : null;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `MedPaperAI_OA_PDFs_${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      if (summary) {
        onToast(
          `ZIP ready: ${summary.downloaded} PDF(s) downloaded, ${summary.skipped} skipped/paywalled.`,
          summary.downloaded > 0 ? 'success' : 'info'
        );
      } else {
        onToast('Batch PDF ZIP downloaded.', 'success');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Batch ZIP failed', 'error');
    } finally {
      setZipping(false);
    }
  };

  const handleExport = (format: 'ris' | 'bib' | 'csv') => {
    const targets = selectedPapers.length > 0 ? selectedPapers : papers;
    if (targets.length === 0) return;
    const stamp = new Date().toISOString().slice(0, 10);
    if (format === 'ris') {
      downloadTextFile(toRIS(targets), `medpaper-ai-${stamp}.ris`, 'application/x-research-info-systems');
    } else if (format === 'bib') {
      downloadTextFile(toBibTeX(targets), `medpaper-ai-${stamp}.bib`, 'application/x-bibtex');
    } else {
      downloadTextFile(toCSV(targets), `medpaper-ai-${stamp}.csv`, 'text/csv;charset=utf-8');
    }
    onToast(`Exported ${targets.length} paper(s) as ${format.toUpperCase()}.`, 'success');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Smart Paper Search
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Search PubMed, Europe PMC/PMC, OpenAlex, Semantic Scholar, medRxiv/bioRxiv &amp; ClinicalTrials.gov in parallel.
          </p>
        </div>
        <button
          onClick={() => setShowAiBuilder((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition shrink-0 ${
            showAiBuilder
              ? 'bg-violet-600 text-white border-violet-600'
              : 'bg-white dark:bg-slate-900 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-800/60 hover:bg-violet-50 dark:hover:bg-violet-950/40'
          }`}
        >
          <Wand2 className="w-3.5 h-3.5" />
          AI Query Builder (EN / فارسی)
        </button>
      </div>

      {/* AI Query Builder Drawer */}
      {showAiBuilder && (
        <div className="rounded-2xl border border-violet-200 dark:border-violet-800/60 bg-violet-50/50 dark:bg-violet-950/20 p-4 sm:p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-violet-900 dark:text-violet-200 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" />
                PICO &amp; Boolean / MeSH Query Builder
              </h3>
              <p className="text-xs text-violet-700/80 dark:text-violet-300/70">
                Paste a research topic or PICO question in Persian or English to generate optimized PubMed MeSH &amp; Boolean queries.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={aiTopic}
              onChange={(e) => setAiTopic(e.target.value)}
              dir={isRtlText(aiTopic) ? 'rtl' : 'ltr'}
              placeholder="مثال: تاثیر متفورمین در سندرم تخمدان پلی‌کیستیک یا semaglutide vs placebo in NAFLD"
              className="flex-1 px-3.5 py-2.5 text-sm rounded-xl border bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
            <button
              onClick={handleBuildAiQuery}
              disabled={aiBuilding || !aiTopic.trim()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold bg-violet-600 hover:bg-violet-700 text-white transition disabled:opacity-60"
            >
              {aiBuilding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              Build Queries
            </button>
          </div>

          {aiResult && (
            <div className="space-y-3 pt-2 border-t border-violet-200 dark:border-violet-800/60">
              {aiResult.note && (
                <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 rounded-lg">
                  {aiResult.note}
                </p>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <span>PubMed / MeSH Query</span>
                    <button
                      onClick={() => copyText(aiResult.pubmedQuery, 'pm')}
                      className="inline-flex items-center gap-1 text-brand-600 dark:text-brand-400"
                    >
                      {copiedField === 'pm' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copiedField === 'pm' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="text-xs font-mono text-slate-700 dark:text-slate-300 break-words">
                    {aiResult.pubmedQuery}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <span>Europe PMC / OpenAlex Query</span>
                    <button
                      onClick={() => copyText(aiResult.englishTopic, 'oa')}
                      className="inline-flex items-center gap-1 text-brand-600 dark:text-brand-400"
                    >
                      {copiedField === 'oa' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copiedField === 'oa' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="text-xs font-mono text-slate-700 dark:text-slate-300 break-words">
                    {aiResult.europePmcQuery}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {aiResult.meshTerms.map((term) => (
                    <span
                      key={term}
                      className="px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 dark:bg-violet-900/50 dark:text-violet-200"
                    >
                      MeSH: {term}
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleSubmit(undefined, aiResult.englishTopic)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-brand-600 hover:bg-brand-700 text-white transition"
                  >
                    Search English Keywords
                  </button>
                  <button
                    onClick={() => handleSubmit(undefined, aiResult.pubmedQuery)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-violet-600 hover:bg-violet-700 text-white transition"
                  >
                    Apply Boolean Query &amp; Search
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Search bar */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border bg-white dark:bg-slate-900 p-3 shadow-sm space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              dir={isRtlText(query) ? 'rtl' : 'ltr'}
              placeholder="Search drug, disease, mechanism, or Boolean query (e.g., metformin PCOS)..."
              className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border bg-slate-50 dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-sm font-medium border transition ${
                showFilters
                  ? 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-600'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span className="hidden sm:inline">Filters</span>
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-brand-600 hover:bg-brand-700 text-white transition disabled:opacity-60"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              {loading ? 'Searching…' : 'Search'}
            </button>
          </div>
        </div>

        {/* Quick filters row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 cursor-pointer font-medium">
              <input
                type="checkbox"
                checked={oaOnly}
                onChange={(e) => setOaOnly(e.target.checked)}
                className="rounded text-emerald-600 focus:ring-emerald-500"
              />
              Open Access PDF Only
            </label>

            <select
              value={articleType}
              onChange={(e) => setArticleType(e.target.value as ArticleType)}
              className="px-2.5 py-1 rounded-lg border bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 focus:outline-none"
            >
              <option value="all">All Article Types</option>
              <option value="review">Review</option>
              <option value="systematic_review">Systematic Review</option>
              <option value="rct">RCT / Clinical Trial</option>
              <option value="preprint">Preprint</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="px-2.5 py-1 rounded-lg border bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 focus:outline-none"
            >
              <option value="relevance">Sort: Relevance</option>
              <option value="citations">Sort: Most Cited</option>
              <option value="year_desc">Sort: Newest First</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-slate-400">
            <span>Try:</span>
            {QUICK_TOPICS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => handleSubmit(undefined, t)}
                className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-brand-50 dark:hover:bg-brand-950/40 text-slate-600 dark:text-slate-300 transition"
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Expanded Filters */}
        {showFilters && (
          <div className="pt-3 border-t space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-500 mb-1">Year From</label>
                <input
                  type="number"
                  min={1950}
                  max={2030}
                  value={yearFrom}
                  onChange={(e) => setYearFrom(e.target.value)}
                  placeholder="e.g. 2019"
                  className="w-full px-3 py-1.5 rounded-lg border bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Year To</label>
                <input
                  type="number"
                  min={1950}
                  max={2030}
                  value={yearTo}
                  onChange={(e) => setYearTo(e.target.value)}
                  placeholder="e.g. 2026"
                  className="w-full px-3 py-1.5 rounded-lg border bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Max Results / Source</label>
                <select
                  value={maxResults}
                  onChange={(e) => setMaxResults(Number(e.target.value))}
                  className="w-full px-3 py-1.5 rounded-lg border bg-slate-50 dark:bg-slate-950"
                >
                  <option value={10}>10 per source</option>
                  <option value={15}>15 per source</option>
                  <option value={25}>25 per source</option>
                  <option value={35}>35 per source</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-slate-500 mb-1.5">Active Databases</label>
              <div className="flex flex-wrap gap-2">
                {ALL_SOURCES.map((src) => {
                  const active = sources.includes(src);
                  return (
                    <label
                      key={src}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border cursor-pointer transition ${
                        active
                          ? SOURCE_META[src].badgeClass
                          : 'bg-slate-50 dark:bg-slate-950 text-slate-400 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={() => toggleSource(src)}
                        className="sr-only"
                      />
                      <span className="font-medium">{SOURCE_META[src].label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </form>

      {/* Per-source status strip */}
      {searchResult && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white dark:bg-slate-900 px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {searchResult.sourcesStatus.map((st) => (
              <div
                key={st.source}
                title={st.message || `${st.label}: ${st.count} results in ${st.latencyMs}ms`}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border ${
                  st.status === 'ok'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60'
                    : st.status === 'rate_limited'
                      ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60'
                      : 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60'
                }`}
              >
                {st.status === 'ok' ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : st.status === 'rate_limited' ? (
                  <AlertTriangle className="w-3.5 h-3.5" />
                ) : (
                  <XCircle className="w-3.5 h-3.5" />
                )}
                <span className="font-medium">{st.label}:</span>
                <span>
                  {st.status === 'ok'
                    ? st.count
                    : st.status === 'rate_limited'
                      ? 'rate limited'
                      : 'error'}
                </span>
              </div>
            ))}
          </div>

          <div className="text-slate-500 dark:text-slate-400">
            <strong className="text-slate-800 dark:text-slate-200">
              {searchResult.totalUnique}
            </strong>{' '}
            unique ({searchResult.totalRaw} raw) ·{' '}
            <strong className="text-emerald-600 dark:text-emerald-400">
              {oaPapers.length}
            </strong>{' '}
            OA PDFs · {(searchResult.durationMs / 1000).toFixed(1)}s
            {searchResult.unpaywallEnriched > 0 && (
              <span className="ml-1 text-emerald-600">
                (+{searchResult.unpaywallEnriched} Unpaywall)
              </span>
            )}
          </div>
        </div>
      )}

      {/* Batch Action Bar */}
      {papers.length > 0 && (
        <div className="sticky top-2 z-20 flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-white/95 dark:bg-slate-900/95 backdrop-blur px-3.5 py-2.5 shadow-sm">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              onClick={() => {
                if (selectedIds.size === papers.length) {
                  onSetSelectedIds(new Set());
                } else {
                  onSetSelectedIds(new Set(papers.map((p) => p.id)));
                }
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border hover:bg-slate-50 dark:hover:bg-slate-800 font-medium"
            >
              {selectedIds.size === papers.length ? (
                <CheckSquare className="w-3.5 h-3.5 text-brand-600" />
              ) : (
                <Square className="w-3.5 h-3.5" />
              )}
              {selectedIds.size > 0 ? `${selectedIds.size} Selected` : 'Select All'}
            </button>

            <button
              onClick={() => onSetSelectedIds(new Set(oaPapers.map((p) => p.id)))}
              className="px-2.5 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 font-medium hover:bg-emerald-100 dark:hover:bg-emerald-950/60 transition"
            >
              Select All OA ({oaPapers.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              onClick={handleBatchZip}
              disabled={zipping}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition disabled:opacity-60"
            >
              {zipping ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              {zipping ? 'Bundling ZIP…' : 'Download PDFs (ZIP)'}
            </button>

            <button
              onClick={() => onSaveMultiple(selectedPapers.length > 0 ? selectedPapers : papers)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              Save
            </button>

            <button
              onClick={() => onSendToAi(selectedPapers.length > 0 ? selectedPapers : papers.slice(0, 3))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-violet-200 dark:border-violet-800/60 text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-950/40 font-medium"
            >
              <Sparkles className="w-3.5 h-3.5" />
              AI Analyze
            </button>

            <button
              onClick={() => handleExport('ris')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
            >
              <FileDown className="w-3.5 h-3.5" />
              RIS
            </button>
            <button
              onClick={() => handleExport('bib')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
            >
              BibTeX
            </button>
            <button
              onClick={() => handleExport('csv')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
            >
              CSV
            </button>
          </div>
        </div>
      )}

      {/* Results list */}
      {loading && (
        <div className="rounded-2xl border bg-white dark:bg-slate-900 p-12 text-center space-y-3">
          <Loader2 className="w-7 h-7 animate-spin text-brand-500 mx-auto" />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Querying PubMed, Europe PMC, OpenAlex, Semantic Scholar &amp; preprints in parallel…
          </p>
        </div>
      )}

      {!loading && searchResult && papers.length === 0 && (
        <div className="rounded-2xl border bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500">
          No matching papers found. Try broadening your keywords, disabling &ldquo;Open Access PDF Only&rdquo;, or using the AI Query Builder.
        </div>
      )}

      {!loading && !searchResult && (
        <div className="rounded-2xl border border-dashed bg-white/60 dark:bg-slate-900/40 p-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Ready to search 6 open medical &amp; pharmacy databases simultaneously
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Automatically deduplicates by DOI, PMID, PMCID &amp; title. Legal open-access PDFs only.
          </p>
        </div>
      )}

      {!loading && papers.length > 0 && (
        <div className="space-y-3">
          {papers.map((paper) => (
            <PaperCard
              key={paper.id}
              paper={paper}
              selected={selectedIds.has(paper.id)}
              onToggleSelect={() => onToggleSelect(paper.id)}
              isSaved={savedIds.has(paper.id)}
              onToggleSave={() => onToggleSave(paper)}
              onSendToAi={() => onSendToAi([paper])}
              onToast={onToast}
            />
          ))}
        </div>
      )}
    </div>
  );
}
