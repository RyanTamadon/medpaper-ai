'use client';

import React from 'react';
import {
  Search,
  BookmarkCheck,
  Sparkles,
  FlaskConical,
  Settings,
  Sun,
  Moon,
  Database,
  ShieldCheck,
  Pill,
} from 'lucide-react';

export type TabId = 'search' | 'library' | 'ai' | 'trials';

interface SidebarProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  libraryCount: number;
  selectedCount: number;
  trialsCount: number;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  hasGeminiKey: boolean;
}

export default function Sidebar({
  activeTab,
  onTabChange,
  libraryCount,
  selectedCount,
  trialsCount,
  theme,
  onToggleTheme,
  onOpenSettings,
  hasGeminiKey,
}: SidebarProps) {
  const navItems: Array<{
    id: TabId;
    label: string;
    subtitle: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    {
      id: 'search',
      label: 'Smart Search',
      subtitle: 'Multi-source OA agent',
      icon: <Search className="w-4 h-4" />,
    },
    {
      id: 'library',
      label: 'Saved Library',
      subtitle: 'Screening & export',
      icon: <BookmarkCheck className="w-4 h-4" />,
      badge: libraryCount > 0 ? libraryCount : undefined,
    },
    {
      id: 'ai',
      label: 'AI Assistant',
      subtitle: 'PICO, summary & compare',
      icon: <Sparkles className="w-4 h-4" />,
      badge: selectedCount > 0 ? selectedCount : undefined,
    },
    {
      id: 'trials',
      label: 'Clinical Trials',
      subtitle: 'ClinicalTrials.gov v2',
      icon: <FlaskConical className="w-4 h-4" />,
      badge: trialsCount > 0 ? trialsCount : undefined,
    },
  ];

  return (
    <aside className="w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r bg-white dark:bg-slate-900/80 flex flex-col justify-between lg:min-h-screen lg:sticky lg:top-0 lg:h-screen">
      <div className="p-4 lg:p-5 space-y-6">
        {/* Brand */}
        <div className="flex items-center justify-between lg:justify-start gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-500 to-teal-500 flex items-center justify-center text-white shadow-sm">
              <Pill className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-base tracking-tight text-slate-900 dark:text-white leading-tight">
                MedPaper<span className="text-brand-600 dark:text-brand-400">AI</span>
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                Medicine &amp; Pharmacy OA Agent
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 lg:hidden">
            <button
              onClick={onToggleTheme}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={onOpenSettings}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              aria-label="Open settings"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation */}
        <nav className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-1.5">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`group flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition ${
                  active
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className={active ? 'text-white' : 'text-slate-500 dark:text-slate-400'}>
                    {item.icon}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{item.label}</div>
                    <div
                      className={`text-[11px] truncate hidden lg:block ${
                        active ? 'text-blue-100' : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {item.subtitle}
                    </div>
                  </div>
                </div>
                {item.badge !== undefined && (
                  <span
                    className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Status pills (desktop) */}
        <div className="hidden lg:block space-y-2 pt-2 border-t">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>Legal Open-Access PDFs only</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Database className="w-3.5 h-3.5 text-brand-500 shrink-0" />
            <span>Browser localStorage (no DB)</span>
          </div>
        </div>
      </div>

      {/* Footer actions (desktop) */}
      <div className="hidden lg:flex flex-col gap-2 p-4 border-t bg-slate-50/70 dark:bg-slate-900/50">
        <button
          onClick={onOpenSettings}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition"
        >
          <span className="flex items-center gap-2">
            <Settings className="w-4 h-4" />
            Settings &amp; API Keys
          </span>
          <span
            className={`w-2 h-2 rounded-full ${
              hasGeminiKey ? 'bg-emerald-500' : 'bg-slate-400'
            }`}
            title={hasGeminiKey ? 'Gemini API key saved' : 'Optional Gemini API key not set'}
          />
        </button>

        <button
          onClick={onToggleTheme}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition"
        >
          <span className="flex items-center gap-2">
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
          </span>
          <span className="text-[11px] uppercase tracking-wider text-slate-400">
            {theme}
          </span>
        </button>
      </div>
    </aside>
  );
}
