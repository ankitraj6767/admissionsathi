import 'server-only';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import manifest from '../../data/verified/ugc-deb-july-2026-programmes.json';

// Source-only programme listings. Do NOT treat as stored Course/CollegeCourse
// records, live admission/recognition decisions, or degree-taxonomy counts.
export const UGC_DEB_SOURCE = 'https://deb.ugc.ac.in/Home/HEI_Prog_List';
export const UGC_DEB_FAQ = 'https://deb.ugc.ac.in/FAQ';
export const UGC_DEB_PROHIBITED = 'https://deb.ugc.ac.in/ProhibitedRegulation';
export const UGC_DEB_INSTRUCTIONS = 'https://deb.ugc.ac.in/Instruction';
export const UGC_DEB_ROUTE = '/official-online-distance-programmes';
const expectedDigest = '6b85e528ff29df400d07cd42ca04d6d1a8ee6820a45a1a734cd550514d355be2';

const modeSchema = z.enum(['Open and Distance Learning (ODL)', 'Online(OL)', 'ODL (Recognised)']);
const levelSchema = z.enum(['UG', 'PG']).nullable();
const text = (n: number) => z.string().trim().min(1).max(n);
const recordSchema = z.object({
    institution: text(120),
    institutionType: z.enum(['Central University', 'Central Open University', 'State University',
        'State Open University', 'Private University', 'Private Open University', 'Deemed University']),
    state: text(100),
    programme: text(350),
    mode: modeSchema,
    level: levelSchema,
    sourceRows: z.array(z.number().int().positive()).min(1),
}).strict();
const manifestSchema = z.object({
    schemaVersion: z.literal(1),
    sourceUrl: z.literal(UGC_DEB_SOURCE),
    retrievedOn: z.literal('2026-12-27'),
    sourceHtmlSha256: z.string().regex(/^[a-f0-9]{64}$/),
    year: z.literal('2026-27'),
    session: z.literal('July'),
    sourceRowsAllYears: z.literal(14036),
    sourceRowsCycle: z.literal(2862),
    excluded: z.object({
        incompleteIdentity: z.literal(30), placeholderIdentity: z.literal(1),
        outsideReviewedScope: z.literal(0), duplicateFacts: z.literal(22),
    }).strict(),
    referenceCount: z.literal(2809),
    institutionNameStateCount: z.literal(210),
    sourceProgrammeLabelCount: z.literal(850),
    records: z.array(recordSchema).length(2809),
}).strict();
export type UgcDebProgrammeReference = z.infer<typeof recordSchema>;
const norm = (v: string) => v.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

/** The exact reviewed snapshot is immutable. Source updates require review and a new digest. */
export function validateUgcDebManifest(input: unknown) {
    const data = manifestSchema.parse(input);
    if (createHash('sha256').update(JSON.stringify(data)).digest('hex') !== expectedDigest) {
        throw new Error('UGC-DEB reviewed snapshot differs from its pinned digest');
    }
    const rowIds = new Set<number>();
    const keys = new Set<string>();
    const nameStates = new Set<string>();
    const labels = new Set<string>();
    for (const row of data.records) {
        if (/^(test|dummy|sample|demo)(\b|[_-])/i.test(row.institution)
            || /^(test|dummy|sample|demo)(\b|[_-])/i.test(row.programme)) {
            throw new Error('Placeholder identity is not publishable');
        }
        const key = JSON.stringify([row.institution, row.institutionType, row.state, row.programme, row.mode, row.level ?? ''].map(norm));
        if (keys.has(key)) throw new Error('Duplicate programme listing');
        keys.add(key);
        for (const number of row.sourceRows) {
            if (rowIds.has(number)) throw new Error('Duplicate source row');
            rowIds.add(number);
        }
        nameStates.add(JSON.stringify([row.institution, row.state].map(norm)));
        labels.add(norm(row.programme));
    }
    const exclusion = data.excluded;
    if (rowIds.size !== data.referenceCount + exclusion.duplicateFacts ||
        rowIds.size + exclusion.incompleteIdentity + exclusion.placeholderIdentity + exclusion.outsideReviewedScope !== data.sourceRowsCycle ||
        nameStates.size !== data.institutionNameStateCount || labels.size !== data.sourceProgrammeLabelCount) {
        throw new Error('UGC-DEB manifest count mismatch');
    }
    return data;
}

const reviewed = validateUgcDebManifest(manifest);
export const ugcDebSummary = {
    retrievedOn: reviewed.retrievedOn, year: reviewed.year, session: reviewed.session,
    references: reviewed.referenceCount, institutionNameStates: reviewed.institutionNameStateCount,
    sourceProgrammeLabels: reviewed.sourceProgrammeLabelCount,
} as const;
export const ugcDebRegions = Array.from(new Set(reviewed.records.map(row => row.state))).sort((a, b) => a.localeCompare(b, 'en-IN'));
export const UGC_DEB_PAGE_SIZE = 24;
type Param = string | string[] | undefined;
type SearchParams = Record<string, Param>;
type ModeFilter = '' | 'online' | 'odl';
type LevelFilter = '' | 'ug' | 'pg' | 'not-reported';

export interface UgcDebFilters {
    q: string;
    state: string;
    mode: ModeFilter;
    level: LevelFilter;
    page: number;
}
function single(v: Param): string { return typeof v === 'string' ? v : ''; }
export const ugcDebModeLabel = (mode: UgcDebProgrammeReference['mode']) => mode === 'Online(OL)' ? 'Online (OL)' : 'Open and distance learning (ODL)';
export const ugcDebLevelLabel = (level: UgcDebProgrammeReference['level']) =>
    level === 'UG' ? 'Undergraduate' : level === 'PG' ? 'Postgraduate' : 'Not stated in source';

export function parseUgcDebFilters(params: SearchParams): UgcDebFilters {
    const q = single(params.q).trim().slice(0, 160);
    const requestedState = single(params.state);
    const mode = single(params.mode);
    const level = single(params.level);
    const rawPage = single(params.page);
    const page = /^\d{1,5}$/.test(rawPage) ? Math.max(1, Number(rawPage)) : 1;
    return {
        q,
        state: ugcDebRegions.includes(requestedState) ? requestedState : '',
        mode: mode === 'online' || mode === 'odl' ? mode : '',
        level: level === 'ug' || level === 'pg' || level === 'not-reported' ? level : '',
        page,
    };
}

/** Only the requested 24 rows cross the server/render boundary. No client manifest. */
export function searchUgcDebProgrammes(filters: UgcDebFilters) {
    const words = norm(filters.q).split(' ').filter(Boolean);
    const results = reviewed.records.filter(row => {
        if (filters.state && row.state !== filters.state) return false;
        if (filters.mode && (row.mode === 'Online(OL)' ? 'online' : 'odl') !== filters.mode) return false;
        if (filters.level && (row.level ? row.level.toLowerCase() : 'not-reported') !== filters.level) return false;
        const haystack = norm([row.institution, row.institutionType, row.state, row.programme, row.mode, ugcDebLevelLabel(row.level)].join(' '));
        return words.every(word => haystack.includes(word));
    });
    const pageCount = Math.max(1, Math.ceil(results.length / UGC_DEB_PAGE_SIZE));
    const page = Math.min(filters.page, pageCount);
    const start = results.length ? (page - 1) * UGC_DEB_PAGE_SIZE : 0;
    return {
        rows: results.slice(start, start + UGC_DEB_PAGE_SIZE),
        total: results.length, page, pageCount,
        first: results.length ? start + 1 : 0,
        last: Math.min(start + UGC_DEB_PAGE_SIZE, results.length),
    };
}

export function ugcDebPageHref(filters: UgcDebFilters, page: number): string {
    const params = new URLSearchParams();
    if (filters.q) params.set('q', filters.q);
    if (filters.state) params.set('state', filters.state);
    if (filters.mode) params.set('mode', filters.mode);
    if (filters.level) params.set('level', filters.level);
    if (page > 1) params.set('page', String(page));
    return params.size ? UGC_DEB_ROUTE + '?' + params.toString() : UGC_DEB_ROUTE;
}
