import { z } from 'zod';
import snapshot from '../../data/verified/underserved-ug-programme-references-1.json';
import p1 from '../../data/verified/programmes-1.json';
import p2 from '../../data/verified/programmes-2.json';
import p3 from '../../data/verified/programmes-3.json';
import c1 from '../../data/verified/nirf-2025-cohort.json';
import c2 from '../../data/verified/nirf-2025-cohort-2.json';
import c3 from '../../data/verified/nirf-2025-cohort-3.json';
import c4 from '../../data/verified/nirf-2025-cohort-4.json';
import c5 from '../../data/verified/nirf-2025-cohort-5.json';
import type { ProgrammeReferenceInstitution, matchReviewedProgrammeInstitution } from './programme-reference-fallback';

const catalogue = [...c1.institutions,...c2.institutions,...c3.institutions,...c4.institutions,...c5.institutions];
const excluded = new Set([...p1.institutions,...p2.institutions,...p3.institutions].map(i => i.sourceId));
const domains: Record<string,string> = {
    'IR-C-C-8308': 'pucollege.edu.in', 'IR-C-C-43705': 'gcwtvm.ac.in',
    'IR-D-U-0368': 'jipmer.edu.in', 'IR-O-U-0234': 'manipal.edu',
    'IR-E-U-0555': 'geu.ac.in', 'IR-E-U-0564': 'upes.ac.in', 'IR-O-U-0190': 'shooliniuniversity.com',
};
const text = (max: number) => z.string().trim().min(1).max(max);
const url = z.string().url().refine(raw => {
    try { const u = new URL(raw); return u.protocol === 'https:' && !u.username && !u.password && !u.port && !u.search; }
    catch { return false; }
});
const programme = z.object({
    programmeName: text(180), level: z.literal('Undergraduate'), durationLabel: text(150),
    programmeSourceUrl: url, admissionsUrl: url, retrievedOn: z.literal('2026-12-26'),
    sourceScope: text(250), evidenceNote: text(600), additionalSourceUrl: url.optional(),
}).strict();
const schema = z.object({
    schemaVersion: z.literal(1), retrievedOn: z.literal('2026-12-26'), purpose: text(300),
    notes: z.array(text(500)), institutions: z.array(z.object({
        sourceId: text(40), name: text(220), city: text(120), state: text(100), officialWebsite: url,
        programmes: z.array(programme).min(1).max(4),
    }).strict()).length(7),
}).strict();
function approvedHost(raw: string, domain: string): boolean {
    const u = new URL(raw);
    return u.hostname === domain || u.hostname.endsWith('.' + domain);
}

/** Exact reviewed source-only snapshot; no arbitrary programme imports or DB IDs. */
export function validateUnderservedProgrammeReferences(input: unknown): ProgrammeReferenceInstitution[] {
    const parsed = schema.parse(input);
    const original = schema.parse(snapshot);
    if (JSON.stringify(parsed) !== JSON.stringify(original)) throw new Error('Reviewed undergraduate snapshot differs');
    const seen = new Set<string>();
    const result: ProgrammeReferenceInstitution[] = [];
    for (const row of parsed.institutions) {
        const candidates = catalogue.filter(c => c.sourceId === row.sourceId);
        const identity = candidates[0];
        const domain = domains[row.sourceId];
        if (!identity || candidates.length !== 1 || !domain || seen.has(row.sourceId) || excluded.has(row.sourceId)
            || identity.name !== row.name || identity.city !== row.city || identity.state !== row.state
            || identity.website !== row.officialWebsite || identity.rankingYear !== 2025 || !approvedHost(row.officialWebsite,domain))
            throw new Error('Invalid exact catalogue identity: ' + row.sourceId);
        seen.add(row.sourceId);
        const names = new Set<string>();
        for (const p of row.programmes) {
            if (names.has(p.programmeName) || !approvedHost(p.programmeSourceUrl,domain) || !approvedHost(p.admissionsUrl,domain)
                || (p.additionalSourceUrl && !approvedHost(p.additionalSourceUrl,domain)))
                throw new Error('Unapproved undergraduate source: ' + row.sourceId);
            names.add(p.programmeName);
        }
        result.push({ sourceId: row.sourceId, institutionName: row.name, city: row.city, state: row.state,
            officialWebsite: row.officialWebsite, rankingSource: identity.rankingSource, programmes: row.programmes });
    }
    if (result.flatMap(i => i.programmes).length !== 15) throw new Error('Incomplete reviewed programme snapshot');
    return result;
}

let reviewed: ProgrammeReferenceInstitution[] = [];
try { reviewed = validateUnderservedProgrammeReferences(snapshot); } catch { /* fail closed */ }
type CollegeIdentity = Parameters<typeof matchReviewedProgrammeInstitution>[0];
function sameWebsite(actual: string | null | undefined, expected: string): boolean {
    if (!actual) return false;
    try {
        const a = new URL(actual), b = new URL(expected);
        return [a,b].every(u => u.protocol === 'https:' && !u.username && !u.password && !u.port && !u.hash)
            && a.hostname.replace(/^www\./,'') === b.hostname.replace(/^www\./,'')
            && a.pathname.replace(/\/$/,'') === b.pathname.replace(/\/$/,'') && a.search === b.search;
    } catch { return false; }
}
export function matchReviewedUnderservedProgrammeInstitution(c: CollegeIdentity): ProgrammeReferenceInstitution | null {
    if (!c._id || c.status !== 'published' || c.isDeleted !== false || typeof c.dataSourceNote !== 'string') return null;
    const note = c.dataSourceNote;
    const matches = reviewed.filter(i => c.name === i.institutionName && c.cityName === i.city && c.stateName === i.state
        && sameWebsite(c.contact?.website,i.officialWebsite)
        && [': ', ', '].some(delimiter => {
            const marker = '(' + i.sourceId + ')' + delimiter + i.rankingSource;
            const start = note.indexOf(marker);
            return start >= 0 && /^(?:$|\s|[.;](?:\s|$))/.test(note.slice(start + marker.length));
        }));
    return matches.length === 1 ? matches[0]! : null;
}
