import { z } from 'zod';
import { matchReviewedUnderservedProgrammeInstitution } from './underserved-ug-programme-references';
import { matchReviewedNongovernmentProgrammeInstitution } from './nongovernment-programme-references';
import { matchReviewedRankNeutralProgrammeInstitution, type RankNeutralProgrammeReferenceInstitution } from './rank-neutral-programme-references';
import programme1 from '../../data/verified/programmes-1.json';
import programme2 from '../../data/verified/programmes-2.json';
import programme3 from '../../data/verified/programmes-3.json';
import mapping2 from '../../data/verified/programmes-2-mapping.json';
import mapping3 from '../../data/verified/programmes-3-mapping.json';
import cohort1 from '../../data/verified/nirf-2025-cohort.json';
import cohort2 from '../../data/verified/nirf-2025-cohort-2.json';
import cohort3 from '../../data/verified/nirf-2025-cohort-3.json';
import cohort4 from '../../data/verified/nirf-2025-cohort-4.json';

const officialDomainAllowlist: Record<string, string | string[]> = {
    'IR-E-U-0456': 'iitm.ac.in', 'IR-E-I-1074': 'iitd.ac.in', 'IR-E-U-0306': 'iitb.ac.in', 'IR-E-I-1075': 'iitk.ac.in',
    'IR-M-S-8890': 'iima.ac.in', 'IR-M-S-8903': 'iimb.ac.in', 'IR-M-S-8909': 'iimk.ac.in', 'IR-M-S-8959': 'iiml.ac.in',
    'IR-D-N-15': ['aiims.edu','aiimsexams.ac.in'], 'IR-D-C-45654': ['cmch-vellore.edu','cmcvellore.ac.in'],
    'IR-L-U-0238': 'nls.ac.in', 'IR-L-U-0111': ['nludelhi.ac.in','nationallawuniversitydelhi.in'],
    ...mapping2.officialDomainAllowlist, ...mapping3.officialDomainAllowlist,
};
const officialGovernmentDomains = ['josaa.nic.in','jeeadv.ac.in','mcc.nic.in','consortiumofnlus.ac.in'];
const websiteReviews = [mapping2.websiteMigrationReview, mapping3.websiteMigrationReview];
const catalogue = [...cohort1.institutions, ...cohort2.institutions, ...cohort3.institutions, ...cohort4.institutions];

const text = (max: number) => z.string().trim().min(1).max(max);
const httpsUrl = z.string().url().refine(raw => {
    try { const u = new URL(raw); return u.protocol === 'https:' && !u.username && !u.password && !u.port; }
    catch { return false; }
});
const programmeSchema = z.object({
    programmeName: text(180), level: z.enum(['Undergraduate','Postgraduate','Integrated']),
    durationMonths: z.number().int().min(1).max(120), durationLabel: text(60),
    programmeSourceUrl: httpsUrl, admissionsUrl: httpsUrl, retrievedOn: z.literal('2026-12-25'),
    studyMode: z.enum(['Full-time residential','Full-time','Full-time, on campus']).optional(),
    degree: text(180).optional(), admissionRoute: text(1000).optional(),
    additionalEvidenceUrls: z.array(httpsUrl).optional(), evidenceNote: text(1000).optional(),
}).strict();
const schema = z.object({
    schemaVersion: z.literal(1), retrievedOn: z.literal('2026-12-25'), purpose: text(300), notes: z.array(text(1000)),
    institutions: z.array(z.object({
        sourceId: text(40), name: text(220), city: text(120), state: text(100), officialWebsite: httpsUrl,
        programmes: z.array(programmeSchema).min(1).max(50),
    }).strict()).min(1).max(100),
}).strict();
export type ProgrammeReference = {
    programmeName: string;
    level: 'Undergraduate' | 'Postgraduate' | 'Integrated';
    durationLabel: string;
    programmeSourceUrl: string;
    admissionsUrl: string;
    retrievedOn: '2026-12-25' | '2026-12-26';
    sourceScope?: string;
    evidenceNote?: string;
    additionalSourceUrl?: string;
};
export type ProgrammeReferenceInstitution = {
    sourceId: string;
    institutionName: string;
    city: string;
    state: string;
    officialWebsite: string;
    rankingSource: string;
    programmes: ProgrammeReference[];
};
function approvedHost(raw: string, domains: readonly string[]): boolean {
    try {
        const u = new URL(raw);
        return u.protocol === 'https:' && !u.username && !u.password && !u.port
            && domains.some(d => u.hostname === d || u.hostname.endsWith('.' + d));
    } catch { return false; }
}

/** Reuses the exact source-reviewed manifests. Do not import arbitrary programs
 * into the public snapshot or turn this reference into DB course records. */
export function validateProgrammeReferences(manifests: readonly unknown[]): ProgrammeReferenceInstitution[] {
    const seen = new Set<string>();
    const result: ProgrammeReferenceInstitution[] = [];
    for (const input of manifests) {
        const parsed = schema.parse(input);
        for (const row of parsed.institutions) {
            const catalogRows = catalogue.filter(c => c.sourceId === row.sourceId);
            const identity = catalogRows[0];
            const reviewedDomains = officialDomainAllowlist[row.sourceId];
            const domains = [reviewedDomains].flat();
            if (!identity || catalogRows.length !== 1 || seen.has(row.sourceId) || !reviewedDomains ||
                identity.name !== row.name || identity.city !== row.city || identity.state !== row.state ||
                identity.website !== row.officialWebsite || identity.rankingYear !== 2025 || !approvedHost(row.officialWebsite, domains)) {
                throw new Error('Invalid or duplicate reviewed institution identity: ' + row.sourceId);
            }
            seen.add(row.sourceId);
            const programmeNames = new Set<string>(), references: ProgrammeReference[] = [];
            for (const p of row.programmes) {
                if (programmeNames.has(p.programmeName) || !approvedHost(p.programmeSourceUrl, domains)
                    || !approvedHost(p.admissionsUrl, [...domains, ...officialGovernmentDomains])) {
                    throw new Error('Unapproved programme reference: ' + row.sourceId + ' ' + p.programmeName);
                }
                programmeNames.add(p.programmeName);
                // Never infer fees, seats, application windows, mode or eligibility.
                references.push({ programmeName: p.programmeName, level: p.level, durationLabel: p.durationLabel,
                    programmeSourceUrl: p.programmeSourceUrl, admissionsUrl: p.admissionsUrl, retrievedOn: p.retrievedOn });
            }
            result.push({ sourceId: row.sourceId, institutionName: row.name, city: row.city, state: row.state,
                officialWebsite: row.officialWebsite, rankingSource: identity.rankingSource, programmes: references });
        }
    }
    return result;
}
let reviewed: ProgrammeReferenceInstitution[] = [];
try {
    reviewed = validateProgrammeReferences([programme1, programme2, programme3]);
} catch {
    // Fail closed on malformed/differently sourced evidence.
}
type CollegeIdentity = {
    _id: unknown; name: string; cityName?: string | null; stateName?: string | null; ownership?: string | null;
    status?: string; isDeleted?: boolean; contact?: { website?: string | null } | null; dataSourceNote?: string | null;
    courses?: readonly unknown[] | null;
};
function sameWebsite(a: string | null | undefined,b: string): boolean {
    if (!a) return false;
    try {
        const x = new URL(a), y = new URL(b);
        return [x,y].every(u => u.protocol === 'https:' && !u.username && !u.password && !u.port && !u.hash)
            && x.hostname.replace(/^www\./,'') === y.hostname.replace(/^www\./,'')
            && x.pathname.replace(/\/$/,'') === y.pathname.replace(/\/$/,'')
            && x.search === y.search;
    } catch { return false; }
}
function matchesWebsite(actual: string | null | undefined, candidate: ProgrammeReferenceInstitution): boolean {
    if (sameWebsite(actual, candidate.officialWebsite)) return true;
    return websiteReviews.some(review =>
        review.sourceId === candidate.sourceId && review.existingImportedWebsite === candidate.officialWebsite
        && sameWebsite(actual, review.currentOfficialWebsite));
}
function matchesCollege(c: CollegeIdentity, i: ProgrammeReferenceInstitution): boolean {
    if (!c._id || c.status !== 'published' || c.isDeleted !== false || c.name !== i.institutionName
        || c.cityName !== i.city || c.stateName !== i.state || !matchesWebsite(c.contact?.website,i)
        || typeof c.dataSourceNote !== 'string') return false;
    const note = c.dataSourceNote;
    return [': ', ', '].some(delimiter => {
        const marker = '(' + i.sourceId + ')' + delimiter + i.rankingSource;
        const start = note.indexOf(marker);
        return start >= 0 && /^(?:$|\s|[.;](?:\s|$))/.test(note.slice(start + marker.length));
    });
}
export function matchReviewedProgrammeInstitution(college: CollegeIdentity): ProgrammeReferenceInstitution | null {
    const candidates = reviewed.filter(row => matchesCollege(college, row));
    return candidates.length === 1 ? candidates[0]! : null;
}

export function programmeReferenceCandidate(college: CollegeIdentity, activeProgrammes: readonly unknown[]): ProgrammeReferenceInstitution | RankNeutralProgrammeReferenceInstitution | null {
    // Denormalised college.courses may hold editor-defined links even if joining
    // records have not been loaded; never pretend those records don't exist.
    if (activeProgrammes.length || college.courses?.length) return null;
    return matchReviewedProgrammeInstitution(college) ?? matchReviewedUnderservedProgrammeInstitution(college) ?? matchReviewedRankNeutralProgrammeInstitution(college) ?? matchReviewedNongovernmentProgrammeInstitution(college);
}

/** No stored relation of ANY status may exist. Read uncertainty is not absence.
 * Avoid a secondary DB read for nonmatched colleges or populated collections. */
export async function resolveProgrammeReferences(
    college: CollegeIdentity, activeProgrammes: readonly unknown[],
    hasStoredRelations: (collegeId: string) => Promise<boolean | null>,
): Promise<ProgrammeReference[]> {
    const candidate = programmeReferenceCandidate(college, activeProgrammes);
    if (!candidate) return [];
    try {
        const exists = await hasStoredRelations(String(college._id));
        return exists === false ? candidate.programmes : [];
    } catch {
        return [];
    }
}
