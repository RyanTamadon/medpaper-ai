'use client';

import React, { useState } from 'react';
import { X, Eye, EyeOff, Key, Mail, Sun, Moon, Trash2, Download } from 'lucide-react';
import { AppSettings, SavedPaper } from '@/lib/types';
import { downloadTextFile } from '@/lib/export';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  onSaveSettings: (next: AppSettings) => void;
  library: SavedPaper[];
  onClearAllData: () => void;
}

export default function SettingsModal({
  open,
  onClose,
  settings,
  onSaveSettings,
  library,
  onClearAllData,
}: SettingsModalProps) {
  const [geminiKey, setGeminiKey] = useState(settings.geminiApiKey);
  const [unpaywallEmail, setUnpaywallEmail] = useState(settings.unpaywallEmail);
  const [aiLanguage, setAiLanguage] = useState<'en' | 'fa'>(settings.aiLanguage);
  const [theme, setTheme] = useState<'dark' | 'light'>(settings.theme);
  const [showKey, setShowKey] = useState(false);

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      geminiApiKey: geminiKey.trim(),
      unpaywallEmail: unpaywallEmail.trim(),
      aiLanguage,
      theme,
    });
    onClose();
  };

  const handleBackup = () => {
    downloadTextFile(
      JSON.stringify(library, null, 2),
      `medpaper-ai-library-backup-${new Date().toISOString().slice(0, 10)}.json`,
      'application/json'
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Settings &amp; API Keys
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Stored locally in your browser (localStorage only — never saved to a server DB)
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-5">
          {/* Gemini API Key */}
          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-sm font-medium text-slate-800 dark:text-slate-200">
              <Key className="w-4 h-4 text-brand-500" />
              Google Gemini API Key <span className="text-xs font-normal text-slate-400">(optional)</span>
            </label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
                placeholder="AIzaSy..."
                className="w-full pr-10 pl-3 py-2 text-sm rounded-xl border bg-slate-50 dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Enables Persian/English AI Query Builder, PICO extraction, dosage tables, and side-by-side paper comparison. Forwarded securely via <code className="text-[11px]">x-gemini-api-key</code> header.
            </p>
          </div>

          {/* Unpaywall Email */}
          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-sm font-medium text-slate-800 dark:text-slate-200">
              <Mail className="w-4 h-4 text-emerald-500" />
              Unpaywall Email <span className="text-xs font-normal text-slate-400">(optional)</span>
            </label>
            <input
              type="email"
              value={unpaywallEmail}
              onChange={(e) => setUnpaywallEmail(e.target.value)}
              placeholder="you@university.edu"
              className="w-full px-3 py-2 text-sm rounded-xl border bg-slate-50 dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              When provided, resolves additional legal open-access PDF URLs via Unpaywall for papers with DOIs.
            </p>
          </div>

          {/* AI Language & Theme */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Default AI Language
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl border bg-slate-50 dark:bg-slate-950">
                <button
                  type="button"
                  onClick={() => setAiLanguage('en')}
                  className={`py-1.5 rounded-lg text-xs font-medium transition ${
                    aiLanguage === 'en'
                      ? 'bg-brand-600 text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setAiLanguage('fa')}
                  className={`py-1.5 rounded-lg text-xs font-medium transition ${
                    aiLanguage === 'fa'
                      ? 'bg-brand-600 text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  فارسی
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Theme
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl border bg-slate-50 dark:bg-slate-950">
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`py-1.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1 transition ${
                    theme === 'dark'
                      ? 'bg-brand-600 text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" /> Dark
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={`py-1.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1 transition ${
                    theme === 'light'
                      ? 'bg-brand-600 text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" /> Light
                </button>
              </div>
            </div>
          </div>

          {/* Data management */}
          <div className="pt-3 border-t flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleBackup}
              className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <Download className="w-3.5 h-3.5" />
              Backup Library JSON ({library.length})
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirm('Clear all saved papers and settings from localStorage?')) {
                  onClearAllData();
                  onClose();
                }
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Local Data
            </button>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium border hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-brand-600 hover:bg-brand-700 text-white transition"
            >
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
