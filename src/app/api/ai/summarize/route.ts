import { NextRequest, NextResponse } from 'next/server';
import { AiSummarizeResponse, Paper } from '@/lib/types';

export const dynamic = 'force-dynamic';

function buildFallbackSummary(
  papers: Paper[],
  mode: 'summarize' | 'compare',
  language: 'en' | 'fa'
): AiSummarizeResponse {
  return {
    mode,
    language,
    overallSynthesis:
      language === 'fa'
        ? 'کلید API جِمینی در بخش تنظیمات وارد نشده است؛ خلاصه اولیه بر اساس چکیده موجود نمایش داده می‌شود. برای استخراج دقیق PICO، دوز دارو و مقایسه هوشمند، کلید Gemini API را در تنظیمات اضافه کنید.'
        : 'No Gemini API key is configured in Settings, so a structured preview from each available abstract is shown below. Add your Gemini API key in Settings for full AI synthesis, PICO extraction, dosage details, and side-by-side comparison.',
    papers: papers.map((p) => ({
      paperId: p.id,
      title: p.title,
      summary: p.tldr || p.abstract?.slice(0, 420) || 'No abstract available.',
      studyDesign: p.publicationTypes?.[0] || 'Not specified',
      population: '—',
      intervention: '—',
      comparison: '—',
      outcome: '—',
      drugInfo: '—',
      dosage: '—',
      keyFindings: p.abstract
        ? [p.abstract.slice(0, 220) + (p.abstract.length > 220 ? '…' : '')]
        : ['Abstract unavailable for extraction.'],
      limitations: '—',
    })),
    usedAi: false,
    note: 'Add a Gemini API key in Settings to unlock AI summarization and comparison.',
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      papers?: Paper[];
      mode?: 'summarize' | 'compare';
      language?: 'en' | 'fa';
    };
    const papers = (body.papers || []).slice(0, 8);
    const mode = body.mode === 'compare' ? 'compare' : 'summarize';
    const language = body.language === 'fa' ? 'fa' : 'en';

    if (papers.length === 0) {
      return NextResponse.json({ error: 'Select at least one paper.' }, { status: 400 });
    }

    const apiKey =
      req.headers.get('x-gemini-api-key')?.trim() ||
      process.env.GEMINI_API_KEY?.trim() ||
      '';

    if (!apiKey) {
      return NextResponse.json(buildFallbackSummary(papers, mode, language));
    }

    const langInstruction =
      language === 'fa'
        ? 'Write ALL text values in clear, academic Persian (فارسی) suitable for medical/pharmacy researchers. Keep drug generic names, p-values, dosages, and units accurate.'
        : 'Write ALL text values in clear, concise academic English suitable for medical/pharmacy researchers.';

    const paperDump = papers
      .map(
        (p, idx) =>
          `[${idx + 1}] ID: ${p.id}\nTitle: ${p.title}\nAuthors: ${p.authors
            .slice(0, 4)
            .join(', ')}\nYear: ${p.year || 'N/A'}\nJournal: ${
            p.journal || 'N/A'
          }\nPublication Types: ${(p.publicationTypes || []).join(', ') || 'N/A'}\nAbstract: ${
            p.abstract || p.tldr || 'No abstract available.'
          }`
      )
      .join('\n\n');

    const prompt = `You are a clinical pharmacist and evidence-based medicine research assistant.
Task mode: ${mode === 'compare' ? 'Compare these studies side-by-side AND extract structured PICO/drug details.' : 'Summarize each study and extract structured PICO, drug, dosage, and key findings.'}
${langInstruction}
Do NOT invent facts absent from the provided abstracts; use "Not reported" (or "گزارش نشده" in Persian) when missing.

Papers:
${paperDump}

Respond ONLY with valid JSON matching this exact schema:
{
  "overallSynthesis": "2-4 sentence synthesis across all selected papers",
  "papers": [
    {
      "paperId": "exact ID from input",
      "title": "paper title",
      "summary": "concise 2-3 sentence summary",
      "studyDesign": "e.g., Randomized Controlled Trial / Systematic Review / Cohort",
      "population": "P",
      "intervention": "I",
      "comparison": "C",
      "outcome": "O",
      "drugInfo": "drug(s), class, or N/A",
      "dosage": "reported dose/duration or Not reported",
      "keyFindings": ["finding 1", "finding 2"],
      "limitations": "reported or inferred brief limitation"
    }
  ]${
    mode === 'compare'
      ? `,
  "comparisonPoints": [
    {
      "dimension": "Study Design",
      "values": { "exact paperId": "value" }
    },
    {
      "dimension": "Drug / Intervention & Dosage",
      "values": { "exact paperId": "value" }
    },
    {
      "dimension": "Primary Outcome",
      "values": { "exact paperId": "value" }
    },
    {
      "dimension": "Key Efficacy / Safety Finding",
      "values": { "exact paperId": "value" }
    }
  ]`
      : ''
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
      signal: AbortSignal.timeout(25000),
    });

    if (!res.ok) {
      const fallback = buildFallbackSummary(papers, mode, language);
      fallback.note = `Gemini API returned HTTP ${res.status}. Showing abstract preview instead.`;
      return NextResponse.json(fallback);
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
    const parsed = JSON.parse(cleaned) as Partial<AiSummarizeResponse>;

    return NextResponse.json({
      mode,
      language,
      overallSynthesis: parsed.overallSynthesis || '',
      papers: Array.isArray(parsed.papers) ? parsed.papers : [],
      comparisonPoints: Array.isArray(parsed.comparisonPoints)
        ? parsed.comparisonPoints
        : undefined,
      usedAi: true,
    } satisfies AiSummarizeResponse);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Summarization failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
