import { ClinicalTrial } from '../types';

const CT_BASE = 'https://clinicaltrials.gov/api/v2/studies';
const USER_AGENT =
  'Mozilla/5.0 (compatible; Google-Agent; +https://developers.google.com/crawling/docs/crawlers-fetchers/google-agent)';

interface CtStudy {
  protocolSection?: {
    identificationModule?: {
      nctId?: string;
      briefTitle?: string;
      officialTitle?: string;
    };
    statusModule?: {
      overallStatus?: string;
      startDateStruct?: { date?: string };
      completionDateStruct?: { date?: string };
    };
    sponsorCollaboratorsModule?: {
      leadSponsor?: { name?: string };
    };
    descriptionModule?: {
      briefSummary?: string;
    };
    conditionsModule?: {
      conditions?: string[];
    };
    designModule?: {
      studyType?: string;
      phases?: string[];
      enrollmentInfo?: { count?: number };
    };
    armsInterventionsModule?: {
      interventions?: Array<{ name?: string; type?: string }>;
    };
  };
}

export async function searchClinicalTrials(params: {
  query: string;
  maxResults: number;
}): Promise<ClinicalTrial[]> {
  const pageSize = Math.min(Math.max(params.maxResults, 5), 30);
  const url = `${CT_BASE}?query.term=${encodeURIComponent(
    params.query
  )}&pageSize=${pageSize}&format=json`;

  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) {
    throw new Error(`ClinicalTrials.gov failed (${res.status})`);
  }

  const json = (await res.json()) as { studies?: CtStudy[] };
  const studies = json.studies || [];

  return studies
    .map((s): ClinicalTrial | null => {
      const p = s.protocolSection;
      const nctId = p?.identificationModule?.nctId;
      const title =
        p?.identificationModule?.briefTitle ||
        p?.identificationModule?.officialTitle;
      if (!nctId || !title) return null;

      return {
        nctId,
        title,
        briefSummary: p?.descriptionModule?.briefSummary,
        overallStatus: p?.statusModule?.overallStatus || 'UNKNOWN',
        phases: p?.designModule?.phases || [],
        sponsor: p?.sponsorCollaboratorsModule?.leadSponsor?.name,
        conditions: p?.conditionsModule?.conditions || [],
        interventions: (p?.armsInterventionsModule?.interventions || [])
          .map((i) => (i.name ? (i.type ? `${i.name} (${i.type})` : i.name) : ''))
          .filter(Boolean),
        enrollment: p?.designModule?.enrollmentInfo?.count,
        startDate: p?.statusModule?.startDateStruct?.date,
        completionDate: p?.statusModule?.completionDateStruct?.date,
        studyType: p?.designModule?.studyType,
        url: `https://clinicaltrials.gov/study/${nctId}`,
      };
    })
    .filter((t): t is ClinicalTrial => Boolean(t));
}
