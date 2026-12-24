# MedPaperAI — Medicine & Pharmacy Research Agent

An AI-assisted, legal open-access research paper search, batch PDF downloader, systematic-review screening library, and PICO summarization web app built with **Next.js (App Router)**, **TypeScript**, and **Tailwind CSS**.

## Key Features
- **No database required** — uses browser `localStorage` exclusively for saved papers, screening status, notes, theme, and optional API keys.
- **Parallel Multi-Source Search** via server-side Next.js API routes (no CORS issues) with deduplication by DOI, PMID, PMCID, and normalized title:
  - **PubMed (NCBI E-utilities)**
  - **Europe PMC & PubMed Central (PMC)**
  - **OpenAlex**
  - **Semantic Scholar** (graceful HTTP 429 handling)
  - **medRxiv / bioRxiv preprints** (via Europe PMC `SRC:PPR`)
  - **ClinicalTrials.gov API v2**
  - **Unpaywall** (optional legal OA PDF resolution when email is set in Settings)
  - **Crossref** (`/api/crossref?doi=...` DOI normalization & metadata lookup)
- **Strict Legal Open-Access Policy** — only direct, legal open-access PDFs are downloaded via `/api/pdf-proxy` (SSRF-protected) and bundled via `/api/batch-zip` with a `MANIFEST.txt` summary. Paywalled articles are clearly labeled with direct DOI/PubMed links.
- **Smart Screening & Export** — `New` / `Include` / `Maybe` / `Exclude` tags, personal notes (English & Persian RTL-aware), and one-click export to **RIS**, **BibTeX**, **CSV**, and **PDF ZIP**.
- **Optional Gemini AI Assistant** — Persian/English AI Query Builder (PICO -> Boolean/MeSH), abstract summarization, drug/dosage/PICO extraction tables, and side-by-side comparison. Enter your optional `GEMINI_API_KEY` in Settings.

## Local Development

```bash
npm install
npm run dev -- -p 3001
```

Open [http://localhost:3001](http://localhost:3001).

## Deploy to Vercel
Push this folder to a GitHub repository and import it into Vercel. No environment variables or database setup are required — users can optionally supply their own `GEMINI_API_KEY` and Unpaywall email inside the app Settings modal (or set `GEMINI_API_KEY` / `UNPAYWALL_EMAIL` as optional Vercel env vars).
