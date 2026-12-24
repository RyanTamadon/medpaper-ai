import { NextRequest, NextResponse } from 'next/server';
import JSZip from 'jszip';
import { makeCleanFilename } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const USER_AGENT =
  'Mozilla/5.0 (compatible; Google-Agent; +https://developers.google.com/crawling/docs/crawlers-fetchers/google-agent)';

interface BatchPaperInput {
  id: string;
  title: string;
  authors?: string[];
  year?: number;
  pmid?: string;
  pmcid?: string;
  doi?: string;
  pdfUrl?: string;
}

function isSafeHttpUrl(urlStr?: string): boolean {
  if (!urlStr) return false;
  try {
    const u = new URL(urlStr);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    const h = u.hostname.toLowerCase();
    if (
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h === '0.0.0.0' ||
      h === '::1' ||
      /^10\./.test(h) ||
      /^192\.168\./.test(h) ||
      /^169\.254\./.test(h)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { papers?: BatchPaperInput[] };
    const papers = (body.papers || []).slice(0, 25);

    if (papers.length === 0) {
      return NextResponse.json({ error: 'No papers provided.' }, { status: 400 });
    }

    const zip = new JSZip();
    const downloaded: string[] = [];
    const skipped: string[] = [];
    const usedNames = new Set<string>();

    const fetchOne = async (paper: BatchPaperInput) => {
      if (!paper.pdfUrl || !isSafeHttpUrl(paper.pdfUrl)) {
        skipped.push(`SKIPPED (No OA PDF): ${paper.title} ${paper.doi ? `[DOI: ${paper.doi}]` : ''}`);
        return;
      }

      try {
        const res = await fetch(paper.pdfUrl, {
          headers: {
            'User-Agent': USER_AGENT,
            Accept: 'application/pdf,application/octet-stream,*/*',
          },
          redirect: 'follow',
          signal: AbortSignal.timeout(18000),
        });
        if (!res.ok) {
          skipped.push(`FAILED (HTTP ${res.status}): ${paper.title} — ${paper.pdfUrl}`);
          return;
        }
        const buf = new Uint8Array(await res.arrayBuffer());
        const isPdf =
          buf.length >= 4 &&
          buf[0] === 0x25 &&
          buf[1] === 0x50 &&
          buf[2] === 0x44 &&
          buf[3] === 0x46;

        if (!isPdf) {
          skipped.push(
            `SKIPPED (Not a direct PDF / likely HTML paywall): ${paper.title} — ${paper.pdfUrl}`
          );
          return;
        }

        let filename = makeCleanFilename({
          authors: paper.authors || [],
          year: paper.year,
          pmid: paper.pmid,
          pmcid: paper.pmcid,
          title: paper.title,
        });
        if (usedNames.has(filename)) {
          filename = filename.replace(/\.pdf$/i, `_${usedNames.size + 1}.pdf`);
        }
        usedNames.add(filename);
        zip.file(filename, buf);
        downloaded.push(`OK: ${filename} — ${paper.title}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Timeout/network error';
        skipped.push(`FAILED (${msg}): ${paper.title}`);
      }
    };

    // Process in batches of 4 for politeness and speed
    for (let i = 0; i < papers.length; i += 4) {
      await Promise.allSettled(papers.slice(i, i + 4).map(fetchOne));
    }

    const manifestLines = [
      'MedPaperAI — Open-Access PDF Batch Export Manifest',
      `Generated: ${new Date().toISOString()}`,
      `Total Selected: ${papers.length}`,
      `Downloaded PDFs: ${downloaded.length}`,
      `Skipped / Unavailable: ${skipped.length}`,
      '',
      '--- DOWNLOADED ---',
      ...(downloaded.length > 0 ? downloaded : ['None']),
      '',
      '--- SKIPPED / PAYWALLED / UNAVAILABLE ---',
      ...(skipped.length > 0 ? skipped : ['None']),
      '',
      'Note: Only legal open-access PDFs are included. Access paywalled papers via your university/institutional subscription.',
    ];
    zip.file('MANIFEST.txt', manifestLines.join('\n'));

    const zipBytes = await zip.generateAsync({ type: 'uint8array' });
    const summaryHeader = JSON.stringify({
      total: papers.length,
      downloaded: downloaded.length,
      skipped: skipped.length,
    });

    return new NextResponse(Buffer.from(zipBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="MedPaperAI_OA_PDFs_${new Date()
          .toISOString()
          .slice(0, 10)}.zip"`,
        'X-Zip-Summary': summaryHeader,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Batch ZIP failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
