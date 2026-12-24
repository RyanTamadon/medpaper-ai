import { ArticleType, Paper } from '../types';
import { normalizeDoi, stripHtml } from '../utils';

const EUTILS_BASE = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils';
const USER_AGENT =
  'Mozilla/5.0 (compatible; Google-Agent; +https://developers.google.com/crawling/docs/crawlers-fetchers/google-agent)';

function buildPubMedTerm(
  query: string,
  articleType: ArticleType,
  yearFrom?: number,
  yearTo?: number
): string {
  const parts: string[] = [`(${query})`];
  if (articleType === 'review') parts.push('Review[pt]');
  if (articleType === 'systematic_review') parts.push('"Systematic Review"[pt]');
  if (articleType === 'rct') {
    parts.push('("Randomized Controlled Trial"[pt] OR "Clinical Trial"[pt])');
  }
  if (yearFrom || yearTo) {
    const start = yearFrom ? `${yearFrom}/01/01` : '1900/01/01';
    const end = yearTo ? `${yearTo}/12/31` : '3000/12/31';
    parts.push(`("${start}"[Date - Publication] : "${end}"[Date - Publication])`);
  }
  return parts.join(' AND ');
}

function getTagText(xml: string, tag: string): string | undefined {
  const regex = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i');
  const m = xml.match(regex);
  return m ? stripHtml(m[1]) : undefined;
}

function getAllTagTexts(xml: string, tag: string): string[] {
  const regex = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'gi');
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = regex.exec(xml)) !== null) {
    const cleaned = stripHtml(m[1]);
    if (cleaned) out.push(cleaned);
  }
  return out;
}

function parsePubMedXml(xml: string): Paper[] {
  const articles = xml.match(/<PubmedArticle>[\s\S]*?<\/PubmedArticle>/gi) || [];
  const papers: Paper[] = [];

  for (const art of articles) {
    const pmid = getTagText(art, 'PMID');
    const title = getTagText(art, 'ArticleTitle');
    if (!title) continue;

    // Abstract (may have multiple AbstractText nodes with Label attributes)
    const absRegex = /<AbstractText(?:\s+[^>]*Label="([^"]+)"[^>]*)?[^>]*>([\s\S]*?)<\/AbstractText>/gi;
    const absParts: string[] = [];
    let absMatch: RegExpExecArray | null;
    while ((absMatch = absRegex.exec(art)) !== null) {
      const label = absMatch[1];
      const text = stripHtml(absMatch[2]);
      if (text) absParts.push(label ? `${label}: ${text}` : text);
    }
    const abstract = absParts.length > 0 ? absParts.join(' ') : undefined;

    // Authors
    const authorBlocks = art.match(/<Author(?:\s[^>]*)?>[\s\S]*?<\/Author>/gi) || [];
    const authors: string[] = [];
    for (const block of authorBlocks) {
      const last = getTagText(block, 'LastName');
      const fore = getTagText(block, 'ForeName') || getTagText(block, 'Initials');
      const collective = getTagText(block, 'CollectiveName');
      if (last) authors.push(fore ? `${fore} ${last}` : last);
      else if (collective) authors.push(collective);
    }

    const journal =
      getTagText(art, 'ISOAbbreviation') || getTagText(art, 'Title') || undefined;

    // Year
    const pubDateBlock = art.match(/<PubDate>[\s\S]*?<\/PubDate>/i)?.[0] || '';
    let yearStr = getTagText(pubDateBlock, 'Year');
    if (!yearStr) {
      const medline = getTagText(pubDateBlock, 'MedlineDate');
      yearStr = medline?.match(/\b(19|20)\d{2}\b/)?.[0];
    }
    const year = yearStr ? Number(yearStr) : undefined;

    // Identifiers
    const doiMatch = art.match(/<ArticleId\s+IdType="doi"[^>]*>([\s\S]*?)<\/ArticleId>/i);
    const pmcMatch = art.match(/<ArticleId\s+IdType="pmc"[^>]*>([\s\S]*?)<\/ArticleId>/i);
    const doi = normalizeDoi(doiMatch?.[1]);
    const pmcid = pmcMatch ? stripHtml(pmcMatch[1]).toUpperCase() : undefined;

    const publicationTypes = getAllTagTexts(art, 'PublicationType');

    const isOpenAccess = Boolean(pmcid);
    const pdfUrl = pmcid
      ? `https://europepmc.org/backend/ptpmcrender.fcgi?accid=${pmcid}&blobtype=pdf`
      : undefined;

    papers.push({
      id: pmid ? `pmid:${pmid}` : doi ? `doi:${doi}` : `pm:${title.slice(0, 32)}`,
      title,
      authors,
      journal,
      year,
      abstract,
      doi,
      pmid,
      pmcid,
      publicationTypes,
      sources: ['pubmed'],
      isOpenAccess,
      pdfUrl,
      pdfSource: pmcid ? 'PMC' : undefined,
      pubmedUrl: pmid ? `https://pubmed.ncbi.nlm.nih.gov/${pmid}/` : undefined,
      pmcUrl: pmcid ? `https://pmc.ncbi.nlm.nih.gov/articles/${pmcid}/` : undefined,
      landingUrl: pmid
        ? `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`
        : doi
          ? `https://doi.org/${doi}`
          : undefined,
    });
  }

  return papers;
}

export async function searchPubMed(params: {
  query: string;
  articleType: ArticleType;
  yearFrom?: number;
  yearTo?: number;
  maxResults: number;
}): Promise<Paper[]> {
  if (params.articleType === 'preprint') return [];
  const term = buildPubMedTerm(
    params.query,
    params.articleType,
    params.yearFrom,
    params.yearTo
  );
  const retmax = Math.min(Math.max(params.maxResults, 5), 50);

  const esearchUrl = `${EUTILS_BASE}/esearch.fcgi?db=pubmed&term=${encodeURIComponent(
    term
  )}&retmode=json&retmax=${retmax}&sort=relevance&tool=medpaper_ai`;

  const searchRes = await fetch(esearchUrl, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(12000),
  });
  if (!searchRes.ok) {
    throw new Error(`PubMed esearch failed (${searchRes.status})`);
  }
  const searchJson = (await searchRes.json()) as {
    esearchresult?: { idlist?: string[] };
  };
  const ids = searchJson.esearchresult?.idlist || [];
  if (ids.length === 0) return [];

  const efetchUrl = `${EUTILS_BASE}/efetch.fcgi?db=pubmed&id=${ids.join(
    ','
  )}&retmode=xml&tool=medpaper_ai`;

  const fetchRes = await fetch(efetchUrl, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(15000),
  });
  if (!fetchRes.ok) {
    throw new Error(`PubMed efetch failed (${fetchRes.status})`);
  }
  const xml = await fetchRes.text();
  return parsePubMedXml(xml);
}
