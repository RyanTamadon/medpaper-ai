import { NextRequest, NextResponse } from 'next/server';
import { QueryBuilderResult } from '@/lib/types';

export const dynamic = 'force-dynamic';

function buildHeuristicQuery(topic: string): QueryBuilderResult {
  const clean = topic.trim();
  const terms = clean
    .split(/\s+(?:and|AND|و)\s+|[,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const pubmedQuery =
    terms.length > 1
      ? terms.map((t) => `("${t}"[Title/Abstract])`).join(' AND ')
      : `("${clean}"[Title/Abstract])`;

  const europePmcQuery =
    terms.length > 1
      ? terms.map((t) => `("${t}")`).join(' AND ')
      : clean;

  return {
    englishTopic: clean,
    pubmedQuery,
    europePmcQuery,
    openAlexQuery: clean,
    meshTerms: terms.slice(0, 5),
    pico: {
      population: terms[0] || '',
      intervention: terms[1] || '',
      comparison: 'Standard care / Placebo (adjust if needed)',
      outcome: terms[2] || 'Clinical efficacy / Safety',
    },
    usedAi: false,
    note: 'Add a free Google Gemini API key in Settings for Persian-to-English MeSH translation and smarter Boolean queries.',
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { topic?: string };
    const topic = (body.topic || '').trim();
    if (!topic) {
      return NextResponse.json({ error: 'Topic or PICO question is required.' }, { status: 400 });
    }

    const apiKey =
      req.headers.get('x-gemini-api-key')?.trim() ||
      process.env.GEMINI_API_KEY?.trim() ||
      '';

    if (!apiKey) {
      return NextResponse.json(buildHeuristicQuery(topic));
    }

    const prompt = `You are a senior medical librarian specializing in systematic reviews, PubMed MeSH, Europe PMC, and pharmacology literature searches.
Convert the following research topic or PICO question (it may be in Persian or English) into optimized search queries.

User input:
"""${topic}"""

Respond ONLY with valid JSON (no markdown fences) matching this exact schema:
{
  "englishTopic": "concise English search phrase",
  "pubmedQuery": "optimized PubMed Boolean query with [MeSH Terms] and [Title/Abstract] tags",
  "europePmcQuery": "clean Boolean query suitable for Europe PMC",
  "openAlexQuery": "clean keyword phrase suitable for OpenAlex",
  "meshTerms": ["MeSH Term 1", "MeSH Term 2"],
  "pico": {
    "population": "P",
    "intervention": "I",
    "comparison": "C",
    "outcome": "O"
  }
}`;

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;

    const res = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      const fallback = buildHeuristicQuery(topic);
      fallback.note = `Gemini API returned HTTP ${res.status}. Using rule-based query builder instead.`;
      return NextResponse.json(fallback);
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
    const parsed = JSON.parse(cleaned) as Partial<QueryBuilderResult>;

    return NextResponse.json({
      englishTopic: parsed.englishTopic || topic,
      pubmedQuery: parsed.pubmedQuery || topic,
      europePmcQuery: parsed.europePmcQuery || parsed.englishTopic || topic,
      openAlexQuery: parsed.openAlexQuery || parsed.englishTopic || topic,
      meshTerms: Array.isArray(parsed.meshTerms) ? parsed.meshTerms : [],
      pico: {
        population: parsed.pico?.population || '',
        intervention: parsed.pico?.intervention || '',
        comparison: parsed.pico?.comparison || '',
        outcome: parsed.pico?.outcome || '',
      },
      usedAi: true,
    } satisfies QueryBuilderResult);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Query builder error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
