export type SourceId =
  | 'pubmed'
  | 'europepmc'
  | 'openalex'
  | 'semanticscholar'
  | 'preprints'
  | 'clinicaltrials';

export type ArticleType =
  | 'all'
  | 'review'
  | 'systematic_review'
  | 'rct'
  | 'preprint';

export type ScreeningStatus = 'new' | 'include' | 'maybe' | 'exclude';

export type SortOption = 'relevance' | 'citations' | 'year_desc';

export interface Paper {
  id: string;
  title: string;
  authors: string[];
  journal?: string;
  year?: number;
  abstract?: string;
  doi?: string;
  pmid?: string;
  pmcid?: string;
  citationCount?: number;
  publicationTypes?: string[];
  sources: SourceId[];
  isOpenAccess: boolean;
  pdfUrl?: string;
  pdfSource?: string;
  landingUrl?: string;
  pubmedUrl?: string;
  pmcUrl?: string;
  tldr?: string;
  language?: string;
}

export interface SavedPaper extends Paper {
  savedAt: string;
  screeningStatus: ScreeningStatus;
  notes: string;
}

export interface ClinicalTrial {
  nctId: string;
  title: string;
  briefSummary?: string;
  overallStatus: string;
  phases: string[];
  sponsor?: string;
  conditions: string[];
  interventions: string[];
  enrollment?: number;
  startDate?: string;
  completionDate?: string;
  studyType?: string;
  url: string;
}

export interface SourceStatus {
  source: SourceId;
  label: string;
  status: 'ok' | 'error' | 'rate_limited' | 'skipped';
  count: number;
  latencyMs: number;
  message?: string;
}

export interface SearchFilters {
  query: string;
  sources: SourceId[];
  yearFrom?: number;
  yearTo?: number;
  articleType: ArticleType;
  oaOnly: boolean;
  maxResults: number;
  sortBy: SortOption;
}

export interface SearchResponse {
  query: string;
  papers: Paper[];
  trials: ClinicalTrial[];
  sourcesStatus: SourceStatus[];
  totalRaw: number;
  totalUnique: number;
  unpaywallEnriched: number;
  durationMs: number;
}

export interface AppSettings {
  geminiApiKey: string;
  unpaywallEmail: string;
  theme: 'dark' | 'light';
  aiLanguage: 'en' | 'fa';
}

export interface QueryBuilderResult {
  englishTopic: string;
  pubmedQuery: string;
  europePmcQuery: string;
  openAlexQuery: string;
  meshTerms: string[];
  pico: {
    population: string;
    intervention: string;
    comparison: string;
    outcome: string;
  };
  usedAi: boolean;
  note?: string;
}

export interface ExtractedPaperSummary {
  paperId: string;
  title: string;
  summary: string;
  studyDesign: string;
  population: string;
  intervention: string;
  comparison: string;
  outcome: string;
  drugInfo: string;
  dosage: string;
  keyFindings: string[];
  limitations: string;
}

export interface AiSummarizeResponse {
  mode: 'summarize' | 'compare';
  language: 'en' | 'fa';
  overallSynthesis: string;
  papers: ExtractedPaperSummary[];
  comparisonPoints?: {
    dimension: string;
    values: Record<string, string>;
  }[];
  usedAi: boolean;
  note?: string;
}

export const SOURCE_META: Record<
  SourceId,
  { label: string; shortLabel: string; badgeClass: string }
> = {
  pubmed: {
    label: 'PubMed',
    shortLabel: 'PM',
    badgeClass:
      'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800/60',
  },
  europepmc: {
    label: 'Europe PMC / PMC',
    shortLabel: 'EPMC',
    badgeClass:
      'bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300 border-teal-200 dark:border-teal-800/60',
  },
  openalex: {
    label: 'OpenAlex',
    shortLabel: 'OA',
    badgeClass:
      'bg-violet-100 text-violet-800 dark:bg-violet-950/60 dark:text-violet-300 border-violet-200 dark:border-violet-800/60',
  },
  semanticscholar: {
    label: 'Semantic Scholar',
    shortLabel: 'S2',
    badgeClass:
      'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800/60',
  },
  preprints: {
    label: 'medRxiv / bioRxiv',
    shortLabel: 'PPR',
    badgeClass:
      'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800/60',
  },
  clinicaltrials: {
    label: 'ClinicalTrials.gov',
    shortLabel: 'CT',
    badgeClass:
      'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60',
  },
};
