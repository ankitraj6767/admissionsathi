import 'server-only';
import {
    loadMatchCatalogueReferences, listMatchedColleges,
    type MatchCatalogueReferences,
} from '@/db/repositories/college-match.repository';
import { logger } from '@/lib/logger';
import { withHealthyReads } from '@/lib/db-read-context';
import { CACHE_TAGS, CACHE_TTL, cached } from '@/lib/cache';
import {
    budgetStatus, EMPTY_MATCH_OPTIONS, getVerifiedAnnualFee, MATCH_MAX_PAGE,
    MATCH_PAGE_SIZE, parseCollegeMatchQuery, validateCollegeMatchPreferences,
    type MatchCollege, type MatchOptions, type MatchQuery, type MatchQueryParams, type MatchResults,
} from '@/lib/college-match';

export interface CollegeMatchPageData {
    query: MatchQuery;
    options: MatchOptions;
    issues: string[];
    result: MatchResults | null;
    unavailable: boolean;
}

/** Only public slugs and labels reach the matching form. The object IDs remain
 * server-side and are used exclusively for the resolved catalogue filters. */
function toMatchOptions(references: MatchCatalogueReferences): MatchOptions {
    const states = new Map(references.states.map((entry) => [entry.id, entry]));
    return {
        disciplines: references.disciplines.map(({ value, label }) => ({ value, label })),
        states: references.states.map(({ value, label }) => ({ value, label })),
        cities: references.cities.flatMap(({ value, label, stateId }) => {
            const state = states.get(stateId);
            return state ? [{ value, label, state: state.value, stateLabel: state.label }] : [];
        }),
        ownership: references.ownership,
    };
}

// Public catalogue references have a bounded, query-independent key. Changes
// to colleges, geography and categories invalidate it. Arbitrary preference
// queries remain live and never create persistent cache keys.
const getMatchReferences = cached(loadMatchCatalogueReferences, ['college-match-references-v1'], {
    tags: [CACHE_TAGS.colleges, CACHE_TAGS.geo, CACHE_TAGS.courseCategories],
    revalidate: CACHE_TTL.short,
});

export async function getCollegeMatchPageData(params: MatchQueryParams): Promise<CollegeMatchPageData> {
    const query = parseCollegeMatchQuery(params);
    let references: MatchCatalogueReferences;
    try {
        references = await withHealthyReads(getMatchReferences);
    } catch {
        logger.warn('college_match.references_unavailable');
        return { query, options: EMPTY_MATCH_OPTIONS, issues: [], result: null, unavailable: true };
    }
    const options = toMatchOptions(references);
    const preferences = query.preferences;
    const issues = [...query.issues, ...validateCollegeMatchPreferences(preferences, options)];

    if (!query.submitted || issues.length > 0) {
        return { query, options, issues, result: null, unavailable: false };
    }

    const referenceId = (list: { value: string; id: string }[], value: string) =>
        list.find((entry) => entry.value === value)?.id;

    try {
        const page = await withHealthyReads(() => listMatchedColleges({
            disciplineId: referenceId(references.disciplines, preferences.discipline),
            stateId: referenceId(references.states, preferences.state),
            cityId: referenceId(references.cities, preferences.city),
            ownership: preferences.ownership || undefined,
            annualBudget: preferences.annualBudget,
        }, query.page));

        const colleges: MatchCollege[] = page.items.map((college) => {
            const annualFee = getVerifiedAnnualFee(college);
            return {
                slug: college.slug,
                name: college.name,
                city: college.cityName,
                state: college.stateName,
                ownership: college.ownership,
                sourceNote: typeof college.dataSourceNote === 'string' ? college.dataSourceNote.trim() || null : null,
                annualFee,
                budgetStatus: budgetStatus(annualFee, preferences.annualBudget),
            };
        });

        const actualPages = Math.max(1, Math.ceil(page.total / MATCH_PAGE_SIZE));
        return {
            query, options, issues,
            result: {
                colleges, page: query.page, total: page.total,
                totalPages: Math.min(actualPages, MATCH_MAX_PAGE),
                capped: actualPages > MATCH_MAX_PAGE,
            },
            unavailable: false,
        };
    } catch {
        logger.warn('college_match.results_unavailable');
        // Never show an outage as an empty search, which could mislead a student
        // into abandoning a real discipline or location.
        return { query, options, issues, result: null, unavailable: true };
    }
}
