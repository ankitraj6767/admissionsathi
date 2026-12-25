import { z } from 'zod';
import manifest from '../../data/verified/programme-curriculum-sources-1.json';
import { matchReviewedProgrammeInstitution, type ProgrammeReference } from './programme-reference-fallback';

const domains: Record<string, string[]> = {
    'IR-E-U-0456': ['iitm.ac.in'], 'IR-E-I-1074': ['iitd.ac.in'], 'IR-E-U-0306': ['iitb.ac.in'],
    'IR-M-S-8909': ['iimk.ac.in'], 'IR-L-U-0238': ['nls.ac.in'], 'IR-L-U-0111': ['nludelhi.ac.in'],
    'IR-E-U-0013': ['iith.ac.in'], 'IR-N-C-28507': ['maids.delhi.gov.in'], 'IR-P-U-0078': ['puchd.ac.in'],
    'IR-A-U-0627': ['spav.ac.in'], 'IR-G-U-0257': ['kau.in'], 'IR-G-S-8898': ['niftem.ac.in'],
};
const text = (max: number) => z.string().trim().min(1).max(max);
const rowSchema = z.object({
    sourceId: z.string().regex(/^IR-[A-Z]-[A-Z]+-\d+$/),
    programmeName: text(180), programmeSourceUrl: z.string().url(), programmeRetrievedOn: z.literal('2026-12-25'),
    sourceUrl: z.string().url(), sourceKind: z.enum(['Curriculum table','Course listing','Proposed curriculum (PDF)',
        'Programme structure','Curriculum notification (PDF)','Curriculum overview','Programme examination outline','Syllabus index','Syllabus (PDF)']),
    cycleLabel: text(100).optional(), reviewNote: text(420),
}).strict();
const datasetSchema = z.object({
    schemaVersion: z.literal(1), retrievedOn: z.literal('2026-12-26'),
    scope: z.literal('issuer curriculum references only; no syllabus reproduction or validity claim'),
    rows: z.array(rowSchema).length(20),
}).strict().superRefine((data, ctx) => {
    const keys = new Set<string>();
    for (const row of data.rows) {
        const key = row.sourceId + '|' + row.programmeName;
        const approved = Object.hasOwn(domains, row.sourceId) ? domains[row.sourceId] : [];
        const known = manifest.rows.find(r => r.sourceId === row.sourceId && r.programmeName === row.programmeName);
        const canonical = rowSchema.safeParse(known);
        const issue = (message: string) => ctx.addIssue({code:'custom',message});
        if (keys.has(key)) issue('Duplicate reviewed programme reference');
        keys.add(key);
        if (!canonical.success || JSON.stringify(canonical.data) !== JSON.stringify(row)) issue('Unreviewed source or cycle data');
        try {
            const url = new URL(row.sourceUrl);
            if (url.protocol !== 'https:' || url.username || url.password || url.port
                || !approved.some(domain => url.hostname === domain || url.hostname.endsWith('.' + domain))) issue('Unapproved curriculum source');
        } catch { issue('Invalid curriculum source'); }
    }
});

export type ProgrammeCurriculumSource = z.infer<typeof rowSchema>;
export function validateProgrammeCurriculumSources(input: unknown) { return datasetSchema.parse(input); }
const checked = datasetSchema.safeParse(manifest);
export const curriculumReviewedOn = checked.success ? checked.data.retrievedOn : undefined;

type College = Parameters<typeof matchReviewedProgrammeInstitution>[0] & { slug: string };
type Relation = { college: unknown; collegeName: string; collegeSlug: string; courseName: string; status?: string;
    provenance?: { sourceId?: string; programmeSourceUrl?: string; retrievedOn?: string } | null };

function exactReference(row: ProgrammeCurriculumSource, reference: ProgrammeReference): boolean {
    return reference.programmeName === row.programmeName && reference.programmeSourceUrl === row.programmeSourceUrl
        && reference.retrievedOn === row.programmeRetrievedOn;
}

/** Source-only references must already have passed the zero-stored-relations
 * availability gate. Never infer absence here or turn references into records. */
export function getProgrammeCurriculumSources(college: College, relations: readonly Relation[],
    confirmedSourceOnlyReferences: readonly ProgrammeReference[] = []): ProgrammeCurriculumSource[] {
    if (!checked.success) return [];
    const institution = matchReviewedProgrammeInstitution(college);
    if (!institution) return [];
    return checked.data.rows.filter(row =>
        row.sourceId === institution.sourceId
        && institution.programmes.filter(p => exactReference(row, p)).length === 1
        && (relations.length > 0
            ? relations.filter(r => r.status === 'active' && r.college != null && String(r.college) === String(college._id)
                && r.collegeName === college.name && r.collegeSlug === college.slug && r.courseName === row.programmeName
                && r.provenance?.sourceId === row.sourceId && r.provenance.programmeSourceUrl === row.programmeSourceUrl
                && r.provenance.retrievedOn === row.programmeRetrievedOn).length === 1
            : !college.courses?.length && confirmedSourceOnlyReferences.filter(p => exactReference(row, p)).length === 1));
}
