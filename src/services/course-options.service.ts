import 'server-only';
import { listPopularCourseOptions } from '@/db/repositories/course.repository';
import { listStates } from '@/db/repositories/geo.repository';
import { CACHE_TAGS, CACHE_TTL, cached } from '@/lib/cache';

// The hero and counselling forms always request these two lists together.
export const getLeadFormOptions = cached(
    async () => {
        const [courses, rows] = await Promise.all([
            listPopularCourseOptions(),
            listStates({ limit: 40 }).catch(() => []),
        ]);
        return { courses, states: rows.map((row) => ({ label: row.name, value: String(row._id) })) };
    },
    ['lead-form-options-v1'],
    { tags: [CACHE_TAGS.courses, CACHE_TAGS.geo], revalidate: CACHE_TTL.long },
);
