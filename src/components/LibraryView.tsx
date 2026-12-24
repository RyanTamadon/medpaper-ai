'use client';

import React, { useMemo, useState } from 'react';
import { Download, FileDown, Loader2, Search, Trash2, Sparkles } from 'lucide-react';
import { Paper, SavedPaper, ScreeningStatus } from '@/lib/types';
import { downloadTextFile, toBibTeX, toCSV, toRIS } from '@/lib/export';
import PaperCard from './PaperCard';

interface LibraryViewProps {
  library: SavedPaper[];
  onToggleSave: (paper: Paper) => void;
  onUpdateStatus: (id: string, status: ScreeningStatus) => void;
  onUpdateNotes: (id: string, notes: string) => void;
  onDeleteSelected: (ids: string[]) => void;
  onSendToAi: (papers: Paper[]) => void;
  onToast: (msg: string, type?: 'info' | 'error' | 'success') => void;
}

export default function LibraryView({
  library,
  onToggleSave,
  onUpdateStatus,
  onUpdateNotes,
  onDeleteSelected,
  onSendToAi,
  onToast,
}: LibraryViewProps) {
  const [filterStatus, setFilterStatus] = useState<'all' | ScreeningStatus>('all');
  const [oaOnly, setOaOnly] = useState(false);
  const [filterText, setFilterText] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [zipping, setZipping] = useState(false);

  const counts = useMemo(() => {
    return {
      all: library.length,
      new: library.filter((p) => p.screeningStatus === 'new').length,
      include: library.filter((p) => p.screeningStatus === 'include').length,
      maybe: library.filter((p) => p.screeningStatus === 'maybe').length,
      exclude: library.filter((p) => p.screeningStatus === 'exclude').length,
      oa: library.filter((p) => p.isOpenAccess && p.pdfUrl).length,
    };
  }, [library]);

  const filtered = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return library.filter((p) => {
      if (filterStatus !== 'all' && p.screeningStatus !== filterStatus) return false;
      if (oaOnly && !(p.isOpenAccess && p.pdfUrl)) return false;
      if (q) {
        const hay = `${p.title} ${p.authors.join(' ')} ${p.journal || ''} ${p.notes || ''} ${p.doi || ''} ${p.pmid || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [library, filterStatus, oaOnly, filterText]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const targetPapers = useMemo(() => {
    const sel = filtered.filter((p) => selectedIds.has(p.id));
    return sel.length > 0 ? sel : filtered;
  }, [filtered, selectedIds]);

  const handleExport = (format: 'ris' | 'bib' | 'csv') => {
    if (targetPapers.length === 0) return;
    const stamp = new Date().toISOString().slice(0, 10);
    if (format === 'ris') {
      downloadTextFile(toRIS(targetPapers), `medpaper-library-${stamp}.ris`, 'application/x-research-info-systems');
    } else if (format === 'bib') {
      downloadTextFile(toBibTeX(targetPapers), `medpaper-library-${stamp}.bib`, 'application/x-bibtex');
    } else {
      downloadTextFile(toCSV(targetPapers), `medpaper-library-${stamp}.csv`, 'text/csv;charset=utf-8');
    }
    onToast(`Exported ${targetPapers.length} library paper(s) as ${format.toUpperCase()}.`, 'success');
  };

  const handleBatchZip = async () => {
    if (targetPapers.length === 0) return;
    setZipping(true);
    try {
      const res = await fetch('/api/batch-zip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ papers: targetPapers }),
      });
      if (!res.ok) throw new Error('ZIP export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `MedPaperAI_Library_PDFs_${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onToast('Downloaded library OA PDFs ZIP.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'ZIP download failed', 'error');
    } finally {
      setZipping(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Saved Library &amp; Screening
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Organize papers for systematic review prep with Include / Maybe / Exclude tags, notes &amp; citation export.
        </p>
      </div>

      {/* Stat chips */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
        {(
          [
            ['all', 'Total Saved', counts.all, 'text-slate-900 dark:text-white'],
            ['new', 'New', counts.new, 'text-slate-600 dark:text-slate-300'],
            ['include', 'Include', counts.include, 'text-emerald-600 dark:text-emerald-400'],
            ['maybe', 'Maybe', counts.maybe, 'text-amber-600 dark:text-amber-400'],
            ['exclude', 'Exclude', counts.exclude, 'text-rose-600 dark:text-rose-400'],
          ] as Array<['all' | ScreeningStatus, string, number, string]>
        ).map(([key, label, value, color]) => (
          <button
            key={key}
            onClick={() => setFilterStatus(key)}
            className={`rounded-xl border p-3 text-left transition bg-white dark:bg-slate-900 ${
              filterStatus === key ? 'ring-2 ring-brand-500 border-brand-400' : ''
            }`}
          >
            <div className="text-[11px] text-slate-500 uppercase tracking-wider">{label}</div>
            <div className={`text-xl font-bold mt-0.5 ${color}`}>{value}</div>
          </button>
        ))}
        <div className="rounded-xl border p-3 bg-white dark:bg-slate-900">
          <div className="text-[11px] text-slate-500 uppercase tracking-wider">OA PDFs</div>
          <div className="text-xl font-bold mt-0.5 text-teal-600 dark:text-teal-400">{counts.oa}</div>
        </div>
      </div>

      {/* Filter & Export bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-white dark:bg-slate-900 p-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter library by title, author, DOI, notes..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border bg-slate-50 dark:bg-slate-950"
            />
          </div>
          <label className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border bg-slate-50 dark:bg-slate-950 cursor-pointer">
            <input
              type="checkbox"
              checked={oaOnly}
              onChange={(e) => setOaOnly(e.target.checked)}
              className="rounded text-emerald-600"
            />
            OA Only
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            onClick={handleBatchZip}
            disabled={zipping || targetPapers.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-50"
          >
            {zipping ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            PDFs ZIP
          </button>
          <button
            onClick={() => onSendToAi(targetPapers.slice(0, 6))}
            disabled={targetPapers.length === 0}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-violet-200 dark:border-violet-800/60 text-violet-700 dark:text-violet-300 font-medium disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI Compare
          </button>
          <button
            onClick={() => handleExport('ris')}
            disabled={targetPapers.length === 0}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            <FileDown className="w-3.5 h-3.5" /> RIS
          </button>
          <button
            onClick={() => handleExport('bib')}
            disabled={targetPapers.length === 0}
            className="px-2.5 py-1.5 rounded-lg border hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            BibTeX
          </button>
          <button
            onClick={() => handleExport('csv')}
            disabled={targetPapers.length === 0}
            className="px-2.5 py-1.5 rounded-lg border hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            CSV
          </button>
          {selectedIds.size > 0 && (
            <button
              onClick={() => {
                onDeleteSelected(Array.from(selectedIds));
                setSelectedIds(new Set());
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
            >
              <Trash2 className="w-3.5 h-3.5" /> Remove ({selectedIds.size})
            </button>
          )}
        </div>
      </div>

      {/* Papers list */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-white/60 dark:bg-slate-900/40 p-10 text-center text-sm text-slate-500">
          {library.length === 0
            ? 'Your saved library is empty. Save papers from Smart Search to screen and export them here.'
            : 'No saved papers match your current filter.'}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((paper) => (
            <PaperCard
              key={paper.id}
              paper={paper}
              selected={selectedIds.has(paper.id)}
              onToggleSelect={() => toggleSelect(paper.id)}
              isSaved={true}
              onToggleSave={() => onToggleSave(paper)}
              onSendToAi={() => onSendToAi([paper])}
              screeningStatus={paper.screeningStatus}
              onChangeStatus={(st) => onUpdateStatus(paper.id, st)}
              notes={paper.notes}
              onChangeNotes={(val) => onUpdateNotes(paper.id, val)}
              onToast={onToast}
            />
          ))}
        </div>
      )}
    </div>
  );
}
