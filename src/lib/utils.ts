import { Paper, SourceId } from './types';

export function normalizeDoi(doi?: string | null): string | undefined {
  if (!doi) return undefined;
  const cleaned = doi
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .trim();
  return cleaned.length > 3 ? cleaned : undefined;
}

export function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripHtml(text?: string | null): string {
  if (!text) return '';
  return text
    .replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isRtlText(text?: string): boolean {
  if (!text) return false;
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(
    text
  );
}

export function reconstructOpenAlexAbstract(
  invertedIndex?: Record<string, number[]> | null
): string | undefined {
  if (!invertedIndex || typeof invertedIndex !== 'object') return undefined;
  const positions: Array<[number, string]> = [];
  for (const [word, idxs] of Object.entries(invertedIndex)) {
    if (!Array.isArray(idxs)) continue;
    for (const idx of idxs) {
      if (typeof idx === 'number') {
        positions.push([idx, word]);
      }
    }
  }
  if (positions.length === 0) return undefined;
  positions.sort((a, b) => a[0] - b[0]);
  return positions.map((p) => p[1]).join(' ').trim();
}

export function makeCleanFilename(paper: Pick<Paper, 'authors' | 'year' | 'pmid' | 'pmcid' | 'title'>): string {
  const firstAuthor = paper.authors?.[0] || 'Paper';
  const lastName = firstAuthor
    .split(/[\s,]+/)
    .filter(Boolean)
    .slice(-1)[0]
    ?.replace(/[^a-zA-Z0-9]/g, '') || 'Author';
  const year = paper.year ? String(paper.year) : 'ND';
  const idPart = paper.pmid
    ? `PMID${paper.pmid}`
    : paper.pmcid
      ? paper.pmcid.replace(/[^a-zA-Z0-9]/g, '')
      : paper.title
          .replace(/[^a-zA-Z0-9\s]/g, '')
          .trim()
          .split(/\s+/)
          .slice(0, 4)
          .join('_') || 'paper';
  const raw = `${lastName}_${year}_${idPart}.pdf`;
  return raw.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100);
}

export function formatAuthorsShort(authors: string[], max = 3): string {
  if (!authors || authors.length === 0) return 'Unknown authors';
  if (authors.length <= max) return authors.join(', ');
  return `${authors.slice(0, max).join(', ')} et al.`;
}

function mergePapers(existing: Paper, incoming: Paper): Paper {
  const sourcesSet = new Set<SourceId>([...existing.sources, ...incoming.sources]);
  const pubTypesSet = new Set<string>([
    ...(existing.publicationTypes || []),
    ...(incoming.publicationTypes || []),
  ]);

  const betterAbstract =
    (incoming.abstract?.length || 0) > (existing.abstract?.length || 0)
      ? incoming.abstract
      : existing.abstract;

  const betterPdfUrl = existing.pdfUrl || incoming.pdfUrl;
  const betterPdfSource = existing.pdfUrl ? existing.pdfSource : incoming.pdfSource;

  const citations = Math.max(
    existing.citationCount ?? -1,
    incoming.citationCount ?? -1
  );

  return {
    ...existing,
    title: existing.title.length >= incoming.title.length ? existing.title : incoming.title,
    authors:
      existing.authors.length >= incoming.authors.length
        ? existing.authors
        : incoming.authors,
    journal: existing.journal || incoming.journal,
    year: existing.year || incoming.year,
    abstract: betterAbstract,
    doi: existing.doi || incoming.doi,
    pmid: existing.pmid || incoming.pmid,
    pmcid: existing.pmcid || incoming.pmcid,
    citationCount: citations >= 0 ? citations : undefined,
    publicationTypes: Array.from(pubTypesSet),
    sources: Array.from(sourcesSet),
    isOpenAccess: existing.isOpenAccess || incoming.isOpenAccess || Boolean(betterPdfUrl),
    pdfUrl: betterPdfUrl,
    pdfSource: betterPdfSource,
    landingUrl: existing.landingUrl || incoming.landingUrl,
    pubmedUrl: existing.pubmedUrl || incoming.pubmedUrl,
    pmcUrl: existing.pmcUrl || incoming.pmcUrl,
    tldr: existing.tldr || incoming.tldr,
    language: existing.language || incoming.language,
  };
}

export function deduplicatePapers(papers: Paper[]): Paper[] {
  const result: Paper[] = [];
  const doiMap = new Map<string, number>();
  const pmidMap = new Map<string, number>();
  const pmcidMap = new Map<string, number>();
  const titleMap = new Map<string, number>();

  for (const paper of papers) {
    const cleanDoi = normalizeDoi(paper.doi);
    const cleanTitle = normalizeTitle(paper.title);
    const cleanPmid = paper.pmid?.trim();
    const cleanPmcid = paper.pmcid?.trim().toUpperCase();

    const normalizedPaper: Paper = {
      ...paper,
      doi: cleanDoi,
      pmid: cleanPmid,
      pmcid: cleanPmcid,
    };

    let matchIdx: number | undefined;
    if (cleanDoi && doiMap.has(cleanDoi)) matchIdx = doiMap.get(cleanDoi);
    if (matchIdx === undefined && cleanPmid && pmidMap.has(cleanPmid))
      matchIdx = pmidMap.get(cleanPmid);
    if (matchIdx === undefined && cleanPmcid && pmcidMap.has(cleanPmcid))
      matchIdx = pmcidMap.get(cleanPmcid);
    if (matchIdx === undefined && cleanTitle.length > 15 && titleMap.has(cleanTitle))
      matchIdx = titleMap.get(cleanTitle);

    if (matchIdx !== undefined) {
      const merged = mergePapers(result[matchIdx], normalizedPaper);
      result[matchIdx] = merged;
      if (merged.doi) doiMap.set(merged.doi, matchIdx);
      if (merged.pmid) pmidMap.set(merged.pmid, matchIdx);
      if (merged.pmcid) pmcidMap.set(merged.pmcid, matchIdx);
      if (cleanTitle.length > 15) titleMap.set(cleanTitle, matchIdx);
    } else {
      const idx = result.length;
      result.push(normalizedPaper);
      if (cleanDoi) doiMap.set(cleanDoi, idx);
      if (cleanPmid) pmidMap.set(cleanPmid, idx);
      if (cleanPmcid) pmcidMap.set(cleanPmcid, idx);
      if (cleanTitle.length > 15) titleMap.set(cleanTitle, idx);
    }
  }

  return result;
}
