import 'server-only';
import { MANIFEST_COHORTS, type CoverageReport, type CoverageRow, type ManifestSource } from '@/lib/admin/manifest-coverage';

export const MANIFEST_COVERAGE_ROUTE = '/admin/catalogue-quality/coverage';
export const MANIFEST_COVERAGE_PAGE_SIZE = 24;

export function parseManifestCoverageQuery(query: Record<string, unknown>) {
    const cohort = MANIFEST_COHORTS.find(item => item.key === query.cohort) ?? MANIFEST_COHORTS[0];
    const totalPages = Math.max(1, Math.ceil(cohort.sources.length / MANIFEST_COVERAGE_PAGE_SIZE));
    const requested = typeof query.page === 'string' && /^[1-9][0-9]{0,5}$/.test(query.page) ? Number(query.page) : 1;
    return { cohort, page: Math.min(requested, totalPages), totalPages, check: query.check === '1' };
}
export type ManifestCoverageQuery = ReturnType<typeof parseManifestCoverageQuery>;

export function manifestCoverageHref(cohort: string, page = 1, check = false): string {
    const query = parseManifestCoverageQuery({ cohort, page: String(page), check: check ? '1' : '0' });
    const params = new URLSearchParams({ cohort: query.cohort.key });
    if (query.page > 1) params.set('page', String(query.page));
    if (query.check) params.set('check', '1');
    return MANIFEST_COVERAGE_ROUTE + '?' + params.toString();
}

// The service builds rows for the full pinned source scope. Refuse an
// incomplete/misaligned result instead of displaying counts beside missing
// comparison badges or moving protected records under the wrong source.
export function completeManifestCoverageReport(report: CoverageReport | null): CoverageReport | null {
    if (!report || report.cohorts.length !== MANIFEST_COHORTS.length) return null;
    const byKey = new Map(report.cohorts.map(cohort => [cohort.key, cohort]));
    if (byKey.size !== MANIFEST_COHORTS.length) return null;
    for (const source of MANIFEST_COHORTS) {
        const cohort = byKey.get(source.key);
        if (!cohort || cohort.rows.length !== source.sources.length || cohort.rows.some((row, index) =>
            row.source.institution.sourceId !== source.sources[index].institution.sourceId)) return null;
    }
    return report;
}

/** A bounded display slice only. Comparison report and counts still cover
 * the complete snapshot; a query filter cannot hide identity collisions. */
export function selectManifestCoveragePage(query: ManifestCoverageQuery, report: CoverageReport | null): {
    rows: { source: ManifestSource; row?: CoverageRow }[];
    start: number; end: number; total: number;
} {
    const start = (query.page - 1) * MANIFEST_COVERAGE_PAGE_SIZE;
    const total = query.cohort.sources.length;
    const comparison = report?.cohorts.find(cohort => cohort.key === query.cohort.key);
    return {
        start: total ? start + 1 : 0, end: Math.min(start + MANIFEST_COVERAGE_PAGE_SIZE, total), total,
        rows: query.cohort.sources.slice(start, start + MANIFEST_COVERAGE_PAGE_SIZE).map((source, index) => {
            const row = comparison?.rows[start + index];
            // The report builder uses this exact cohort ordering. Fail closed
            // for a mismatched association rather than attach a different ID.
            return { source, ...(row?.source.institution.sourceId === source.institution.sourceId ? { row } : {}) };
        }),
    };
}
