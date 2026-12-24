import { NextRequest, NextResponse } from 'next/server';
import { normalizeDoi } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const USER_AGENT =
  'Mozilla/5.0 (compatible; Google-Agent; +https://developers.google.com/crawling/docs/crawlers-fetchers/google-agent)';

export async function GET(req: NextRequest) {
  const rawDoi = req.nextUrl.searchParams.get('doi');
  const doi = normalizeDoi(rawDoi);
  if (!doi) {
    return NextResponse.json({ error: 'Valid DOI is required.' }, { status: 400 });
  }

  try {
    const res = await fetch(
      `https://api.crossref.org/works/${encodeURIComponent(doi)}`,
      {
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(10000),
      }
    );
    if (!res.ok) {
      return NextResponse.json(
        { error: `Crossref lookup failed (${res.status})` },
        { status: res.status }
      );
    }
    const json = (await res.json()) as { message?: Record<string, unknown> };
    const m = json.message || {};
    return NextResponse.json({
      doi,
      title: Array.isArray(m.title) ? m.title[0] : undefined,
      journal: Array.isArray(m['container-title'])
        ? m['container-title'][0]
        : undefined,
      publisher: m.publisher,
      citationCount: m['is-referenced-by-count'],
      url: m.URL,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Crossref error';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
