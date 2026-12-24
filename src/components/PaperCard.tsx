'use client';

import React, { useState } from 'react';
import {
  Download,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Lock,
  CheckCircle2,
  Quote,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { Paper, SOURCE_META, ScreeningStatus } from '@/lib/types';
import { formatAuthorsShort, isRtlText, makeCleanFilename } from '@/lib/utils';

interface PaperCardProps {
  paper: Paper;
  selected: boolean;
  onToggleSelect: () => void;
  isSaved: boolean;
  onToggleSave: () => void;
  onSendToAi?: () => void;
  screeningStatus?: ScreeningStatus;
  onChangeStatus?: (status: ScreeningStatus) => void;
  notes?: string;
  onChangeNotes?: (notes: string) => void;
  onToast?: (msg: string, type?: 'info' | 'error' | 'success') => void;
}

const STATUS_BADGE: Record<ScreeningStatus, string> = {
  new: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  include: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  maybe: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  exclude: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
};

export default function PaperCard({
  paper,
  selected,
  onToggleSelect,
  isSaved,
  onToggleSave,
  onSendToAi,
  screeningStatus,
  onChangeStatus,
  notes,
  onChangeNotes,
  onToast,
}: PaperCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const handleDownloadPdf = async () => {
    if (!paper.pdfUrl) return;
    setDownloading(true);
    try {
      const filename = makeCleanFilename(paper);
      const proxyUrl = `/api/pdf-proxy?url=${encodeURIComponent(
        paper.pdfUrl
      )}&filename=${encodeURIComponent(filename)}`;
      const res = await fetch(proxyUrl);
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || `Download failed (HTTP ${res.status})`);
      }
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(objUrl);
      onToast?.(`Downloaded ${filename}`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'PDF download failed';
      onToast?.(msg, 'error');
    } finally {
      setDownloading(false);
    }
  };

  const titleRtl = isRtlText(paper.title);
  const abstractText = paper.abstract || paper.tldr || '';
  const hasLongAbstract = abstractText.length > 260;

  return (
    <article
      className={`rounded-2xl border bg-white dark:bg-slate-900/90 p-4 sm:p-5 transition shadow-sm ${
        selected
          ? 'ring-2 ring-brand-500/70 border-brand-400 dark:border-brand-500'
          : 'hover:border-slate-300 dark:hover:border-slate-700'
      }`}
    >
      <div className="flex items-start gap-3">
        {/* Checkbox */}
        <div className="pt-1">
          <input
            type="checkbox"
            checked={selected}
            onChange={onToggleSelect}
            className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-brand-600 focus:ring-brand-500 cursor-pointer"
            aria-label={`Select ${paper.title}`}
          />
        </div>

        <div className="flex-1 min-w-0 space-y-2.5">
          {/* Top badges row */}
          <div className="flex flex-wrap items-center gap-1.5">
            {paper.sources.map((src) => (
              <span
                key={src}
                className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-full border ${SOURCE_META[src].badgeClass}`}
              >
                {SOURCE_META[src].label}
              </span>
            ))}

            {paper.isOpenAccess && paper.pdfUrl ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                <CheckCircle2 className="w-3 h-3" />
                OA PDF{paper.pdfSource ? ` · ${paper.pdfSource}` : ''}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                <Lock className="w-3 h-3" />
                Paywalled / Publisher Page
              </span>
            )}

            {typeof paper.citationCount === 'number' && paper.citationCount > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <Quote className="w-3 h-3" />
                {paper.citationCount} citations
              </span>
            )}

            {paper.publicationTypes?.slice(0, 1).map((pt) => (
              <span
                key={pt}
                className="px-2 py-0.5 text-[11px] rounded-full bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300"
              >
                {pt}
              </span>
            ))}
          </div>

          {/* Title */}
          <h3
            dir={titleRtl ? 'rtl' : 'ltr'}
            className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug"
          >
            {paper.title}
          </h3>

          {/* Meta row */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {formatAuthorsShort(paper.authors, 4)}
            </span>
            {paper.journal && <span className="italic">{paper.journal}</span>}
            {paper.year && (
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {paper.year}
              </span>
            )}
            {paper.pmid && <span>PMID: {paper.pmid}</span>}
            {paper.pmcid && <span>{paper.pmcid}</span>}
            {paper.doi && <span className="truncate max-w-[220px]">DOI: {paper.doi}</span>}
          </div>

          {/* Abstract preview */}
          {abstractText && (
            <div className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              <p dir={isRtlText(abstractText) ? 'rtl' : 'ltr'}>
                {expanded || !hasLongAbstract
                  ? abstractText
                  : `${abstractText.slice(0, 260)}…`}
              </p>
              {hasLongAbstract && (
                <button
                  onClick={() => setExpanded((v) => !v)}
                  className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline"
                >
                  {expanded ? (
                    <>
                      Hide abstract <ChevronUp className="w-3.5 h-3.5" />
                    </>
                  ) : (
                    <>
                      Read full abstract <ChevronDown className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              )}
            </div>
          )}

          {/* Optional library screening controls */}
          {onChangeStatus && screeningStatus && (
            <div className="pt-2 border-t flex flex-col sm:flex-row sm:items-center gap-2.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 mr-1">
                  Screening:
                </span>
                {(['new', 'include', 'maybe', 'exclude'] as ScreeningStatus[]).map((st) => (
                  <button
                    key={st}
                    onClick={() => onChangeStatus(st)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium capitalize transition ${
                      screeningStatus === st
                        ? `${STATUS_BADGE[st]} ring-1 ring-current`
                        : 'bg-slate-50 dark:bg-slate-800/40 text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
              {onChangeNotes && (
                <input
                  type="text"
                  value={notes || ''}
                  onChange={(e) => onChangeNotes(e.target.value)}
                  placeholder="Add screening note (Persian or English)..."
                  dir={isRtlText(notes) ? 'rtl' : 'ltr'}
                  className="flex-1 min-w-[200px] text-xs px-3 py-1.5 rounded-lg border bg-slate-50 dark:bg-slate-950/60 focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              )}
            </div>
          )}

          {/* Actions row */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {paper.pdfUrl && (
              <button
                onClick={handleDownloadPdf}
                disabled={downloading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition disabled:opacity-60"
              >
                {downloading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                {downloading ? 'Downloading…' : 'Download PDF'}
              </button>
            )}

            <button
              onClick={onToggleSave}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                isSaved
                  ? 'bg-brand-50 border-brand-200 text-brand-700 dark:bg-brand-950/50 dark:border-brand-800 dark:text-brand-300'
                  : 'bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              {isSaved ? (
                <>
                  <BookmarkCheck className="w-3.5 h-3.5" />
                  Saved
                </>
              ) : (
                <>
                  <Bookmark className="w-3.5 h-3.5" />
                  Save to Library
                </>
              )}
            </button>

            {onSendToAi && (
              <button
                onClick={onSendToAi}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border bg-white dark:bg-slate-800 hover:bg-violet-50 dark:hover:bg-violet-950/40 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-800/60 transition"
              >
                <Sparkles className="w-3.5 h-3.5" />
                AI Summarize
              </button>
            )}

            {paper.pubmedUrl && (
              <a
                href={paper.pubmedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                PubMed <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {paper.pmcUrl && (
              <a
                href={paper.pmcUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                PMC <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {paper.doi && (
              <a
                href={`https://doi.org/${paper.doi}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                DOI <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {!paper.pubmedUrl && !paper.doi && paper.landingUrl && (
              <a
                href={paper.landingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                Open Page <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
