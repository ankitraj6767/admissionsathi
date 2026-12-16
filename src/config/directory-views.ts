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

export function viewRules(views: DirectoryView[]) {
    return views.map(({ area, query, emptyValues }, index) => ({
        source: '/' + area,
        has: Object.entries(query).map(([key, value]) => ({
            type: 'query' as const, key,
            value: emptyValues?.key === key
                ? '(?:' + emptyValues.values.map(literal).join('|') + ')' : literal(value),
        })),
        missing: directoryKeys[area].filter(key => !(key in query)).map(key => ({ type: 'query' as const, key })),
        destination: '/directory-view/' + index,
    }));
}
