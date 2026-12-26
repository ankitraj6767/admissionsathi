export type Directory = 'colleges' | 'courses' | 'articles';
export interface DirectoryView {
    area: Directory;
    query: Record<string, string>;
    // Several secondary values can share an empty result for the same primary filter.
    emptyValues?: { key: string; values: string[] };
}

export const directoryKeys = {
    colleges: ['state', 'city', 'course', 'category', 'exam', 'ownership', 'page'],
    courses: ['q', 'category', 'level', 'mode', 'duration', 'exam', 'feeMax', 'sort', 'page'],
    articles: ['q', 'category', 'tag', 'page', 'sort'],
};

// Values come from published content. They are literals, never regex syntax.
function literal(value: string) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Course membership is resolved from active programme relationships and
 * separately reviewed degree-family evidence, not College.courses. A shared
 * "empty" state snapshot from a direct-course array is never authoritative.
 * Preserve manifest indices even if an older unsafe row is encountered. */
export function courseStateDirectoryViews(
    courses: readonly { _id: unknown; slug: string }[],
    states: readonly { _id: unknown; slug: string }[],
    recordedPairs: ReadonlySet<string>,
    degreeRoots: ReadonlySet<string>,
): DirectoryView[] {
    return courses.flatMap(course => states
        .filter(state => degreeRoots.has(course.slug) || recordedPairs.has(String(course._id) + '/' + String(state._id)))
        .map(state => ({ area: 'colleges' as const, query: { course: course.slug, state: state.slug } })));
}

export function viewRules(views: DirectoryView[]) {
    return views.flatMap(({ area, query, emptyValues }, index) => area === 'colleges' && query.course && emptyValues
        ? [] : [{
        source: '/' + area,
        has: Object.entries(query).map(([key, value]) => ({
            type: 'query' as const, key,
            value: emptyValues?.key === key
                ? '(?:' + emptyValues.values.map(literal).join('|') + ')' : literal(value),
        })),
        missing: directoryKeys[area].filter(key => !(key in query)).map(key => ({ type: 'query' as const, key })),
        destination: '/directory-view/' + index,
    }]);
}
