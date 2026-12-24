'use client';

import React from 'react';
import { ExternalLink, FlaskConical, Users, Calendar } from 'lucide-react';
import { ClinicalTrial } from '@/lib/types';

interface ClinicalTrialsViewProps {
  trials: ClinicalTrial[];
  query?: string;
}

function statusClass(status: string): string {
  const s = status.toUpperCase();
  if (s.includes('RECRUITING')) {
    return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300';
  }
  if (s.includes('COMPLETED')) {
    return 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300';
  }
  if (s.includes('TERMINATED') || s.includes('WITHDRAWN') || s.includes('SUSPENDED')) {
    return 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300';
  }
  return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
}

export default function ClinicalTrialsView({ trials, query }: ClinicalTrialsViewProps) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Clinical Trials (ClinicalTrials.gov v2)
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          {query
            ? `Showing registered clinical trials matching "${query}".`
            : 'Run a search in Smart Search with ClinicalTrials.gov checked to view drug & condition trials.'}
        </p>
      </div>

      {trials.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-white/60 dark:bg-slate-900/40 p-10 text-center space-y-2">
          <FlaskConical className="w-7 h-7 text-slate-400 mx-auto" />
          <p className="text-sm text-slate-500">
            No clinical trials loaded yet. Search a drug or condition in Smart Search to populate this tab.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {trials.map((t) => (
            <div
              key={t.nctId}
              className="rounded-2xl border bg-white dark:bg-slate-900 p-5 space-y-2.5 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2 py-0.5 text-[11px] font-mono font-semibold rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {t.nctId}
                  </span>
                  <span className={`px-2 py-0.5 text-[11px] font-medium rounded-full ${statusClass(t.overallStatus)}`}>
                    {t.overallStatus.replace(/_/g, ' ')}
                  </span>
                  {t.phases.map((ph) => (
                    <span
                      key={ph}
                      className="px-2 py-0.5 text-[11px] rounded-full bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300"
                    >
                      {ph.replace(/_/g, ' ')}
                    </span>
                  ))}
                </div>
                <a
                  href={t.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
                >
                  ClinicalTrials.gov <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              <h3 className="text-base font-semibold text-slate-900 dark:text-white leading-snug">
                {t.title}
              </h3>

              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                {t.sponsor && <span>Sponsor: {t.sponsor}</span>}
                {typeof t.enrollment === 'number' && (
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> {t.enrollment} participants
                  </span>
                )}
                {t.startDate && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" /> {t.startDate}
                    {t.completionDate ? ` → ${t.completionDate}` : ''}
                  </span>
                )}
              </div>

              {t.briefSummary && (
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                  {t.briefSummary}
                </p>
              )}

              {(t.conditions.length > 0 || t.interventions.length > 0) && (
                <div className="flex flex-wrap gap-1.5 pt-1 text-[11px]">
                  {t.conditions.slice(0, 3).map((c) => (
                    <span
                      key={c}
                      className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 dark:bg-teal-950/40 dark:text-teal-300"
                    >
                      Condition: {c}
                    </span>
                  ))}
                  {t.interventions.slice(0, 3).map((i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 rounded-md bg-violet-50 text-violet-800 dark:bg-violet-950/40 dark:text-violet-300"
                    >
                      {i}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
