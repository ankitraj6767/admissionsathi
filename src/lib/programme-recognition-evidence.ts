import { matchesReviewedInstitutionIdentity, rankedSourceMarker } from './reviewed-institution-identity';
import { z } from 'zod';
import manifest from '../../data/verified/programme-recognition-evidence-1.json';

const text = (limit: number) => z.string().trim().min(1).max(limit);
const https = z.string().url().refine(raw => {
    try {
        const url = new URL(raw);
        return url.protocol === 'https:' && !url.username && !url.password && !url.port;
    } catch { return false; }
});
const regulatorSchema = z.enum(['NMC', 'PCI', 'CoA']);
export type RecognitionRegulator = z.infer<typeof regulatorSchema>;

const REGULATOR_URLS: Record<RecognitionRegulator, readonly string[]> = {
    NMC: [
        'https://nmc.org.in/final-seat-matrix#page=22',
        'https://nmc.org.in/information-desk-college-and-course-search',
        'https://nmc.org.in/list-of-website-of-institute-of-national-importance',
        'https://nmc.org.in/recognition-circular-regards-to-institute-of-national-importance',
    ],
    PCI: [
        'https://www.pci.gov.in/en/approved-institute/approved-degree-institutions-us-12/',
        'https://www.pci.gov.in/en/approved-institute/approved-institutions-for-m-pharm-courses/',
        'https://www.pci.gov.in/media/documents/POLICY-14011_19_2025-POLICY_.pdf#page=1',
    ],
    CoA: [
        'https://ecoa.in/academic/public/Approved-Institution-UG-2026',
        'https://coa.gov.in/architectural_institutions.php',
    ],
};
export const programmeRecognitionRowSchema = z.object({
    sourceId: z.string().regex(/^IR-[DPA]-[A-Z]+-\d+$/),
    institutionName: text(220), city: text(100), state: text(100),
    officialWebsite: https, rankingSource: https,
    programmeName: text(200), programmeSourceUrl: https, programmeRetrievedOn: z.literal('2026-12-25'),
    regulator: regulatorSchema,
    evidenceKind: z.enum(['dated-intake-list', 'dated-extension', 'dated-approval-list', 'verification-only']),
    sourceUrl: https, relatedOfficialUrls: z.array(https).max(4),
    regulatorReferences: z.array(z.string().regex(/^[A-Z0-9/-]{2,24}$/)).max(4),
    sourceLocator: text(350), summary: text(700), limitation: text(900),
    academicYear: z.literal('2026-27').optional(),
    sourceAsOf: z.enum(['2026-09-18', '2026-12-26']).optional(),
}).strict().superRefine((row, ctx) => {
    const issue = (message: string) => ctx.addIssue({ code: 'custom', message });
    const prefix = { NMC: 'IR-D-', PCI: 'IR-P-', CoA: 'IR-A-' }[row.regulator];
    if (!row.sourceId.startsWith(prefix)) issue('Regulator and source category mismatch');
    if (![row.sourceUrl, ...row.relatedOfficialUrls].every(url => REGULATOR_URLS[row.regulator].includes(url))) issue('Unapproved regulator source URL');
    if (row.evidenceKind === 'verification-only') {
        if (row.academicYear || row.sourceAsOf) issue('Verification-only record must not claim dated approval or validity');
    } else {
        if (!row.academicYear || !row.regulatorReferences.length) issue('Dated record requires explicit cycle and regulator reference');
        if (row.regulator === 'NMC' && (row.evidenceKind !== 'dated-intake-list' || row.sourceAsOf !== '2026-09-18'
            || row.sourceUrl !== REGULATOR_URLS.NMC[0])) issue('NMC record must match dated matrix');
        if (row.regulator === 'PCI' && (row.evidenceKind !== 'dated-extension' || row.sourceAsOf
            || row.sourceUrl !== REGULATOR_URLS.PCI[0])) issue('PCI record must match explicit session extension, no inferred decision date');
        if (row.regulator === 'CoA' && (row.evidenceKind !== 'dated-approval-list' || row.sourceAsOf !== '2026-12-26'
            || row.sourceUrl !== REGULATOR_URLS.CoA[0])) issue('CoA record must match dated undergraduate list');
    }
});
const datasetSchema = z.object({
    schemaVersion: z.literal(1), retrievedOn: z.literal('2026-12-26'),
    scope: z.literal('programme-specific regulator records only; no institution-wide approval claim'),
    rows: z.array(programmeRecognitionRowSchema).length(11),
}).strict().superRefine((value, ctx) => {
    const keys = new Set<string>();
    for (const row of value.rows) {
        const key = row.sourceId + '|' + row.programmeName;
        if (keys.has(key)) ctx.addIssue({ code: 'custom', message: 'Duplicate programme evidence' });
        keys.add(key);
    }
});
export type ProgrammeRecognitionRow = z.infer<typeof programmeRecognitionRowSchema>;
export type RecognitionDataset = z.infer<typeof datasetSchema>;
export function validateRecognitionDataset(input: unknown): RecognitionDataset {
    return datasetSchema.parse(input);
}

const checked = datasetSchema.safeParse(manifest);
export const programmeRecognitionReviewedOn = checked.success ? checked.data.retrievedOn : undefined;

const evidenceLabels: Record<ProgrammeRecognitionRow['evidenceKind'], string> = {
    'dated-intake-list': '2026–27 intake-list entry',
    'dated-extension': '2026–27 extension recorded',
    'dated-approval-list': '2026–27 approval-list entry',
    'verification-only': 'Verify course and year directly',
};
export function recognitionEvidenceLabel(row: ProgrammeRecognitionRow): string {
    return evidenceLabels[row.evidenceKind];
}
export const REGULATOR_NAMES: Record<RecognitionRegulator, string> = {
    NMC: 'National Medical Commission',
    PCI: 'Pharmacy Council of India',
    CoA: 'Council of Architecture',
};

type CollegeIdentity = {
    _id: unknown; name: string; slug: string; cityName?: string | null; stateName?: string | null; ownership?: string | null;
    status?: string; isDeleted?: boolean; contact?: { website?: string | null } | null; dataSourceNote?: string | null;
};
type ProgrammeIdentity = {
    college: unknown; collegeName: string; collegeSlug: string; courseName: string; status?: string;
    provenance?: { sourceId?: string; programmeSourceUrl?: string; retrievedOn?: string } | null;
};
function exactWebsite(a: string | null | undefined, b: string) {
    if (!a) return false;
    try {
        const x = new URL(a), y = new URL(b);
        return [x, y].every(u => u.protocol === 'https:' && !u.username && !u.password && !u.port && !u.hash)
            && x.hostname.replace(/^www\./,'') === y.hostname.replace(/^www\./,'')
            && x.pathname.replace(/\/$/,'') === y.pathname.replace(/\/$/,'') && x.search === y.search;
    } catch { return false; }
}
function exactCollege(college: CollegeIdentity, row: ProgrammeRecognitionRow): boolean {
    if (!college._id || college.status !== 'published' || college.isDeleted !== false) return false;
    if (row.sourceId==='IR-D-C-45654'&&college.name!==row.institutionName) {
        return matchesReviewedInstitutionIdentity(college,{sourceId:row.sourceId,name:row.institutionName,city:row.city,state:row.state,website:row.officialWebsite,ownership:'Private'},rankedSourceMarker(row.sourceId,row.rankingSource));
    }
    if (college.name !== row.institutionName || college.cityName !== row.city || college.stateName !== row.state
        || !exactWebsite(college.contact?.website, row.officialWebsite) || typeof college.dataSourceNote !== 'string') return false;
    const note = college.dataSourceNote;
    return [': ', ', '].some(delimiter => {
        const marker = '(' + row.sourceId + ')' + delimiter + row.rankingSource;
        const found = note.indexOf(marker);
        return found >= 0 && /^(?:$|\s|[.;](?:\s|$))/.test(note.slice(found + marker.length));
    });
}

/** Match the exact imported, active programme relationship and exact published college.
 * No slug-only match, title regex, approval badges, or mutation of admin fields. */
export function getProgrammeRecognitionEvidence(college: CollegeIdentity, programmes: readonly ProgrammeIdentity[]): ProgrammeRecognitionRow[] {
    if (!checked.success) return [];
    return checked.data.rows.filter(row => exactCollege(college, row) && programmes.filter(programme =>
        programme.status === 'active' && programme.college != null && String(programme.college) === String(college._id)
        && programme.collegeName === college.name && programme.collegeSlug === college.slug
        && programme.courseName === row.programmeName && programme.provenance?.sourceId === row.sourceId
        && programme.provenance.programmeSourceUrl === row.programmeSourceUrl
        && programme.provenance.retrievedOn === row.programmeRetrievedOn
    ).length === 1);
}
