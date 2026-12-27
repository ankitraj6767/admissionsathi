import 'server-only';
import manifest from '../../data/verified/josaa-2026-round5-course-crosswalk.json';

export interface JosaaCourseIdentity {
    slug?: unknown;
    name?: unknown;
    categoryName?: unknown;
    level?: unknown;
    durationMonths?: unknown;
    status?: unknown;
    isDeleted?: unknown;
}

/** Exact reviewed qualification-title cross-reference. No generic degree
 * family, prefix, fuzzy branch or stored college/exam relationship is inferred. */
export function exactJosaaHistoricalCourseCoverage(course: JosaaCourseIdentity) {
    if (course.status !== 'published' || course.isDeleted !== false) return null;
    const matched = manifest.entries.filter(entry => {
        const expected = entry.canonicalCandidate;
        return course.slug === expected.slug && course.name === expected.name &&
            course.categoryName === expected.categoryName && course.level === expected.level &&
            course.durationMonths === expected.durationMonths;
    });
    if (matched.length !== 1) return null;
    const entry = matched[0];
    return {
        issuerProgrammeLabel: entry.issuerProgrammeLabel,
        sourcePortal: manifest.sourcePortal,
        sourceTable: manifest.sourceTable,
        scopes: entry.scopes.map(scope => ({
            ...scope,
            // Programme and institute-type source labels only. Quota, seat,
            // gender, institute and personal rank must be chosen by the user.
            href: '/jee-main-historical-rank-match?' + new URLSearchParams({
                scope: scope.scope, programme: entry.issuerProgrammeLabel,
            }).toString(),
        })),
    };
}
