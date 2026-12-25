import { z } from 'zod';
import supplementalMapping from '../../data/verified/josaa-2026-round5-cohort-2-mapping.json';

export const JOSAA_EXPLORER_PATH = '/josaa-cutoffs';
export const JOSAA_RESULT_URL = 'https://josaa.admissions.nic.in/Applicant/seatallotmentresult/currentorcr.aspx';
export const JOSAA_ARCHIVE_URL = 'https://josaa.nic.in/or-cr/';
export const JOSAA_SEAT_TYPES = [
    'OPEN', 'EWS', 'OBC-NCL', 'SC', 'ST',
    'OPEN (PwD)', 'EWS (PwD)', 'OBC-NCL (PwD)', 'SC (PwD)', 'ST (PwD)',
] as const;
export const JOSAA_GENDER_POOLS = ['Gender-Neutral', 'Female-only (including Supernumerary)'] as const;
const rankLists = ['Common Rank List', 'Category rank', 'PwD category rank', 'Preparatory Rank List'] as const;
const rankRaw = z.string().regex(/^[1-9]\d*P?$/);
const sourceIds = ['IR-E-U-0306', 'IR-E-I-1074', 'IR-E-I-1075', 'IR-E-U-0456'] as const;
const supplementalIds = ['IR-E-U-0184','IR-E-U-0273','IR-E-U-0573','IR-E-U-0013','IR-E-U-0395','IR-E-U-0064','IR-E-U-0560','IR-E-U-0205','IR-E-U-0701','IR-E-U-0053'] as const;
const allSourceIds = [...sourceIds, ...supplementalIds] as const;
const institutionNames = {
    'IR-E-U-0306': 'Indian Institute of Technology Bombay',
    'IR-E-I-1074': 'Indian Institute of Technology Delhi',
    'IR-E-I-1075': 'Indian Institute of Technology Kanpur',
    'IR-E-U-0456': 'Indian Institute of Technology Madras',
} as const;
const domainById = {
    'IR-E-U-0306': 'iitb.ac.in', 'IR-E-I-1074': 'iitd.ac.in',
    'IR-E-I-1075': 'iitk.ac.in', 'IR-E-U-0456': 'iitm.ac.in',
} as const;
const programLabels = [
    'Computer Science and Engineering (4 Years, Bachelor of Technology)',
    'Electrical Engineering (4 Years, Bachelor of Technology)',
    'Mechanical Engineering (4 Years, Bachelor of Technology)',
    'Aerospace Engineering (4 Years, Bachelor of Technology)',
] as const;

const rowSchema = z.object({
    sourceId: z.enum(allSourceIds), institutionName: z.string(), city: z.string(), state: z.string(),
    reportedInstituteName: z.string().optional(),
    programmeName: z.string(), programmeSourceUrl: z.string().url(),
    reportedAcademicProgramName: z.enum(programLabels), year: z.literal(2026), round: z.literal(5),
    quota: z.literal('AI'), seatType: z.enum(JOSAA_SEAT_TYPES),
    category: z.enum(['OPEN', 'EWS', 'OBC-NCL', 'SC', 'ST']), isPwDSeat: z.boolean(),
    genderPool: z.enum(JOSAA_GENDER_POOLS),
    openingRankRaw: rankRaw, closingRankRaw: rankRaw,
    openingRankList: z.enum(rankLists), closingRankList: z.enum(rankLists),
    openingRank: z.number().int().positive().optional(), closingRank: z.number().int().positive().optional(),
    sourceUrl: z.literal(JOSAA_RESULT_URL), retrievedOn: z.enum(['2026-12-25','2026-12-26']),
}).strict();

export type JosaaCutoffRow = z.infer<typeof rowSchema>;
export type JosaaSeatType = (typeof JOSAA_SEAT_TYPES)[number];
export type JosaaGenderPool = (typeof JOSAA_GENDER_POOLS)[number];
export type JosaaRankList = (typeof rankLists)[number];

function rankListFor(row: JosaaCutoffRow): JosaaRankList {
    return row.isPwDSeat ? 'PwD category rank' : row.seatType === 'OPEN' ? 'Common Rank List' : 'Category rank';
}
function rankBoundaryMatches(raw: string, numeric: number | undefined, list: JosaaRankList, ordinary: JosaaRankList): boolean {
    if (raw.endsWith('P')) return numeric === undefined && list === 'Preparatory Rank List';
    return numeric === Number(raw) && list === ordinary;
}
function rowIdentity(row: JosaaCutoffRow): string {
    return [row.sourceId, row.reportedAcademicProgramName, row.year, row.round, row.quota, row.seatType, row.genderPool].join('|');
}
export function validateJosaaCohort(input: unknown): JosaaCutoffRow[] {
    const parsed = z.object({
        schemaVersion: z.literal(1), purpose: z.string(),
        source: z.object({
            issuer: z.literal('Joint Seat Allocation Authority (JoSAA), hosted by NIC'),
            archiveUrl: z.literal(JOSAA_ARCHIVE_URL), url: z.literal(JOSAA_RESULT_URL),
            academicCycle: z.literal('2026-27'), retrievedOn: z.literal('2026-12-25'),
            filters: z.object({
                round: z.literal(5), instituteType: z.literal('Indian Institute of Technology'),
                instituteName: z.literal('ALL'), academicProgram: z.literal('ALL'), seatTypeCategory: z.literal('ALL'),
            }).strict(),
            sourceTableDataRowCount: z.literal(3380), extractedDataRowCount: z.literal(160),
            sourceColumnLabels: z.array(z.string()).length(7),
        }).strict(),
        notes: z.array(z.string()), rows: z.array(rowSchema.extend({sourceId:z.enum(sourceIds), reportedInstituteName:z.never().optional(), retrievedOn:z.literal('2026-12-25')})).length(160),
    }).strict().parse(input);
    const ids = new Set<string>();
    const programmes = new Set<string>();
    let preparatory = 0;
    for (const row of parsed.rows) {
        const host = new URL(row.programmeSourceUrl), domain = domainById[row.sourceId];
        if (row.institutionName !== institutionNames[row.sourceId] || host.protocol !== 'https:' ||
            host.username || host.password || host.port || (host.hostname !== domain && !host.hostname.endsWith('.' + domain))) {
            throw new Error('Institution source identity mismatch');
        }
        if (row.seatType !== row.category + (row.isPwDSeat ? ' (PwD)' : '')) throw new Error('Seat type/category mismatch');
        const ordinary = rankListFor(row);
        if (!rankBoundaryMatches(row.openingRankRaw, row.openingRank, row.openingRankList, ordinary) ||
            !rankBoundaryMatches(row.closingRankRaw, row.closingRank, row.closingRankList, ordinary)) {
            throw new Error('Raw rank, numeric rank or rank list disagree');
        }
        if (row.openingRankList === 'Preparatory Rank List' || row.closingRankList === 'Preparatory Rank List') preparatory++;
        else if (row.openingRank! > row.closingRank!) throw new Error('Opening rank exceeds closing rank');
        const key = rowIdentity(row);
        if (ids.has(key)) throw new Error('Duplicate JoSAA seat-pool row');
        ids.add(key);
        programmes.add([row.sourceId, row.reportedAcademicProgramName].join('|'));
    }
    if (programmes.size !== 11 || preparatory !== 5) throw new Error('Verified focused cohort is incomplete');
    return parsed.rows;
}

/** Independent supplemental extraction, verified against exact official CSE programme and institution source. */
export function validateJosaaSupplement(input: unknown): JosaaCutoffRow[] {
    const parsed = z.object({
        schemaVersion: z.literal(1), purpose: z.string(),
        source: z.object({
            issuer:z.literal('Joint Seat Allocation Authority (JoSAA), hosted by NIC'),
            archiveUrl:z.literal(JOSAA_ARCHIVE_URL), url:z.literal(JOSAA_RESULT_URL),
            academicCycle:z.literal('2026-27'), retrievedOn:z.literal('2026-12-26'),
            filters:z.object({
                round:z.literal(5), instituteType:z.literal('Indian Institute of Technology'),
                instituteName:z.literal('ALL'), academicProgram:z.literal(programLabels[0]), seatTypeCategory:z.literal('ALL'),
            }).strict(),
            sourceTableDataRowCount:z.literal(311), extractedDataRowCount:z.literal(141),
            sourceColumnLabels:z.tuple([z.literal('Institute'),z.literal('Academic Program Name'),z.literal('Quota'),z.literal('Seat Type'),z.literal('Gender'),z.literal('Opening Rank'),z.literal('Closing Rank')]),
        }).strict(),
        notes:z.array(z.string()),
        rows:z.array(rowSchema.extend({
            sourceId:z.enum(supplementalIds), reportedInstituteName:z.string().min(1),
            retrievedOn:z.literal('2026-12-26'), reportedAcademicProgramName:z.literal(programLabels[0]),
        })).length(141),
    }).strict().parse(input);
    const ids = new Set<string>(), programmes = new Set<string>();
    let preparatory = 0;
    for (const row of parsed.rows) {
        const mapping = supplementalMapping.institutions.filter(m=>m.sourceId===row.sourceId);
        if (mapping.length!==1 || ['institutionName','city','state','reportedInstituteName','programmeName','programmeSourceUrl','reportedAcademicProgramName'].some(key =>
            row[key as keyof typeof row]!==mapping[0][key as keyof typeof mapping[0]])) throw new Error('Exact supplemental institution/programme identity mismatch');
        if (row.seatType !== row.category + (row.isPwDSeat ? ' (PwD)' : '')) throw new Error('Seat type/category mismatch');
        const ordinary = rankListFor(row);
        if (!rankBoundaryMatches(row.openingRankRaw, row.openingRank, row.openingRankList, ordinary) ||
            !rankBoundaryMatches(row.closingRankRaw, row.closingRank, row.closingRankList, ordinary)) throw new Error('Raw rank, numeric rank or rank list disagree');
        if (row.openingRankList==='Preparatory Rank List' || row.closingRankList==='Preparatory Rank List') preparatory++;
        else if (row.openingRank!>row.closingRank!) throw new Error('Opening rank exceeds closing rank');
        const key=rowIdentity(row);
        if(ids.has(key))throw new Error('Duplicate JoSAA seat-pool row');
        ids.add(key);programmes.add(row.sourceId+'|'+row.reportedAcademicProgramName);
    }
    if(programmes.size!==10||preparatory!==8)throw new Error('Verified supplemental cohort is incomplete');
    return parsed.rows;
}

/** Preserve both independently reviewed source scopes. No existing rank row is replaced. */
export function combineJosaaCohorts(primary: unknown, supplemental: unknown): JosaaCutoffRow[] {
    const rows=[...validateJosaaCohort(primary), ...validateJosaaSupplement(supplemental)];
    if(new Set(rows.map(rowIdentity)).size!==rows.length)throw new Error('Duplicate cross-cohort seat-pool row');
    return rows;
}

export interface JosaaFilters {
    institute: string;
    programme: string;
    quota: 'AI';
    seatType: JosaaSeatType;
    genderPool: JosaaGenderPool;
}
export const DEFAULT_JOSAA_FILTERS: JosaaFilters = {
    institute: 'all', programme: 'all', quota: 'AI', seatType: 'OPEN', genderPool: 'Gender-Neutral',
};

/** Category, pool and quota are deliberately mandatory and exact. No fallback or numerical ranking. */
export function filterJosaaRows(rows: readonly JosaaCutoffRow[], filters: JosaaFilters): JosaaCutoffRow[] {
    return rows.filter(row =>
        row.year === 2026 && row.round === 5 &&
        (filters.institute === 'all' || row.sourceId === filters.institute) &&
        (filters.programme === 'all' || row.reportedAcademicProgramName === filters.programme) &&
        row.quota === filters.quota && row.seatType === filters.seatType && row.genderPool === filters.genderPool,
    ).sort((a, b) =>
        a.institutionName.localeCompare(b.institutionName) ||
        a.reportedAcademicProgramName.localeCompare(b.reportedAcademicProgramName),
    );
}

export function josaaFilterOptions(rows: readonly JosaaCutoffRow[]) {
    const institutes = [...new Map(rows.map(row => [row.sourceId, row.institutionName])).entries()]
        .sort((a, b) => a[1].localeCompare(b[1]))
        .map(([value, label]) => ({ value, label }));
    const programmes = [...new Set(rows.map(row => row.reportedAcademicProgramName))].sort()
        .map(value => ({ value, label: value.replace(' (4 Years, Bachelor of Technology)', '') }));
    return { institutes, programmes };
}

export function josaaRankListLabel(list: JosaaRankList, seatType: JosaaSeatType): string {
    if (list === 'Preparatory Rank List') return 'Preparatory rank list (P)';
    if (list === 'Common Rank List') return 'Common rank list (CRL)';
    if (list === 'PwD category rank') return seatType.replace(' (PwD)', '') + ' PwD rank list';
    return seatType + ' category rank list';
}

export const JOSAA_COVERAGE = {
    institutions: 14, programmes: 21, rows: 301, preparatoryRows: 13,
    year: 2026, round: 5, checkedLabel: '25 December 2026 UTC / 26 December 2026 India',
} as const;
