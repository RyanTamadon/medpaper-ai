import { NextRequest, NextResponse } from 'next/server';
import {
  ArticleType,
  ClinicalTrial,
  Paper,
  SearchFilters,
  SearchResponse,
  SourceId,
  SourceStatus,
  SOURCE_META,
} from '@/lib/types';
import { deduplicatePapers } from '@/lib/utils';
import { searchPubMed } from '@/lib/sources/pubmed';
import { searchEuropePMC, searchPreprints } from '@/lib/sources/europepmc';
import { searchOpenAlex } from '@/lib/sources/openalex';
import { RateLimitError, searchSemanticScholar } from '@/lib/sources/semanticscholar';
import { enrichWithUnpaywall } from '@/lib/sources/unpaywall';
import { searchClinicalTrials } from '@/lib/sources/clinicaltrials';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  try {
    const body = (await req.json()) as Partial<SearchFilters>;
    const query = (body.query || '').trim();
    if (!query) {
      return NextResponse.json({ error: 'Search query is required.' }, { status: 400 });
    }

    const sources: SourceId[] =
      Array.isArray(body.sources) && body.sources.length > 0
        ? body.sources
        : ['pubmed', 'europepmc', 'openalex', 'semanticscholar', 'preprints'];

    const articleType: ArticleType = body.articleType || 'all';
    const yearFrom = body.yearFrom ? Number(body.yearFrom) : undefined;
    const yearTo = body.yearTo ? Number(body.yearTo) : undefined;
    const oaOnly = Boolean(body.oaOnly);
    const maxResults = Math.min(Math.max(Number(body.maxResults) || 15, 5), 40);
    const sortBy = body.sortBy || 'relevance';

    const unpaywallEmail =
      req.headers.get('x-unpaywall-email') || process.env.UNPAYWALL_EMAIL || '';

    const sourcesStatus: SourceStatus[] = [];
    const collectedPapers: Paper[] = [];
    let trials: ClinicalTrial[] = [];

    const tasks = sources.map(async (source) => {
      const t0 = Date.now();
      const label = SOURCE_META[source]?.label || source;
      try {
        if (source === 'pubmed') {
          const rows = await searchPubMed({
            query,
            articleType,
            yearFrom,
            yearTo,
            maxResults,
          });
          collectedPapers.push(...rows);
          sourcesStatus.push({
            source,
            label,
            status: 'ok',
            count: rows.length,
            latencyMs: Date.now() - t0,
          });
        } else if (source === 'europepmc') {
          const rows = await searchEuropePMC({
            query,
            articleType,
            yearFrom,
            yearTo,
            maxResults,
            oaOnly,
          });
          collectedPapers.push(...rows);
          sourcesStatus.push({
            source,
            label,
            status: 'ok',
            count: rows.length,
            latencyMs: Date.now() - t0,
          });
        } else if (source === 'openalex') {
          const rows = await searchOpenAlex({
            query,
            articleType,
            yearFrom,
            yearTo,
            maxResults,
            oaOnly,
          });
          collectedPapers.push(...rows);
          sourcesStatus.push({
            source,
            label,
            status: 'ok',
            count: rows.length,
            latencyMs: Date.now() - t0,
          });
        } else if (source === 'semanticscholar') {
          const rows = await searchSemanticScholar({
            query,
            yearFrom,
            yearTo,
            maxResults: Math.min(maxResults, 20),
            oaOnly,
          });
          collectedPapers.push(...rows);
          sourcesStatus.push({
            source,
            label,
            status: 'ok',
            count: rows.length,
            latencyMs: Date.now() - t0,
          });
        } else if (source === 'preprints') {
          const rows = await searchPreprints({
            query,
            yearFrom,
            yearTo,
            maxResults: Math.min(maxResults, 15),
          });
          collectedPapers.push(...rows);
          sourcesStatus.push({
            source,
            label,
            status: 'ok',
            count: rows.length,
            latencyMs: Date.now() - t0,
          });
        } else if (source === 'clinicaltrials') {
          const rows = await searchClinicalTrials({
            query,
            maxResults: Math.min(maxResults, 20),
          });
          trials = rows;
          sourcesStatus.push({
            source,
            label,
            status: 'ok',
            count: rows.length,
            latencyMs: Date.now() - t0,
          });
        }
      } catch (err) {
        const isRateLimit = err instanceof RateLimitError;
        const message = err instanceof Error ? err.message : 'Unknown source error';
        sourcesStatus.push({
          source,
          label,
          status: isRateLimit ? 'rate_limited' : 'error',
          count: 0,
          latencyMs: Date.now() - t0,
          message,
        });
      }
    });

    await Promise.allSettled(tasks);

    // Deduplicate across all paper sources
    const totalRaw = collectedPapers.length;
    let papers = deduplicatePapers(collectedPapers);

    // Optional Unpaywall enrichment for DOIs missing direct PDF URL
    let unpaywallEnriched = 0;
    if (unpaywallEmail) {
      unpaywallEnriched = await enrichWithUnpaywall(papers, unpaywallEmail, 10);
    }

    // Apply post-merge filters
    if (oaOnly) {
      papers = papers.filter((p) => p.isOpenAccess && Boolean(p.pdfUrl));
    }
    if (yearFrom) {
      papers = papers.filter((p) => !p.year || p.year >= yearFrom);
    }
    if (yearTo) {
      papers = papers.filter((p) => !p.year || p.year <= yearTo);
    }

    // Sort results
    if (sortBy === 'citations') {
      papers.sort((a, b) => (b.citationCount || 0) - (a.citationCount || 0));
    } else if (sortBy === 'year_desc') {
      papers.sort((a, b) => (b.year || 0) - (a.year || 0));
    } else {
      // Relevance: boost multi-source matches + OA availability + citations
      papers.sort((a, b) => {
        const scoreA =
          a.sources.length * 10 +
          (a.pdfUrl ? 5 : 0) +
          (a.abstract ? 3 : 0) +
          Math.min((a.citationCount || 0) / 50, 8);
        const scoreB =
          b.sources.length * 10 +
          (b.pdfUrl ? 5 : 0) +
          (b.abstract ? 3 : 0) +
          Math.min((b.citationCount || 0) / 50, 8);
        return scoreB - scoreA;
      });
    }

    // Keep source status in requested order
    const orderMap = new Map(sources.map((s, i) => [s, i]));
    sourcesStatus.sort(
      (a, b) => (orderMap.get(a.source) ?? 99) - (orderMap.get(b.source) ?? 99)
    );

    const response: SearchResponse = {
      query,
      papers,
      trials,
      sourcesStatus,
      totalRaw,
      totalUnique: papers.length,
      unpaywallEnriched,
      durationMs: Date.now() - startedAt,
    };

    return NextResponse.json(response);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Search failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
