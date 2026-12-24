'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Sidebar, { TabId } from '@/components/Sidebar';
import SearchView from '@/components/SearchView';
import LibraryView from '@/components/LibraryView';
import AiAssistantView from '@/components/AiAssistantView';
import ClinicalTrialsView from '@/components/ClinicalTrialsView';
import SettingsModal from '@/components/SettingsModal';
import {
  AppSettings,
  ArticleType,
  Paper,
  SavedPaper,
  ScreeningStatus,
  SearchResponse,
  SortOption,
  SourceId,
} from '@/lib/types';
import {
  DEFAULT_SETTINGS,
  clearAllLocalData,
  loadLibrary,
  loadSettings,
  saveLibrary,
  saveSettings,
} from '@/lib/storage';

interface Toast {
  id: number;
  message: string;
  type: 'info' | 'error' | 'success';
}

export default function HomePage() {
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>('search');
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [library, setLibrary] = useState<SavedPaper[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [searchResult, setSearchResult] = useState<SearchResponse | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [aiPapers, setAiPapers] = useState<Paper[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);

  // Load persisted data from localStorage on client mount
  useEffect(() => {
    const loadedSettings = loadSettings();
    const loadedLibrary = loadLibrary();
    setSettings(loadedSettings);
    setLibrary(loadedLibrary);
    document.documentElement.classList.toggle('dark', loadedSettings.theme === 'dark');
    setHydrated(true);
  }, []);

  // Sync theme class
  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
    saveSettings(settings);
  }, [settings, hydrated]);

  // Persist library
  useEffect(() => {
    if (!hydrated) return;
    saveLibrary(library);
  }, [library, hydrated]);

  const savedIds = useMemo(() => new Set(library.map((p) => p.id)), [library]);

  const pushToast = (message: string, type: 'info' | 'error' | 'success' = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const handleRunSearch = async (params: {
    query: string;
    sources: SourceId[];
    yearFrom?: number;
    yearTo?: number;
    articleType: ArticleType;
    oaOnly: boolean;
    maxResults: number;
    sortBy: SortOption;
  }) => {
    setSearchLoading(true);
    setSelectedIds(new Set());
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (settings.unpaywallEmail) headers['x-unpaywall-email'] = settings.unpaywallEmail;
      const res = await fetch('/api/search', {
        method: 'POST',
        headers,
        body: JSON.stringify(params),
      });
      const data = (await res.json()) as SearchResponse & { error?: string };
      if (!res.ok) throw new Error(data.error || 'Search failed');
      setSearchResult(data);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Search failed', 'error');
    } finally {
      setSearchLoading(false);
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleSave = (paper: Paper) => {
    setLibrary((prev) => {
      const exists = prev.some((p) => p.id === paper.id);
      if (exists) {
        pushToast('Removed from Saved Library.', 'info');
        return prev.filter((p) => p.id !== paper.id);
      }
      pushToast('Saved to Library.', 'success');
      return [
        {
          ...paper,
          savedAt: new Date().toISOString(),
          screeningStatus: 'new',
          notes: '',
        },
        ...prev,
      ];
    });
  };

  const handleSaveMultiple = (papers: Paper[]) => {
    setLibrary((prev) => {
      const existing = new Set(prev.map((p) => p.id));
      const fresh: SavedPaper[] = papers
        .filter((p) => !existing.has(p.id))
        .map((p) => ({
          ...p,
          savedAt: new Date().toISOString(),
          screeningStatus: 'new',
          notes: '',
        }));
      pushToast(
        fresh.length > 0
          ? `Saved ${fresh.length} new paper(s) to Library.`
          : 'All selected papers are already saved.',
        fresh.length > 0 ? 'success' : 'info'
      );
      return [...fresh, ...prev];
    });
  };

  const handleUpdateStatus = (id: string, status: ScreeningStatus) => {
    setLibrary((prev) =>
      prev.map((p) => (p.id === id ? { ...p, screeningStatus: status } : p))
    );
  };

  const handleUpdateNotes = (id: string, notes: string) => {
    setLibrary((prev) => prev.map((p) => (p.id === id ? { ...p, notes } : p)));
  };

  const handleDeleteSelected = (ids: string[]) => {
    const idSet = new Set(ids);
    setLibrary((prev) => prev.filter((p) => !idSet.has(p.id)));
    pushToast(`Removed ${ids.length} paper(s) from Library.`, 'info');
  };

  const handleSendToAi = (papers: Paper[]) => {
    setAiPapers(papers);
    setActiveTab('ai');
  };

  const handleClearAllData = () => {
    clearAllLocalData();
    setLibrary([]);
    setSettings(DEFAULT_SETTINGS);
    pushToast('Cleared all localStorage data.', 'info');
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 dark:bg-slate-950">
      <Sidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        libraryCount={library.length}
        selectedCount={aiPapers.length}
        trialsCount={searchResult?.trials.length || 0}
        theme={settings.theme}
        onToggleTheme={() =>
          setSettings((s) => ({ ...s, theme: s.theme === 'dark' ? 'light' : 'dark' }))
        }
        onOpenSettings={() => setSettingsOpen(true)}
        hasGeminiKey={Boolean(settings.geminiApiKey)}
      />

      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
        {activeTab === 'search' && (
          <SearchView
            settings={settings}
            searchResult={searchResult}
            loading={searchLoading}
            onRunSearch={handleRunSearch}
            selectedIds={selectedIds}
            onToggleSelect={handleToggleSelect}
            onSetSelectedIds={setSelectedIds}
            savedIds={savedIds}
            onToggleSave={handleToggleSave}
            onSaveMultiple={handleSaveMultiple}
            onSendToAi={handleSendToAi}
            onToast={pushToast}
          />
        )}

        {activeTab === 'library' && (
          <LibraryView
            library={library}
            onToggleSave={handleToggleSave}
            onUpdateStatus={handleUpdateStatus}
            onUpdateNotes={handleUpdateNotes}
            onDeleteSelected={handleDeleteSelected}
            onSendToAi={handleSendToAi}
            onToast={pushToast}
          />
        )}

        {activeTab === 'ai' && (
          <AiAssistantView
            settings={settings}
            candidatePapers={aiPapers}
            library={library}
            onOpenSettings={() => setSettingsOpen(true)}
            onToast={pushToast}
          />
        )}

        {activeTab === 'trials' && (
          <ClinicalTrialsView
            trials={searchResult?.trials || []}
            query={searchResult?.query}
          />
        )}
      </main>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onSaveSettings={(next) => {
          setSettings(next);
          pushToast('Settings saved locally.', 'success');
        }}
        library={library}
        onClearAllData={handleClearAllData}
      />

      {/* Toast stack */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`px-4 py-2.5 rounded-xl text-xs font-medium shadow-lg border backdrop-blur ${
                t.type === 'success'
                  ? 'bg-emerald-600 text-white border-emerald-500'
                  : t.type === 'error'
                    ? 'bg-rose-600 text-white border-rose-500'
                    : 'bg-slate-900 text-white border-slate-700'
              }`}
            >
              {t.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
