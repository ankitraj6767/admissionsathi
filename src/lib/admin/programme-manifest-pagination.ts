import 'server-only';
import {
    PROGRAMME_MANIFESTS, programmeManifestKey, feeManifestKey,
    type ProgrammeRow, type FeeRow, type ManifestProgramme,
} from '@/lib/admin/programme-manifest-coverage';
import type { ProgrammeFeeSchedule } from '@/lib/programme-fee-evidence';

export const PROGRAMME_COVERAGE_ROUTE = '/admin/programmes/coverage';
export const PROGRAMME_COVERAGE_PAGE_SIZE = 24;
const labelFor = (key: string) => key === 'underserved' ? 'Underserved source-reference cohort'
    : key === 'rank-neutral' ? 'Rank-neutral source-reference cohorts'
    : key === 'nongovernment' ? 'Private/deemed source-reference cohort'
    : 'Reviewed programme cohort ' + key;

// Discover only validated manifest cohort keys. Preserve source order and
// include future verified cohorts without hiding them behind a fixed tab list.
export const PROGRAMME_COVERAGE_COHORTS = [...new Set(PROGRAMME_MANIFESTS?.programmes.map(row => row.cohort) ?? [])]
    .map(key => ({ key, label: labelFor(key), rows: PROGRAMME_MANIFESTS!.programmes.filter(row => row.cohort === key) }));

type Report = { programmes: ProgrammeRow[]; fees: FeeRow[] };
type ReportIndex = { programmes: Map<string, ProgrammeRow>; fees: Map<string, FeeRow> };

export function parseProgrammeCoverageQuery(query: Record<string, unknown>) {
    const view = query.view === 'fees' ? 'fees' as const : 'programmes' as const;
    const cohort = PROGRAMME_COVERAGE_COHORTS.find(item => item.key === query.cohort) ?? PROGRAMME_COVERAGE_COHORTS[0];
    const total = view === 'fees' ? PROGRAMME_MANIFESTS?.fees.length ?? 0 : cohort?.rows.length ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / PROGRAMME_COVERAGE_PAGE_SIZE));
    const requested = typeof query.page === 'string' && /^[1-9][0-9]{0,5}$/.test(query.page) ? Number(query.page) : 1;
    return { view, cohort, page: Math.min(requested, totalPages), total, totalPages, check: query.check === '1' };
}
export type ProgrammeCoverageQuery = ReturnType<typeof parseProgrammeCoverageQuery>;

export function programmeCoverageHref(view: 'programmes' | 'fees', cohort?: string, page = 1, check = false): string {
    const query = parseProgrammeCoverageQuery({ view, cohort, page: String(page), check: check ? '1' : '0' });
    const params = new URLSearchParams();
    if (query.view === 'fees') params.set('view', 'fees');
    else if (query.cohort) params.set('cohort', query.cohort.key);
    if (query.page > 1) params.set('page', String(query.page));
    if (query.check) params.set('check', '1');
    return PROGRAMME_COVERAGE_ROUTE + (params.size ? '?' + params.toString() : '');
}

/** No ambiguous partial joins: the diagnostic must include every exact
 * packaged programme and fee key once, before any counts/rows are displayed. */
export function completeProgrammeCoverageReport(report: Report | null): ReportIndex | null {
    if (!report || !PROGRAMME_MANIFESTS || report.programmes.length !== PROGRAMME_MANIFESTS.programmes.length ||
        report.fees.length !== PROGRAMME_MANIFESTS.fees.length) return null;
    const programmes = new Map(report.programmes.map(row => [programmeManifestKey(row.source), row]));
    const fees = new Map(report.fees.map(row => [feeManifestKey(row.source), row]));
    if (programmes.size !== PROGRAMME_MANIFESTS.programmes.length || fees.size !== PROGRAMME_MANIFESTS.fees.length ||
        PROGRAMME_MANIFESTS.programmes.some(source => !programmes.has(programmeManifestKey(source))) ||
        PROGRAMME_MANIFESTS.fees.some(source => !fees.has(feeManifestKey(source)))) return null;
    return { programmes, fees };
}

export function selectProgrammeCoveragePage(query: ProgrammeCoverageQuery, report: ReportIndex | null): {
    start: number; end: number;
    programmes: { source: ManifestProgramme; row?: ProgrammeRow }[];
    fees: { source: ProgrammeFeeSchedule; row?: FeeRow }[];
} {
    const start = (query.page - 1) * PROGRAMME_COVERAGE_PAGE_SIZE;
    const end = Math.min(start + PROGRAMME_COVERAGE_PAGE_SIZE, query.total);
    return {
        start: query.total ? start + 1 : 0,
        end,
        programmes: query.view === 'programmes' ? (query.cohort?.rows.slice(start, end) ?? []).map(source => ({ source, row: report?.programmes.get(programmeManifestKey(source)) })) : [],
        fees: query.view === 'fees' ? (PROGRAMME_MANIFESTS?.fees.slice(start, end) ?? []).map(source => ({ source, row: report?.fees.get(feeManifestKey(source)) })) : [],
    };
}
