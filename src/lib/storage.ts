import { AppSettings, SavedPaper } from './types';

const LIBRARY_KEY = 'medpaper_ai_library_v1';
const SETTINGS_KEY = 'medpaper_ai_settings_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  geminiApiKey: '',
  unpaywallEmail: '',
  theme: 'dark',
  aiLanguage: 'en',
};

export function loadLibrary(): SavedPaper[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LIBRARY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLibrary(items: SavedPaper[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LIBRARY_KEY, JSON.stringify(items));
  } catch (err) {
    console.warn('Failed to save library to localStorage:', err);
  }
}

export function loadSettings(): AppSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (err) {
    console.warn('Failed to save settings to localStorage:', err);
  }
}

export function clearAllLocalData(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(LIBRARY_KEY);
  window.localStorage.removeItem(SETTINGS_KEY);
}
