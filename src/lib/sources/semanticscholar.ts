import { Paper } from '../types';
import { normalizeDoi, stripHtml } from '../utils';

const S2_BASE = 'https://api.semanticscholar.org/graph/v1/paper/search';
const USER_AGENT =
  'Mozilla/5.0 (compatible; Google-Agent; +https://developers.google.com/crawling/docs/crawlers-fetchers/google-agent)';

interface S2Paper {
  paperId?: string;
  title?: string;
  abstract?: string;
  year?: number;
  venue?: string;
  citationCount?: number;
  isOpenAccess?: boolean;
  openAccessPdf?: { url?: string; status?: string };
  authors?: Array<{ name?: string }>;
  externalIds?: {
    DOI?: string;
    PubMed?: string;
    PubMedCentral?: string;
  };
  tldr?: { text?: string };
  publicationTypes?: string[];
  url?: string;
}

export class RateLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RateLimitError';
  }
}

export async function searchSemanticScholar(params: {
  query: string;
  yearFrom?: number;
  yearTo?: number;
  maxResults: number;
  oaOnly?: boolean;
}): Promise<Paper[]> {
  const limit = Math.min(Math.max(params.maxResults, 5), 25);
  const qp = new URLSearchParams({
    query: params.query,
    limit: String(limit),
    fields:
      'paperId,title,abstract,year,venue,citationCount,isOpenAccess,openAccessPdf,authors,externalIds,tldr,publicationTypes,url',
  });
  if (params.yearFrom || params.yearTo) {
    qp.set('year', `${params.yearFrom || 1900}-${params.yearTo || new Date().getFullYear()}`);
  }
  if (params.oaOnly) {
    qp.set('openAccessPdf', '');
  }

  const res = await fetch(`${S2_BASE}?${qp.toString()}`, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(10000),
  });

  if (res.status === 429) {
    throw new RateLimitError('Semantic Scholar rate limit reached (HTTP 429). Try again shortly.');
  }
  if (!res.ok) {
    throw new Error(`Semantic Scholar failed (${res.status})`);
  }

  const json = (await res.json()) as { data?: S2Paper[] };
  const rows = json.data || [];

  return rows
    .map((item): Paper | null => {
      const title = stripHtml(item.title);
      if (!title) return null;

      const doi = normalizeDoi(item.externalIds?.DOI);
      const pmid = item.externalIds?.PubMed?.trim();
      const rawPmc = item.externalIds?.PubMedCentral?.trim();
      const pmcid = rawPmc ? (rawPmc.startsWith('PMC') ? rawPmc : `PMC${rawPmc}`).toUpperCase() : undefined;
      const pdfUrl = item.openAccessPdf?.url || undefined;

      return {
        id: item.paperId ? `s2:${item.paperId}` : doi ? `doi:${doi}` : `s2:${title.slice(0, 24)}`,
        title,
        authors: (item.authors || []).map((a) => a.name).filter((n): n is string => Boolean(n)),
        journal: item.venue || undefined,
        year: item.year,
        abstract: item.abstract ? stripHtml(item.abstract) : undefined,
        tldr: item.tldr?.text,
        doi,
        pmid,
        pmcid,
        citationCount: typeof item.citationCount === 'number' ? item.citationCount : undefined,
        publicationTypes: item.publicationTypes || [],
        sources: ['semanticscholar'],
        isOpenAccess: Boolean(item.isOpenAccess || pdfUrl),
        pdfUrl,
        pdfSource: pdfUrl ? 'Semantic Scholar' : undefined,
        pubmedUrl: pmid ? `https://pubmed.ncbi.nlm.nih.gov/${pmid}/` : undefined,
        pmcUrl: pmcid ? `https://pmc.ncbi.nlm.nih.gov/articles/${pmcid}/` : undefined,
        landingUrl: item.url || (doi ? `https://doi.org/${doi}` : undefined),
      };
    })
    .filter((p): p is Paper => Boolean(p));
}
