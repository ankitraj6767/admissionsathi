import type {JosaaCutoffRow,JosaaRankList} from './josaa-cutoffs';
export type {JosaaCutoffRow,JosaaRankList};
export const JOSAA_EXPLORER_PATH = '/josaa-cutoffs';
export const JOSAA_RESULT_URL = 'https://josaa.admissions.nic.in/Applicant/seatallotmentresult/currentorcr.aspx';
export const JOSAA_ARCHIVE_URL = 'https://josaa.nic.in/or-cr/';
export const JOSAA_SEAT_TYPES = [
    'OPEN', 'EWS', 'OBC-NCL', 'SC', 'ST',
    'OPEN (PwD)', 'EWS (PwD)', 'OBC-NCL (PwD)', 'SC (PwD)', 'ST (PwD)',
] as const;
export const JOSAA_GENDER_POOLS = ['Gender-Neutral', 'Female-only (including Supernumerary)'] as const;

export type JosaaSeatType=(typeof JOSAA_SEAT_TYPES)[number];
export type JosaaGenderPool=(typeof JOSAA_GENDER_POOLS)[number];
export type JosaaPublicRow=Pick<JosaaCutoffRow,'sourceId'|'institutionName'|'city'|'state'|'reportedInstituteName'|'reportedAcademicProgramName'|'year'|'round'|'quota'|'seatType'|'genderPool'|'openingRankRaw'|'closingRankRaw'|'openingRankList'|'closingRankList'|'sourceTableRow'>;
export type JosaaPackedRow=[JosaaPublicRow['sourceId'],string,string,string,string|null,JosaaPublicRow['reportedAcademicProgramName'],2026,5,'AI',JosaaSeatType,JosaaGenderPool,string,string,JosaaRankList,JosaaRankList,number|null];
export function packJosaaRows(rows:readonly JosaaPublicRow[]):JosaaPackedRow[]{return rows.map(r=>[r.sourceId,r.institutionName,r.city,r.state,r.reportedInstituteName??null,r.reportedAcademicProgramName,r.year,r.round,r.quota,r.seatType,r.genderPool,r.openingRankRaw,r.closingRankRaw,r.openingRankList,r.closingRankList,r.sourceTableRow??null]);}
export function unpackJosaaRows(rows:readonly JosaaPackedRow[]):JosaaPublicRow[]{return rows.map(([sourceId,institutionName,city,state,reportedInstituteName,reportedAcademicProgramName,year,round,quota,seatType,genderPool,openingRankRaw,closingRankRaw,openingRankList,closingRankList,sourceTableRow])=>({sourceId,institutionName,city,state,...(reportedInstituteName===null?{}:{reportedInstituteName}),reportedAcademicProgramName,year,round,quota,seatType,genderPool,openingRankRaw,closingRankRaw,openingRankList,closingRankList,...(sourceTableRow===null?{}:{sourceTableRow})}));}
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
export function filterJosaaRows<T extends JosaaPublicRow>(rows: readonly T[], filters: JosaaFilters): T[] {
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

export function josaaFilterOptions(rows: readonly JosaaPublicRow[]) {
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
    institutions: 14, programmes: 41, rows: 541, preparatoryRows: 38,
    year: 2026, round: 5, checkedLabel: '25 December 2026 UTC / 26 December 2026 India',
} as const;
