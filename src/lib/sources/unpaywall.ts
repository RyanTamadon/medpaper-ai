import { Paper } from '../types';
import { normalizeDoi } from '../utils';

const USER_AGENT =
  'Mozilla/5.0 (compatible; Google-Agent; +https://developers.google.com/crawling/docs/crawlers-fetchers/google-agent)';

interface UnpaywallResponse {
  is_oa?: boolean;
  best_oa_location?: {
    url_for_pdf?: string;
    url?: string;
    host_type?: string;
    version?: string;
  };
}

export async function enrichWithUnpaywall(
  papers: Paper[],
  email: string,
  maxLookups = 10
): Promise<number> {
  const cleanEmail = email.trim();
  if (!cleanEmail || !cleanEmail.includes('@')) return 0;

  const candidates = papers
    .filter((p) => p.doi && !p.pdfUrl)
    .slice(0, maxLookups);

  if (candidates.length === 0) return 0;

  let enriched = 0;
  await Promise.allSettled(
    candidates.map(async (paper) => {
      const doi = normalizeDoi(paper.doi);
      if (!doi) return;
      const url = `https://api.unpaywall.org/v2/${encodeURIComponent(doi)}?email=${encodeURIComponent(
        cleanEmail
      )}`;
      const res = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) return;
      const data = (await res.json()) as UnpaywallResponse;
      const pdfUrl = data.best_oa_location?.url_for_pdf;
      if (pdfUrl) {
        paper.pdfUrl = pdfUrl;
        paper.pdfSource = 'Unpaywall';
        paper.isOpenAccess = true;
        enriched++;
      } else if (data.is_oa && data.best_oa_location?.url) {
        paper.isOpenAccess = true;
        paper.landingUrl = paper.landingUrl || data.best_oa_location.url;
      }
    })
  );

  return enriched;
}
