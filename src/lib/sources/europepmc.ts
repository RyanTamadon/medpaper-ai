import { ArticleType, Paper } from '../types';
import { normalizeDoi, stripHtml } from '../utils';

const EPMC_BASE = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search';
const USER_AGENT =
  'Mozilla/5.0 (compatible; Google-Agent; +https://developers.google.com/crawling/docs/crawlers-fetchers/google-agent)';

interface EpmcItem {
  id?: string;
  source?: string;
  pmid?: string;
  pmcid?: string;
  doi?: string;
  title?: string;
  authorString?: string;
  journalTitle?: string;
  journalInfo?: { journal?: { title?: string; medlineAbbreviation?: string } };
  pubYear?: string;
  abstractText?: string;
  citedByCount?: number;
  isOpenAccess?: string;
  pubTypeList?: { pubType?: string[] };
  fullTextUrlList?: {
    fullTextUrl?: Array<{
      availability?: string;
      availabilityCode?: string;
      documentStyle?: string;
      site?: string;
      url?: string;
    }>;
  };
}

function buildEpmcQuery(
  query: string,
  articleType: ArticleType,
  yearFrom?: number,
  yearTo?: number,
  preprintsOnly?: boolean
): string {
  const parts: string[] = [`(${query})`];
  if (preprintsOnly || articleType === 'preprint') {
    parts.push('SRC:PPR');
  } else if (articleType === 'review') {
    parts.push('PUB_TYPE:"Review"');
  } else if (articleType === 'systematic_review') {
    parts.push('(PUB_TYPE:"Systematic Review" OR "systematic review")');
  } else if (articleType === 'rct') {
    parts.push('(PUB_TYPE:"Randomized Controlled Trial" OR PUB_TYPE:"Clinical Trial")');
  }
  if (yearFrom || yearTo) {
    const start = yearFrom || 1900;
    const end = yearTo || new Date().getFullYear() + 1;
    parts.push(`(FIRST_PDATE:[${start}-01-01 TO ${end}-12-31])`);
  }
  return parts.join(' AND ');
}

function mapEpmcItem(item: EpmcItem, sourceTag: 'europepmc' | 'preprints'): Paper | null {
  const title = stripHtml(item.title);
  if (!title) return null;

  const doi = normalizeDoi(item.doi);
  const pmid = item.pmid?.trim();
  const pmcid = item.pmcid?.trim().toUpperCase();
  const authors = item.authorString
    ? item.authorString
        .replace(/\.$/, '')
        .split(/,\s*/)
        .map((a) => a.trim())
        .filter(Boolean)
    : [];

  const journal =
    item.journalTitle ||
    item.journalInfo?.journal?.medlineAbbreviation ||
    item.journalInfo?.journal?.title ||
    (sourceTag === 'preprints' ? 'medRxiv / bioRxiv Preprint' : undefined);

  const year = item.pubYear ? Number(item.pubYear) : undefined;
  const abstract = item.abstractText ? stripHtml(item.abstractText) : undefined;

  let pdfUrl: string | undefined;
  let pdfSource: string | undefined;

  const urls = item.fullTextUrlList?.fullTextUrl || [];
  const oaPdfEntry = urls.find(
    (u) =>
      u.documentStyle?.toLowerCase() === 'pdf' &&
      (u.availabilityCode === 'OA' || u.availabilityCode === 'F' || u.availability?.toLowerCase().includes('open')) &&
      u.url
  );
  if (oaPdfEntry?.url) {
    pdfUrl = oaPdfEntry.url;
    pdfSource = oaPdfEntry.site || 'Europe PMC';
  } else if (pmcid && (item.isOpenAccess === 'Y' || item.source === 'PMC' || item.source === 'MED')) {
    pdfUrl = `https://europepmc.org/backend/ptpmcrender.fcgi?accid=${pmcid}&blobtype=pdf`;
    pdfSource = 'Europe PMC';
  }

  const isOpenAccess = item.isOpenAccess === 'Y' || Boolean(pdfUrl);
  const pubTypes = item.pubTypeList?.pubType || [];

  const landingUrl =
    (pmid && `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`) ||
    (pmcid && `https://europepmc.org/article/PMC/${pmcid}`) ||
    (doi && `https://doi.org/${doi}`) ||
    (item.source && item.id
      ? `https://europepmc.org/article/${item.source}/${item.id}`
      : undefined);

  return {
    id: pmcid
      ? `pmcid:${pmcid}`
      : pmid
        ? `pmid:${pmid}`
        : doi
          ? `doi:${doi}`
          : `epmc:${item.id || title.slice(0, 24)}`,
    title,
    authors,
    journal,
    year,
    abstract,
    doi,
    pmid,
    pmcid,
    citationCount: typeof item.citedByCount === 'number' ? item.citedByCount : undefined,
    publicationTypes: pubTypes,
    sources: [sourceTag],
    isOpenAccess,
    pdfUrl,
    pdfSource,
    pubmedUrl: pmid ? `https://pubmed.ncbi.nlm.nih.gov/${pmid}/` : undefined,
    pmcUrl: pmcid ? `https://pmc.ncbi.nlm.nih.gov/articles/${pmcid}/` : undefined,
    landingUrl,
  };
}

export async function searchEuropePMC(params: {
  query: string;
  articleType: ArticleType;
  yearFrom?: number;
  yearTo?: number;
  maxResults: number;
  oaOnly?: boolean;
}): Promise<Paper[]> {
  let q = buildEpmcQuery(
    params.query,
    params.articleType,
    params.yearFrom,
    params.yearTo,
    false
  );
  if (params.oaOnly) q += ' AND (OPEN_ACCESS:y OR HAS_PDF:y)';
  const pageSize = Math.min(Math.max(params.maxResults, 5), 50);

  const url = `${EPMC_BASE}?query=${encodeURIComponent(
    q
  )}&format=json&resultType=core&pageSize=${pageSize}`;

  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(14000),
  });
  if (!res.ok) {
    throw new Error(`Europe PMC failed (${res.status})`);
  }
  const json = (await res.json()) as { resultList?: { result?: EpmcItem[] } };
  const items = json.resultList?.result || [];
  return items
    .map((item) => mapEpmcItem(item, item.source === 'PPR' ? 'preprints' : 'europepmc'))
    .filter((p): p is Paper => Boolean(p));
}

export async function searchPreprints(params: {
  query: string;
  yearFrom?: number;
  yearTo?: number;
  maxResults: number;
}): Promise<Paper[]> {
  const q = buildEpmcQuery(
    params.query,
    'preprint',
    params.yearFrom,
    params.yearTo,
    true
  );
  const pageSize = Math.min(Math.max(params.maxResults, 5), 30);

  const url = `${EPMC_BASE}?query=${encodeURIComponent(
    q
  )}&format=json&resultType=core&pageSize=${pageSize}`;

  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(14000),
  });
  if (!res.ok) {
    throw new Error(`Preprints search failed (${res.status})`);
  }
  const json = (await res.json()) as { resultList?: { result?: EpmcItem[] } };
  const items = json.resultList?.result || [];

  return items
    .map((item) => {
      const paper = mapEpmcItem(item, 'preprints');
      if (!paper) return null;
      if (paper.doi?.startsWith('10.1101/') && !paper.pdfUrl) {
        paper.pdfUrl = `https://www.medrxiv.org/content/${paper.doi}v1.full.pdf`;
        paper.pdfSource = 'medRxiv/bioRxiv';
        paper.isOpenAccess = true;
      }
      return paper;
    })
    .filter((p): p is Paper => Boolean(p));
}
