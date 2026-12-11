import 'server-only';
import { connectToDatabase } from '@/db/connect';
import { COLLEGE_TAB_SEGMENTS } from '@/config/constants';
import {
    distinctOfferedCourseIds,
    listCollegeSitemapSlugs,
} from '@/db/repositories/college.repository';
import {
    listArticleSitemapSlugs,
    listNewsSitemapSlugs,
    listResourceSitemapSlugs,
} from '@/db/repositories/content.repository';
import { listCounsellorSitemapSlugs } from '@/db/repositories/counsellor.repository';
import {
    listCourseCategorySitemapSlugs,
    listCourseSitemapSlugs,
    listCourseSlugsByIds,
} from '@/db/repositories/course.repository';
import { listExamSitemapSlugs } from '@/db/repositories/exam.repository';
import {
    distinctScholarshipCourseIds,
    listLoanProviderSitemapSlugs,
    listScholarshipSitemapSlugs,
} from '@/db/repositories/finance.repository';
import { listCitySitemapSlugs, listStateSitemapSlugs } from '@/db/repositories/geo.repository';
import { listPredictorSitemapSlugs } from '@/db/repositories/predictor.repository';
import { listStaticPageSitemapSlugs } from '@/db/repositories/site.repository';
import { COURSE_LEVEL_LANDINGS, EXAM_CATEGORY_LANDINGS } from '@/config/taxonomy';
import { CACHE_TAGS, CACHE_TTL, cached } from '@/lib/cache';
import { markReadFailure } from '@/lib/db-read-context';
import { logger } from '@/lib/logger';

import { getStaticSitemapEntries, type SitemapEntry, type SitemapShard } from '@/config/sitemap';

/** Hard ceiling per shard. Google rejects sitemaps above 50,000 URLs. */
const SHARD_LIMIT = 45_000;

// Missing last-modified dates stay absent: the render clock is not a content change.
async function loadShard(shard: SitemapShard): Promise<SitemapEntry[]> {
    // The static shard is code-owned; a cold cache miss does not need MongoDB.
    if (shard === 'static') {
        return getStaticSitemapEntries();
    }

    await connectToDatabase();

    switch (shard) {
        case 'colleges': {
            const rows = await listCollegeSitemapSlugs(SHARD_LIMIT);
            return rows.map((row) => ({
                url: `/colleges/${row.slug}`,
                lastModified: row.updatedAt,
                changeFrequency: 'weekly',
                priority: 0.8,
            }));
        }

        case 'college-tabs': {
            // Detail sub-pages carry genuinely different content (fees, cut-offs,
            // placements…), so they are indexed. Capped to the most recently
            // updated colleges to keep the shard within the URL limit.
            const perCollege = COLLEGE_TAB_SEGMENTS.length || 1;
            const rows = await listCollegeSitemapSlugs(Math.floor(SHARD_LIMIT / perCollege));

            return rows.flatMap((row) =>
                COLLEGE_TAB_SEGMENTS.map((segment) => ({
                    url: `/colleges/${row.slug}/${segment}`,
                    lastModified: row.updatedAt,
                    changeFrequency: 'monthly' as const,
                    priority: 0.5,
                })),
            );
        }

        case 'courses': {
            const [courses, categories] = await Promise.all([
                listCourseSitemapSlugs(SHARD_LIMIT),
                listCourseCategorySitemapSlugs(SHARD_LIMIT),
            ]);

            const detailTabs = ['colleges', 'specializations', 'admission', 'syllabus', 'career', 'fees'];

            return [
                ...courses.flatMap((row) => [
                    {
                        url: `/courses/${row.slug}`,
                        lastModified: row.updatedAt,
                        changeFrequency: 'weekly' as const,
                        priority: 0.8,
                    },
                    ...detailTabs.map((tab) => ({
                        url: `/courses/${row.slug}/${tab}`,
                        lastModified: row.updatedAt,
                        changeFrequency: 'monthly' as const,
                        priority: 0.5,
                    })),
                ]),
                ...categories.map((row) => ({
                    url: `/courses/category/${row.slug}`,
                    lastModified: row.updatedAt,
                    changeFrequency: 'weekly' as const,
                    priority: 0.6,
                })),
            ];
        }

        case 'exams': {
            const rows = await listExamSitemapSlugs(SHARD_LIMIT);
            const sections = [
                'dates',
                'eligibility',
                'application',
                'syllabus',
                'pattern',
                'admit-card',
                'result',
                'cutoff',
                'counselling',
                'papers',
            ];
            return rows.flatMap((row) => [
                {
                    url: `/exams/${row.slug}`,
                    lastModified: row.updatedAt,
                    changeFrequency: 'daily' as const,
                    priority: 0.8,
                },
                ...sections.map((section) => ({
                    url: `/exams/${row.slug}/${section}`,
                    lastModified: row.updatedAt,
                    changeFrequency: 'weekly' as const,
                    priority: 0.5,
                })),
            ]);
        }

        case 'predictors': {
            // Predictor uses the *content* status enum, not the entity one.
            const rows = await listPredictorSitemapSlugs(SHARD_LIMIT);
            return rows.map((row) => ({
                url: `/predictors/${row.slug}`,
                lastModified: row.updatedAt,
                changeFrequency: 'weekly',
                priority: 0.8,
            }));
        }

        case 'articles': {
            const rows = await listArticleSitemapSlugs(SHARD_LIMIT);
            return rows.map((row) => ({
                url: `/articles/${row.slug}`,
                lastModified: row.updatedAt,
                changeFrequency: 'monthly',
                priority: 0.6,
            }));
        }

        case 'news': {
            const rows = await listNewsSitemapSlugs(SHARD_LIMIT);
            return rows.map((row) => ({
                url: `/news/${row.slug}`,
                lastModified: row.updatedAt,
                changeFrequency: 'daily',
                priority: 0.6,
            }));
        }

        case 'resources': {
            const rows = await listResourceSitemapSlugs(SHARD_LIMIT);

            // Each resource type has its own listing route.
            const prefixByType: Record<string, string> = {
                guide: '/guides',
                previous_year_paper: '/previous-year-papers',
                mock_test: '/mock-tests',
                ebook: '/ebooks',
                webinar: '/webinars',
            };

            return rows
                .filter((row) => Boolean(row?.slug))
                .map((row) => ({
                    url: `${prefixByType[row.type ?? ''] ?? '/resources'}/${row.slug}`,
                    lastModified: row.updatedAt,
                    changeFrequency: 'monthly' as const,
                    priority: 0.5,
                }));
        }

        case 'scholarships': {
            const rows = await listScholarshipSitemapSlugs(SHARD_LIMIT);
            return rows.map((row) => ({
                url: `/scholarships/${row.slug}`,
                lastModified: row.updatedAt,
                changeFrequency: 'weekly',
                priority: 0.6,
            }));
        }

        case 'finance': {
            // LoanProvider uses the *content* status enum, not the entity one.
            const rows = await listLoanProviderSitemapSlugs(SHARD_LIMIT);
            return rows.map((row) => ({
                url: `/education-loans/${row.slug}`,
                lastModified: row.updatedAt,
                changeFrequency: 'weekly',
                priority: 0.6,
            }));
        }

        case 'counsellors': {
            const rows = await listCounsellorSitemapSlugs(SHARD_LIMIT);
            return rows.map((row) => ({
                url: `/counsellors/${row.slug}`,
                lastModified: row.updatedAt,
                changeFrequency: 'monthly',
                priority: 0.5,
            }));
        }

        case 'locations': {
            // SEO landing pages by state / city, and colleges-by-course.
            // Only emitted where the page will actually have content, so we do
            // not publish thin auto-generated URLs.
            const [states, cities, courseSlugs] = await Promise.all([
                listStateSitemapSlugs(SHARD_LIMIT),
                listCitySitemapSlugs(SHARD_LIMIT),
                (async () => {
                    // Only courses that at least one college actually offers, so
                    // `/colleges/course/[slug]` never resolves to an empty page.
                    const courseIds = await distinctOfferedCourseIds();
                    return listCourseSlugsByIds(courseIds, 5_000);
                })(),
            ]);

            return [
                ...states.flatMap((row) => [
                    {
                        url: `/colleges/state/${row.slug}`,
                        lastModified: row.updatedAt,
                        changeFrequency: 'weekly' as const,
                        priority: 0.6,
                    },
                    {
                        url: `/counselling/state/${row.slug}`,
                        lastModified: row.updatedAt,
                        changeFrequency: 'monthly' as const,
                        priority: 0.5,
                    },
                ]),
                ...cities.map((row) => ({
                    url: `/colleges/city/${row.slug}`,
                    lastModified: row.updatedAt,
                    changeFrequency: 'weekly' as const,
                    priority: 0.6,
                })),
                ...courseSlugs.slice(0, 2000).map((slug) => ({
                    url: `/colleges/course/${slug}`,
                    changeFrequency: 'weekly' as const,
                    priority: 0.6,
                })),
            ];
        }

        case 'taxonomy': {
            // Enum-backed landings (`/courses/level`, `/exams/category`) plus the
            // exam- and course-scoped landings that depend on a published record.
            const [exams, scholarshipCourseSlugs] = await Promise.all([
                listExamSitemapSlugs(SHARD_LIMIT),
                (async () => {
                    const courseIds = await distinctScholarshipCourseIds();
                    return listCourseSlugsByIds(courseIds, 2_000);
                })(),
            ]);

            return [
                ...COURSE_LEVEL_LANDINGS.map((entry) => ({
                    url: `/courses/level/${entry.slug}`,
                    changeFrequency: 'weekly' as const,
                    priority: 0.6,
                })),
                ...EXAM_CATEGORY_LANDINGS.map((entry) => ({
                    url: `/exams/category/${entry.slug}`,
                    changeFrequency: 'weekly' as const,
                    priority: 0.6,
                })),
                ...exams.map((row) => ({
                    url: `/colleges/exam/${row.slug}`,
                    lastModified: row.updatedAt,
                    changeFrequency: 'weekly' as const,
                    priority: 0.6,
                })),
                ...scholarshipCourseSlugs.map((slug) => ({
                    url: `/scholarships/course/${slug}`,
                    changeFrequency: 'monthly' as const,
                    priority: 0.5,
                })),
            ];
        }

        case 'pages': {
            const rows = await listStaticPageSitemapSlugs(SHARD_LIMIT);
            return rows.map((row) => ({
                url: `/${row.slug}`,
                lastModified: row.updatedAt,
                changeFrequency: 'monthly',
                priority: 0.4,
            }));
        }

        default:
            return [];
    }
}

/**
 * Returns the entries for one sitemap shard.
 *
 * A database failure must not turn `/sitemap.xml` into a 500 — crawlers treat
 * repeated errors as a signal to slow down. On failure we degrade to the static
 * routes (for the `static` shard) or an empty shard.
 */
export const getSitemapShard = cached(
    async (shard: SitemapShard): Promise<SitemapEntry[]> => {
        try {
            const entries = await loadShard(shard);
            return entries.slice(0, SHARD_LIMIT);
        } catch (error) {
            markReadFailure();
            logger.error('sitemap.shard_failed', {
                shard,
                error: error instanceof Error ? error.message : String(error),
            });
            return [];
        }
    },
    ['sitemap-shard'],
    {
        tags: [
            CACHE_TAGS.colleges,
            CACHE_TAGS.courses,
            CACHE_TAGS.exams,
            CACHE_TAGS.predictors,
            CACHE_TAGS.articles,
            CACHE_TAGS.news,
            CACHE_TAGS.resources,
            CACHE_TAGS.scholarships,
            CACHE_TAGS.loanProviders,
            CACHE_TAGS.counsellors,
            CACHE_TAGS.geo,
            CACHE_TAGS.pages,
        ],
        revalidate: CACHE_TTL.long,
    },
);
