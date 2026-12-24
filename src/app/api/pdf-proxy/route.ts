import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const USER_AGENT =
  'Mozilla/5.0 (compatible; Google-Agent; +https://developers.google.com/crawling/docs/crawlers-fetchers/google-agent)';

function isBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h.endsWith('.local') ||
    h.endsWith('.internal')
  ) {
    return true;
  }
  if (/^10\./.test(h)) return true;
  if (/^192\.168\./.test(h)) return true;
  if (/^169\.254\./.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(h)) return true;
  return false;
}

function sanitizeFilename(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100);
  return cleaned.toLowerCase().endsWith('.pdf') ? cleaned : `${cleaned || 'paper'}.pdf`;
}

export async function GET(req: NextRequest) {
  const rawUrl = req.nextUrl.searchParams.get('url');
  const rawFilename = req.nextUrl.searchParams.get('filename') || 'paper.pdf';

  if (!rawUrl) {
    return NextResponse.json({ error: 'Missing url parameter.' }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: 'Invalid URL.' }, { status: 400 });
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return NextResponse.json({ error: 'Only HTTP/HTTPS URLs are allowed.' }, { status: 400 });
  }
  if (isBlockedHost(parsed.hostname)) {
    return NextResponse.json({ error: 'Disallowed target host.' }, { status: 403 });
  }

  try {
    const upstream = await fetch(parsed.toString(), {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/pdf,application/octet-stream,*/*',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(25000),
    });

    if (!upstream.ok) {
      return NextResponse.json(
        {
          error: `Upstream returned HTTP ${upstream.status}. This PDF may require publisher/university access.`,
        },
        { status: 502 }
      );
    }

    const contentType = upstream.headers.get('content-type') || '';
    const arrayBuf = await upstream.arrayBuffer();
    const bytes = new Uint8Array(arrayBuf);

    // Check %PDF magic bytes or content-type
    const startsWithPdf =
      bytes.length >= 4 &&
      bytes[0] === 0x25 && // %
      bytes[1] === 0x50 && // P
      bytes[2] === 0x44 && // D
      bytes[3] === 0x46;   // F

    if (!startsWithPdf && contentType.toLowerCase().includes('text/html')) {
      return NextResponse.json(
        {
          error:
            'The target URL returned a web page (likely a paywall or redirect) instead of a direct open-access PDF.',
        },
        { status: 422 }
      );
    }

    const filename = sanitizeFilename(rawFilename);
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch PDF.';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
