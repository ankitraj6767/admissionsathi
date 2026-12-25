import 'server-only';
import { listPopularCourseOptions } from '@/db/repositories/course.repository';
import { listStates } from '@/db/repositories/geo.repository';
import { CACHE_TAGS, CACHE_TTL, cached } from '@/lib/cache';

// The hero and counselling forms always request these two lists together.
const loadLeadFormOptions = cached(
    async (includeStates: boolean) => {
        const [courses, rows] = await Promise.all([
            listPopularCourseOptions(),
            includeStates ? listStates({ limit: 40 }).catch(() => []) : [],
        ]);
        return { courses, states: rows.map((row) => ({ label: row.name, value: String(row._id) })) };
    },
    ['lead-form-options-v2'],
    { tags: [CACHE_TAGS.courses, CACHE_TAGS.geo], revalidate: CACHE_TTL.long },
);

/** A form with its state selector hidden has no need to fetch or serialize states. */
export function getLeadFormOptions({ includeStates = true }: { includeStates?: boolean } = {}) {
    return loadLeadFormOptions(includeStates);
}
