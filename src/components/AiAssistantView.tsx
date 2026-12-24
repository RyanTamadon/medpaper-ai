'use client';

import React, { useState } from 'react';
import { Sparkles, Loader2, GitCompare, FileText, Settings } from 'lucide-react';
import { AiSummarizeResponse, AppSettings, Paper, SavedPaper } from '@/lib/types';

interface AiAssistantViewProps {
  settings: AppSettings;
  candidatePapers: Paper[];
  library: SavedPaper[];
  onOpenSettings: () => void;
  onToast: (msg: string, type?: 'info' | 'error' | 'success') => void;
}

export default function AiAssistantView({
  settings,
  candidatePapers,
  library,
  onOpenSettings,
  onToast,
}: AiAssistantViewProps) {
  const pool: Paper[] = candidatePapers.length > 0 ? candidatePapers : library;
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    new Set(pool.slice(0, 3).map((p) => p.id))
  );
  const [mode, setMode] = useState<'summarize' | 'compare'>(
    pool.length > 1 ? 'compare' : 'summarize'
  );
  const [language, setLanguage] = useState<'en' | 'fa'>(settings.aiLanguage);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AiSummarizeResponse | null>(null);

  const uniquePool = Array.from(
    new Map([...candidatePapers, ...library].map((p) => [p.id, p])).values()
  );

  const toggleId = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (next.size < 8) next.add(id);
      else onToast('Select up to 8 papers at a time for AI analysis.', 'info');
      return next;
    });
  };

  const handleAnalyze = async () => {
    const chosen = uniquePool.filter((p) => selectedIds.has(p.id));
    if (chosen.length === 0) {
      onToast('Select at least one paper to analyze.', 'info');
      return;
    }
    setLoading(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (settings.geminiApiKey) headers['x-gemini-api-key'] = settings.geminiApiKey;
      const res = await fetch('/api/ai/summarize', {
        method: 'POST',
        headers,
        body: JSON.stringify({ papers: chosen, mode, language }),
      });
      const data = (await res.json()) as AiSummarizeResponse & { error?: string };
      if (!res.ok) throw new Error(data.error || 'AI analysis failed');
      setResult(data);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'AI analysis failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const isRtl = result?.language === 'fa';

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            AI Assistant &amp; PICO Extractor
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Summarize abstracts, extract PICO / drug / dosage / study design tables, and compare studies in English or Persian.
          </p>
        </div>

        {!settings.geminiApiKey && (
          <button
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60"
          >
            <Settings className="w-3.5 h-3.5" />
            Add Gemini API Key in Settings
          </button>
        )}
      </div>

      {/* Controls */}
      <div className="rounded-2xl border bg-white dark:bg-slate-900 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 p-1 rounded-xl border bg-slate-50 dark:bg-slate-950">
            <button
              onClick={() => setMode('summarize')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                mode === 'summarize'
                  ? 'bg-brand-600 text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <FileText className="w-3.5 h-3.5" /> Summarize &amp; PICO
            </button>
            <button
              onClick={() => setMode('compare')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                mode === 'compare'
                  ? 'bg-brand-600 text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <GitCompare className="w-3.5 h-3.5" /> Compare Side-by-Side
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-xl border bg-slate-50 dark:bg-slate-950 text-xs">
              <button
                onClick={() => setLanguage('en')}
                className={`px-2.5 py-1 rounded-lg font-medium transition ${
                  language === 'en' ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900' : 'text-slate-500'
                }`}
              >
                English
              </button>
              <button
                onClick={() => setLanguage('fa')}
                className={`px-2.5 py-1 rounded-lg font-medium transition ${
                  language === 'fa' ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900' : 'text-slate-500'
                }`}
              >
                فارسی
              </button>
            </div>

            <button
              onClick={handleAnalyze}
              disabled={loading || uniquePool.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-violet-600 hover:bg-violet-700 text-white transition disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {loading ? 'Analyzing…' : 'Run AI Analysis'}
            </button>
          </div>
        </div>

        {/* Paper selection checklist */}
        {uniquePool.length === 0 ? (
          <div className="text-sm text-slate-500 py-6 text-center border border-dashed rounded-xl">
            No papers selected yet. Run a search or save papers to your Library, then click &ldquo;AI Summarize&rdquo;.
          </div>
        ) : (
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            <div className="text-[11px] uppercase tracking-wider text-slate-400 mb-1">
              Select papers to analyze ({selectedIds.size} / {Math.min(uniquePool.length, 8)} max)
            </div>
            {uniquePool.map((p) => (
              <label
                key={p.id}
                className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer text-xs transition ${
                  selectedIds.has(p.id)
                    ? 'bg-violet-50/70 dark:bg-violet-950/30 border-violet-300 dark:border-violet-800'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <input
                  type="checkbox"
                  checked={selectedIds.has(p.id)}
                  onChange={() => toggleId(p.id)}
                  className="mt-0.5 rounded text-violet-600"
                />
                <div className="min-w-0">
                  <div className="font-medium text-slate-800 dark:text-slate-100 line-clamp-1">
                    {p.title}
                  </div>
                  <div className="text-slate-500 dark:text-slate-400">
                    {p.year || 'N/A'} · {p.journal || 'Journal N/A'}
                  </div>
                </div>
              </label>
            ))}
          </div>
        )}
      </div>

      {/* Results */}
      {result && (
        <div className="space-y-4" dir={isRtl ? 'rtl' : 'ltr'}>
          {result.note && (
            <div className="text-xs px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
              {result.note}
            </div>
          )}

          {/* Overall Synthesis */}
          <div className="rounded-2xl border bg-white dark:bg-slate-900 p-5 space-y-2">
            <h3 className="text-sm font-semibold text-violet-700 dark:text-violet-300 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" />
              {isRtl ? 'جمع‌بندی کلی' : 'Overall Synthesis'}
            </h3>
            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              {result.overallSynthesis}
            </p>
          </div>

          {/* Side-by-side comparison table */}
          {result.comparisonPoints && result.comparisonPoints.length > 0 && (
            <div className="rounded-2xl border bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-5 py-3 border-b font-semibold text-sm text-slate-900 dark:text-white">
                {isRtl ? 'جدول مقایسه مقالات' : 'Side-by-Side Comparison Matrix'}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left rtl:text-right border-collapse">
                  <thead className="bg-slate-50 dark:bg-slate-800/60">
                    <tr>
                      <th className="p-3 font-semibold border-b min-w-[140px]">
                        {isRtl ? 'شاخص' : 'Dimension'}
                      </th>
                      {result.papers.map((p, idx) => (
                        <th key={p.paperId} className="p-3 font-semibold border-b min-w-[200px]">
                          [{idx + 1}] {p.title.slice(0, 60)}…
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.comparisonPoints.map((row) => (
                      <tr key={row.dimension} className="border-b last:border-b-0">
                        <td className="p-3 font-semibold text-slate-700 dark:text-slate-200 align-top">
                          {row.dimension}
                        </td>
                        {result.papers.map((p) => (
                          <td
                            key={p.paperId}
                            className="p-3 text-slate-600 dark:text-slate-300 align-top leading-relaxed"
                          >
                            {row.values?.[p.paperId] || '—'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Individual PICO / Drug / Dosage cards */}
          <div className="space-y-3">
            {result.papers.map((p) => (
              <div
                key={p.paperId}
                className="rounded-2xl border bg-white dark:bg-slate-900 p-5 space-y-3"
              >
                <h4 className="font-semibold text-sm text-slate-900 dark:text-white leading-snug">
                  {p.title}
                </h4>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {p.summary}
                </p>

                <div className="overflow-x-auto rounded-xl border">
                  <table className="w-full text-xs">
                    <tbody>
                      <tr className="border-b">
                        <td className="p-2.5 font-semibold bg-slate-50 dark:bg-slate-800/50 w-36">
                          {isRtl ? 'طراحی مطالعه' : 'Study Design'}
                        </td>
                        <td className="p-2.5">{p.studyDesign}</td>
                      </tr>
                      <tr className="border-b">
                        <td className="p-2.5 font-semibold bg-slate-50 dark:bg-slate-800/50">
                          {isRtl ? 'جمعیت (P)' : 'Population (P)'}
                        </td>
                        <td className="p-2.5">{p.population}</td>
                      </tr>
                      <tr className="border-b">
                        <td className="p-2.5 font-semibold bg-slate-50 dark:bg-slate-800/50">
                          {isRtl ? 'مداخله (I)' : 'Intervention (I)'}
                        </td>
                        <td className="p-2.5">{p.intervention}</td>
                      </tr>
                      <tr className="border-b">
                        <td className="p-2.5 font-semibold bg-slate-50 dark:bg-slate-800/50">
                          {isRtl ? 'مقایسه (C)' : 'Comparison (C)'}
                        </td>
                        <td className="p-2.5">{p.comparison}</td>
                      </tr>
                      <tr className="border-b">
                        <td className="p-2.5 font-semibold bg-slate-50 dark:bg-slate-800/50">
                          {isRtl ? 'پیامد (O)' : 'Outcome (O)'}
                        </td>
                        <td className="p-2.5">{p.outcome}</td>
                      </tr>
                      <tr className="border-b">
                        <td className="p-2.5 font-semibold bg-slate-50 dark:bg-slate-800/50">
                          {isRtl ? 'دارو / دوز' : 'Drug & Dosage'}
                        </td>
                        <td className="p-2.5">
                          {p.drugInfo} — {p.dosage}
                        </td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-semibold bg-slate-50 dark:bg-slate-800/50">
                          {isRtl ? 'محدودیت‌ها' : 'Limitations'}
                        </td>
                        <td className="p-2.5">{p.limitations}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {p.keyFindings?.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {isRtl ? 'یافته‌های کلیدی' : 'Key Findings'}
                    </div>
                    <ul className="list-disc list-inside text-xs text-slate-600 dark:text-slate-300 space-y-1">
                      {p.keyFindings.map((f, i) => (
                        <li key={i}>{f}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
