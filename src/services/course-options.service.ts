import 'server-only';
import { listPopularCourseOptions } from '@/db/repositories/course.repository';
import { CACHE_TAGS, CACHE_TTL, cached } from '@/lib/cache';

export const getPopularCourseOptions = cached(
    listPopularCourseOptions,
    ['popular-course-options'],
    { tags: [CACHE_TAGS.courses], revalidate: CACHE_TTL.long },
);
