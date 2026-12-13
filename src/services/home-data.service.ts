import 'server-only';
import type { ArticleDoc, FaqDoc, NewsPostDoc, ReviewDoc } from '@/db/models/content.model';
import type { CollegeDoc } from '@/db/models/college.model';
import type { CounsellorDoc } from '@/db/models/counselling.model';
import type { CourseCategoryDoc } from '@/db/models/course.model';
import type { ExamDateDoc } from '@/db/models/exam.model';
import type { PredictorDoc } from '@/db/models/predictor.model';
import type { ScholarshipDoc } from '@/db/models/finance.model';
import {
    aggregateApprovedReviews,
    listHelpfulReviewCards,
    listLatestArticleCards,
    listFaqs,
    listTrendingUpdates,
} from '@/db/repositories/content.repository';
import { getCollegesBySlugs, listFeaturedColleges } from '@/db/repositories/college.repository';
import { listSelectedCounsellors, listCounsellors } from '@/db/repositories/counsellor.repository';
import { listCourseCategories } from '@/db/repositories/course.repository';
import { isHomeCalendarRowEligible, selectHomeUpcomingDates } from '@/config/home-upcoming-dates';
import { selectHomeScholarships } from '@/config/home-scholarships';
import { listUpcomingExamDates } from '@/db/repositories/exam.repository';
import {
    listSelectedScholarships,
    listHomeFeaturedScholarshipRows,
} from '@/db/repositories/finance.repository';
import { getPublicLayout } from '@/services/public-layout.service';
import { listPredictors } from '@/db/repositories/predictor.repository';
import { CACHE_TAGS, CACHE_TTL, cached } from '@/lib/cache';

/** Restores `Date` instances lost to JSON serialisation in the data cache. */
function withDates<T>(rows: T[], keys: (keyof T)[]): T[] {
    return rows.map((row) => {
        const next = { ...row };
        for (const key of keys) {
            const value = next[key];
            if (typeof value === 'string') {
                next[key] = new Date(value) as T[keyof T];
            }
        }
        return next;
    });
}

interface CategoryArgs {
    featuredOnly: boolean;
    slugs?: string[];
    limit: number;
}

const loadCategories = async (args: CategoryArgs): Promise<CourseCategoryDoc[]> =>
    listCourseCategories(args).catch(() => []);

interface PredictorArgs {
    homepageOnly: boolean;
    slugs?: string[];
    limit: number;
}

const getHomePredictors = async (args: PredictorArgs): Promise<PredictorDoc[]> => listPredictors(args).catch(() => []);

interface TrendingArgs {
    limit: number;
    categories?: string[];
}

const loadTrending = async (args: TrendingArgs): Promise<NewsPostDoc[]> => listTrendingUpdates(args).catch(() => []);

interface FeaturedCollegesArgs {
    limit: number;
    slugs?: string[];
}

const HOME_COLLEGE_FIELDS = {
    name: 1, slug: 1, cityName: 1, stateName: 1, ownership: 1,
    'logo.url': 1, 'logo.alt': 1, 'ranking.nirfOverall': 1,
    'rating.overall': 1, 'rating.count': 1, 'feeRange.min': 1, 'placement.averagePackage': 1,
} as const;

const loadFeaturedColleges = async (args: FeaturedCollegesArgs): Promise<CollegeDoc[]> => {
    // An explicit slug list is an editorial choice, so it wins over the
    // `isFeatured` flag and keeps the editor's ordering.
    if (args.slugs?.length) {
        const rows = await getCollegesBySlugs(args.slugs, HOME_COLLEGE_FIELDS).catch(() => []);
        const order = new Map(args.slugs.map((slug, index) => [slug, index]));
        return rows
            .slice()
            .sort((a, b) => (order.get(a.slug) ?? 99) - (order.get(b.slug) ?? 99))
            .slice(0, args.limit);
    }
    return listFeaturedColleges(args.limit, HOME_COLLEGE_FIELDS).catch(() => []);
};

interface UpcomingDatesArgs {
    limit: number;
    keyDatesOnly: boolean;
}

const loadUpcomingDates = async (args: UpcomingDatesArgs): Promise<ExamDateDoc[]> => {
    // Over-fetch, then filter, because "key dates only" is a display choice and
    // the repository query is already sorted by date.
    const rows = await listUpcomingExamDates(args.limit * 3).catch(() => []);
    return selectHomeUpcomingDates(rows, args);
};

// MongoDB $in results have no editorial order. Match the slug schema's
// trim/lowercase setters and retain repeated selections while skipping missing records.
async function orderedSelections<T extends { slug: string }>(
    slugs: string[],
    load: (keys: string[]) => Promise<T[]>,
): Promise<T[]> {
    const keys = slugs.map((slug) => slug.trim().toLowerCase());
    const rows = await load([...new Set(keys)]);
    const bySlug = new Map(rows.map((row) => [row.slug, row]));
    return keys.map((key) => bySlug.get(key)).filter((row): row is T => row !== undefined);
}

interface ScholarshipArgs {
    limit: number;
    slugs?: string[];
}

export const getHomeScholarships = async (args: ScholarshipArgs): Promise<ScholarshipDoc[]> => {
    if (args.slugs?.length) {
        const rows = await orderedSelections(args.slugs, listSelectedScholarships);
        return selectHomeScholarships(rows, args.limit, new Date());
    }
    return listHomeFeaturedScholarshipRows(args.limit, new Date()).catch(() => []);
};

interface ReviewArgs {
    limit: number;
    minRating: number;
}

export interface HomeReviewsData {
    reviews: ReviewDoc[];
    aggregate: { average: number; count: number };
}

const loadHomeReviews = async (args: ReviewArgs): Promise<HomeReviewsData> => {
    const [reviews, aggregate] = await Promise.all([
        listHelpfulReviewCards(args.minRating, args.limit),
        aggregateApprovedReviews().catch(() => null),
    ]);

    return {
        reviews,
        aggregate: {
            average: aggregate?.average ?? 0,
            count: aggregate?.total ?? 0,
        },
    };
};

interface ArticleArgs {
    limit: number;
    category?: string;
    featuredOnly: boolean;
}

const loadHomeArticles = async (args: ArticleArgs): Promise<ArticleDoc[]> => {
    const articles = await listLatestArticleCards({
        category: args.category,
        featured: args.featuredOnly || undefined,
    }, args.limit);

    // A featured-only filter that matches nothing would leave a heading with no
    // cards under it, so fall back to the newest articles.
    if (articles.length > 0) return articles;
    if (!args.featuredOnly && !args.category) return [];

    return listLatestArticleCards({}, args.limit);
};

interface CounsellorArgs {
    limit: number;
    slugs?: string[];
}

export const getHomeCounsellors = async (args: CounsellorArgs): Promise<CounsellorDoc[]> => {
    if (args.slugs?.length) {
        const rows = await orderedSelections(args.slugs, listSelectedCounsellors);
        return rows.slice(0, args.limit);
    }
    // Featured first, then top up from the general list so the row is never
    // half-empty just because nobody has been flagged.
    const featured = await listCounsellors({ limit: args.limit, featuredOnly: true }).catch(() => []);
    if (featured.length >= args.limit) return featured;

    const rest = await listCounsellors({ limit: args.limit * 2 }).catch(() => []);
    const seen = new Set(featured.map((row) => String(row._id)));
    return [...featured, ...rest.filter((row) => !seen.has(String(row._id)))].slice(0, args.limit);
};

interface FaqArgs {
    limit: number;
    scope: string;
}

/**
 * Homepage FAQs.
 *
 * Tries the configured scope first and falls back to `global`, so an editor can
 * curate a homepage-specific set without having to before the section works.
 */
const getHomeFaqs = async (args: FaqArgs): Promise<FaqDoc[]> => {
    const scoped = await listFaqs(args.scope, undefined, args.limit).catch(() => []);
    if (scoped.length > 0) return scoped;
    if (args.scope === 'global') return [];
    return listFaqs('global', undefined, args.limit).catch(() => []);
};

// Only the options that affect each query enter its cache key. A disabled
// panel has a null option and performs no database reads on a cache miss.
interface CatalogOptions {
    categories: CategoryArgs | null;
    predictors: PredictorArgs | null;
    colleges: FeaturedCollegesArgs | null;
    scholarships: ScholarshipArgs | null;
    counsellors: CounsellorArgs | null;
    faqs: FaqArgs | null;
}

const loadCatalog = cached(
    async (options: CatalogOptions) => Promise.all([
        options.categories ? loadCategories(options.categories) : [],
        options.predictors ? getHomePredictors(options.predictors) : [],
        options.colleges ? loadFeaturedColleges(options.colleges) : [],
        options.scholarships ? getHomeScholarships(options.scholarships) : [],
        options.counsellors ? getHomeCounsellors(options.counsellors) : [],
        options.faqs ? getHomeFaqs(options.faqs) : [],
    ] as const),
    ['home-catalog-v1'],
    {
        tags: [CACHE_TAGS.homepage, CACHE_TAGS.courseCategories, CACHE_TAGS.predictors,
            CACHE_TAGS.colleges, CACHE_TAGS.scholarships, CACHE_TAGS.counsellors, CACHE_TAGS.faqs],
        revalidate: CACHE_TTL.long,
    },
);

export async function getHomeCatalog(options: CatalogOptions) {
    const [categories, predictors, collegeRows, grants, people, faqRows] = await loadCatalog(options);
    // Recheck eligibility even on a warm hit crossing midnight in India.
    const eligible = selectHomeScholarships(grants, options.scholarships?.limit ?? 0, new Date());
    return {
        categories: withDates(categories, ['createdAt', 'updatedAt']),
        predictors,
        collegeRows,
        scholarshipRows: withDates(eligible, ['applicationStart', 'applicationDeadline']),
        counsellorRows: withDates(people, ['createdAt', 'updatedAt']),
        faqRows,
    };
}

interface FeedOptions {
    trending: TrendingArgs | null;
    dates: UpcomingDatesArgs | null;
    reviews: ReviewArgs | null;
    articles: ArticleArgs | null;
}

const loadFeed = cached(
    async (options: FeedOptions) => Promise.all([
        options.trending ? loadTrending(options.trending) : [],
        options.dates ? loadUpcomingDates(options.dates) : [],
        options.reviews ? loadHomeReviews(options.reviews) : { reviews: [], aggregate: { average: 0, count: 0 } },
        options.articles ? loadHomeArticles(options.articles) : [],
    ] as const),
    ['home-feed-v1'],
    {
        tags: [CACHE_TAGS.homepage, CACHE_TAGS.trending, CACHE_TAGS.news, CACHE_TAGS.exams,
            CACHE_TAGS.reviews, CACHE_TAGS.articles],
        revalidate: CACHE_TTL.medium,
    },
);

export async function getHomeFeed(options: FeedOptions) {
    const [updates, dates, data, articles] = await loadFeed(options);
    return {
        updates: withDates(updates, ['publishDate']),
        dateRows: withDates(dates.filter(isHomeCalendarRowEligible), ['startDate', 'endDate']),
        reviewData: { ...data, reviews: withDates(data.reviews, ['createdAt']) },
        articleRows: withDates(articles, ['publishedAt']),
    };
}

export interface DirectoryGeoLinks {
    states: { name: string; slug: string; collegeCount: number }[];
    cities: { name: string; slug: string; collegeCount: number }[];
}

export async function getHomeDirectoryGeo(
    { stateLimit, cityLimit }: { stateLimit: number; cityLimit: number },
): Promise<DirectoryGeoLinks> {
    if (!stateLimit && !cityLimit) return { states: [], cities: [] };
    const { states, cities } = await getPublicLayout();
    return {
        states: states.slice(0, stateLimit),
        cities: cities.slice(0, cityLimit).filter((city) => city.collegeCount > 0),
    };
}
