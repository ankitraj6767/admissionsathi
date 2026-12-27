import 'server-only';
import manifest from '../../data/verified/du-cuet-programme-crosswalk-2026-round1.json';

/** Static, explicitly reviewed historical source crosswalk, not a DB join or
 * a general alias resolver. Never guess from a similar name or degree level. */
export interface HistoricalCourseIdentity {
    slug?: unknown;
    name?: unknown;
    level?: unknown;
    durationMonths?: unknown;
    status?: unknown;
    isDeleted?: unknown;
}

export function exactDuHistoricalProgrammeCoverage(course: HistoricalCourseIdentity) {
    if (course.status !== 'published' || course.isDeleted !== false) return [];
    return manifest.entries.filter(entry => {
        const candidate = entry.canonicalCandidate;
        return course.slug === candidate.slug && course.name === candidate.name &&
            course.level === candidate.level && course.durationMonths === candidate.durationMonths;
    }).map(entry => ({
        institutionName: entry.institution.name,
        programmeName: entry.programme.name,
        issuerCollegeLabel: entry.historicalAllocation.collegeLabel,
        issuerProgrammeLabel: entry.historicalAllocation.programmeLabel,
        programmeSourceUrl: entry.programme.supportingSourceUrls[0] ?? entry.programme.sourceUrl,
        programmeReviewedOn: entry.programme.sourceReviewedOn,
        sourceSerial: entry.historicalAllocation.serial,
        sourcePage: entry.historicalAllocation.sourcePage,
        historicalSourceUrl: `${manifest.historicalAllocationSource.sourceUrl}#page=${entry.historicalAllocation.sourcePage}`,
        routeSourceUrl: manifest.admissionRouteSource.url,
        explorerHref: '/du-cuet-historical-scores?' + new URLSearchParams({
            college: entry.historicalAllocation.collegeLabel,
            programme: entry.historicalAllocation.programmeLabel,
            category: 'UR',
        }).toString(),
    }));
}
