import { ArticleType, Paper } from '../types';
import { normalizeDoi, reconstructOpenAlexAbstract, stripHtml } from '../utils';

const OPENALEX_BASE = 'https://api.openalex.org/works';
const USER_AGENT =
  'Mozilla/5.0 (compatible; Google-Agent; +https://developers.google.com/crawling/docs/crawlers-fetchers/google-agent)';

interface OpenAlexWork {
  id?: string;
  doi?: string;
  title?: string;
  publication_year?: number;
  cited_by_count?: number;
  type?: string;
  ids?: {
    pmid?: string;
    pmcid?: string;
    doi?: string;
  };
  authorships?: Array<{
    author?: { display_name?: string };
  }>;
  primary_location?: {
    source?: { display_name?: string };
    landing_page_url?: string;
    pdf_url?: string;
  };
  open_access?: {
    is_oa?: boolean;
    oa_url?: string;
  };
  best_oa_location?: {
    pdf_url?: string;
    landing_page_url?: string;
    source?: { display_name?: string };
  };
  abstract_inverted_index?: Record<string, number[]>;
}

export async function searchOpenAlex(params: {
  query: string;
  articleType: ArticleType;
  yearFrom?: number;
  yearTo?: number;
  maxResults: number;
  oaOnly?: boolean;
}): Promise<Paper[]> {
  const filters: string[] = [];
  if (params.yearFrom && params.yearTo) {
    filters.push(`publication_year:${params.yearFrom}-${params.yearTo}`);
  } else if (params.yearFrom) {
    filters.push(`from_publication_date:${params.yearFrom}-01-01`);
  } else if (params.yearTo) {
    filters.push(`to_publication_date:${params.yearTo}-12-31`);
  }

  if (params.oaOnly) {
    filters.push('is_oa:true');
  }
  if (params.articleType === 'review') {
    filters.push('type:review');
  } else if (params.articleType === 'preprint') {
    filters.push('type:preprint');
  }

  const perPage = Math.min(Math.max(params.maxResults, 5), 50);
  const queryParams = new URLSearchParams({
    search:
      params.articleType === 'systematic_review'
        ? `${params.query} systematic review`
        : params.articleType === 'rct'
          ? `${params.query} randomized controlled trial`
          : params.query,
    'per-page': String(perPage),
    select:
      'id,doi,title,publication_year,cited_by_count,type,ids,authorships,primary_location,open_access,best_oa_location,abstract_inverted_index',
  });
  if (filters.length > 0) {
    queryParams.set('filter', filters.join(','));
  }

  const res = await fetch(`${OPENALEX_BASE}?${queryParams.toString()}`, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(14000),
  });
  if (!res.ok) {
    throw new Error(`OpenAlex failed (${res.status})`);
  }

  const json = (await res.json()) as { results?: OpenAlexWork[] };
  const works = json.results || [];

  return works
    .map((w): Paper | null => {
      const title = stripHtml(w.title);
      if (!title) return null;

      const doi = normalizeDoi(w.doi || w.ids?.doi);
      const pmid = w.ids?.pmid?.match(/\d+/)?.[0];
      const pmcid = w.ids?.pmcid?.match(/PMC\d+/i)?.[0]?.toUpperCase();
      const authors = (w.authorships || [])
        .map((a) => a.author?.display_name)
        .filter((n): n is string => Boolean(n));

      const pdfUrl =
        w.best_oa_location?.pdf_url ||
        (w.primary_location?.pdf_url && w.open_access?.is_oa
          ? w.primary_location.pdf_url
          : undefined) ||
        (pmcid
          ? `https://europepmc.org/backend/ptpmcrender.fcgi?accid=${pmcid}&blobtype=pdf`
          : undefined);

      const isOpenAccess = Boolean(w.open_access?.is_oa || pdfUrl);
      const abstract = reconstructOpenAlexAbstract(w.abstract_inverted_index);

      return {
        id: w.id || (doi ? `doi:${doi}` : `oa:${title.slice(0, 24)}`),
        title,
        authors,
        journal: w.primary_location?.source?.display_name,
        year: w.publication_year,
        abstract,
        doi,
        pmid,
        pmcid,
        citationCount:
          typeof w.cited_by_count === 'number' ? w.cited_by_count : undefined,
        publicationTypes: w.type ? [w.type] : [],
        sources: ['openalex'],
        isOpenAccess,
        pdfUrl,
        pdfSource: pdfUrl ? w.best_oa_location?.source?.display_name || 'OpenAlex' : undefined,
        pubmedUrl: pmid ? `https://pubmed.ncbi.nlm.nih.gov/${pmid}/` : undefined,
        pmcUrl: pmcid ? `https://pmc.ncbi.nlm.nih.gov/articles/${pmcid}/` : undefined,
        landingUrl:
          w.best_oa_location?.landing_page_url ||
          w.primary_location?.landing_page_url ||
          (doi ? `https://doi.org/${doi}` : w.id),
      };
    })
    .filter((p): p is Paper => Boolean(p));
}
