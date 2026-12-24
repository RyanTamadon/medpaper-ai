import { Paper, SavedPaper } from './types';

function escapeCsv(value?: string | number | boolean | null): string {
  if (value === undefined || value === null) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toRIS(papers: Array<Paper | SavedPaper>): string {
  return papers
    .map((p) => {
      const lines: string[] = ['TY  - JOUR'];
      lines.push(`TI  - ${p.title}`);
      for (const author of p.authors || []) {
        lines.push(`AU  - ${author}`);
      }
      if (p.journal) lines.push(`JO  - ${p.journal}`);
      if (p.year) lines.push(`PY  - ${p.year}`);
      if (p.abstract) lines.push(`AB  - ${p.abstract.replace(/\r?\n/g, ' ')}`);
      if (p.doi) lines.push(`DO  - ${p.doi}`);
      if (p.pmid) lines.push(`AN  - PMID:${p.pmid}`);
      if (p.pdfUrl) lines.push(`L1  - ${p.pdfUrl}`);
      const url = p.pubmedUrl || (p.doi ? `https://doi.org/${p.doi}` : p.landingUrl);
      if (url) lines.push(`UR  - ${url}`);
      if ('notes' in p && p.notes) lines.push(`N1  - ${p.notes.replace(/\r?\n/g, ' ')}`);
      if ('screeningStatus' in p && p.screeningStatus) {
        lines.push(`KW  - screening:${p.screeningStatus}`);
      }
      lines.push('ER  - ');
      return lines.join('\r\n');
    })
    .join('\r\n\r\n');
}

function makeBibKey(paper: Paper, idx: number): string {
  const firstAuthor = (paper.authors?.[0] || 'paper')
    .split(/[\s,]+/)
    .filter(Boolean)
    .slice(-1)[0]
    ?.replace(/[^a-zA-Z]/g, '')
    .toLowerCase() || 'paper';
  const year = paper.year || 'nd';
  const idPart = paper.pmid || String(idx + 1);
  return `${firstAuthor}${year}_${idPart}`;
}

export function toBibTeX(papers: Array<Paper | SavedPaper>): string {
  return papers
    .map((p, idx) => {
      const key = makeBibKey(p, idx);
      const isPreprint = p.sources.includes('preprints');
      const entryType = isPreprint ? 'misc' : 'article';
      const fields: string[] = [];
      fields.push(`  title = {${p.title.replace(/[{}]/g, '')}}`);
      if (p.authors?.length) {
        fields.push(`  author = {${p.authors.join(' and ')}}`);
      }
      if (p.journal) {
        fields.push(
          `  ${isPreprint ? 'howpublished' : 'journal'} = {${p.journal.replace(/[{}]/g, '')}}`
        );
      }
      if (p.year) fields.push(`  year = {${p.year}}`);
      if (p.doi) fields.push(`  doi = {${p.doi}}`);
      if (p.pmid) fields.push(`  pmid = {${p.pmid}}`);
      if (p.abstract) {
        fields.push(`  abstract = {${p.abstract.replace(/[{}]/g, '').replace(/\r?\n/g, ' ')}}`);
      }
      const url = p.pdfUrl || p.pubmedUrl || (p.doi ? `https://doi.org/${p.doi}` : p.landingUrl);
      if (url) fields.push(`  url = {${url}}`);
      return `@${entryType}{${key},\n${fields.join(',\n')}\n}`;
    })
    .join('\n\n');
}

export function toCSV(papers: Array<Paper | SavedPaper>): string {
  const headers = [
    'Title',
    'Authors',
    'Journal',
    'Year',
    'DOI',
    'PMID',
    'PMCID',
    'Citations',
    'OpenAccess',
    'PDF_URL',
    'Sources',
    'ScreeningStatus',
    'Notes',
    'Abstract',
  ];
  const rows = papers.map((p) => [
    escapeCsv(p.title),
    escapeCsv((p.authors || []).join('; ')),
    escapeCsv(p.journal),
    escapeCsv(p.year),
    escapeCsv(p.doi),
    escapeCsv(p.pmid),
    escapeCsv(p.pmcid),
    escapeCsv(p.citationCount),
    escapeCsv(p.isOpenAccess ? 'Yes' : 'No'),
    escapeCsv(p.pdfUrl),
    escapeCsv(p.sources.join(', ')),
    escapeCsv('screeningStatus' in p ? p.screeningStatus : ''),
    escapeCsv('notes' in p ? p.notes : ''),
    escapeCsv(p.abstract),
  ]);
  return '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
}

export function downloadTextFile(
  content: string,
  filename: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
