import 'server-only';
import { Types, type FilterQuery, type PipelineStage } from 'mongoose';
import { CAT_2026_SAMPLE_PAPER } from '@/config/cat-2026-sample-paper';
import { DEMO_RESOURCE_FINGERPRINTS } from '@/config/demo-catalog';
import { demoReviewExclusions } from '@/config/demo-reviews';
import { NEWS_SEED_FINGERPRINTS } from '@/config/demo-news';
import {
    Article,
    FAQ,
    NewsPost,
    Resource,
    Review,
    type ArticleDoc,
    type FaqDoc,
    type NewsPostDoc,
    type ResourceDoc,
    type ReviewDoc,
} from '@/db/models/content.model';
import { connectToDatabase } from '@/db/connect';
import { College, type CollegeDoc } from '@/db/models/college.model';
import { publicReviewView, type PublicReview } from '@/lib/review-privacy';
import { escapeRegex } from '@/lib/utils';
import { articlePublishedFilter, editorialPublishedFilter } from '@/lib/editorial-publication-window';
import {
    aggregateLean,
    countDocs,
    findLean,
    findOneLean,
    listSlugRows,
    paginate,
    type SlugRow,
} from './base.repository';
import type { Paginated } from '@/types/common';

const PUBLISHED = { status: 'published' as const };

/** Published, indexable and not soft-deleted — what the sitemap may advertise. */
const SITEMAP_FILTER = {
    status: 'published',
    isDeleted: { $ne: true },
    'seo.noIndex': { $ne: true },
} as const;

export const ARTICLE_CARD_PROJECTION = {
    title: 1,
    slug: 1,
    excerpt: 1,
    category: 1,
    tags: 1,
    featuredImage: 1,
    authorName: 1,
    readingTimeMinutes: 1,
    publishedAt: 1,
    isFeatured: 1,
} as const;

/* -------------------------------- articles ------------------------------- */

interface ArticleFilters {
    q?: string;
    category?: string;
    tag?: string;
    featured?: boolean;
    page?: number;
    pageSize?: number;
    sort?: string;
}

function articleFilter(filters: ArticleFilters): FilterQuery<ArticleDoc> {
    const filter: FilterQuery<ArticleDoc> = { ...articlePublishedFilter() };
    if (filters.q) {
        const rx = new RegExp(escapeRegex(filters.q), 'i');
        filter.$or = [{ title: rx }, { excerpt: rx }, { tags: rx }];
    }
    if (filters.category) filter.category = filters.category;
    if (filters.tag) filter.tags = filters.tag;
    if (filters.featured) filter.isFeatured = true;
    return filter;
}

export function listLatestArticleCards(filters: Pick<ArticleFilters, 'category' | 'featured'>, limit: number) {
    return findLean<ArticleDoc>(Article, articleFilter(filters), {
        sort: { publishedAt: -1 }, projection: ARTICLE_CARD_PROJECTION, limit,
    });
}

export async function listArticles(filters: ArticleFilters): Promise<Paginated<ArticleDoc>> {
    return paginate<ArticleDoc>(Article, {
        filter: articleFilter(filters),
        page: filters.page,
        pageSize: filters.pageSize,
        sort: filters.sort === 'popular' ? { viewCount: -1 } : { publishedAt: -1 },
        projection: {title:1,slug:1,excerpt:1,category:1,tags:1,authorName:1,readingTimeMinutes:1,publishedAt:1},
    });
}

/** Actual published article topics, bounded and without loading article bodies.
 * Article categories are editor-authored text, not a fixed synthetic taxonomy. */
export async function listPublishedArticleCategories(limit=24):Promise<string[]> {
    if(!Number.isFinite(limit)||limit<1)return [];
    const rows=await aggregateLean<{_id:string}>(Article,[
        {$match:articlePublishedFilter()},
        {$match:{category:{$type:'string',$ne:''},$expr:{$eq:[{$type:'$category'},'string']}}},
        {$group:{_id:'$category'}},
        {$sort:{_id:1}},
        {$limit:Math.max(1,Math.min(50,Math.floor(limit)))},
    ]);
    return rows.map(row=>row._id).filter(value=>typeof value==='string'&&value.trim()===value&&value.length>0&&value.length<=80&&!/[\u0000-\u001f\u007f]/.test(value));
}

export async function getArticleBySlug(slug: string): Promise<ArticleDoc | null> {
    return findOneLean<ArticleDoc>(Article, { slug, ...articlePublishedFilter() });
}

export async function listRelatedArticles(
    article: Pick<ArticleDoc, '_id' | 'category' | 'tags'>,
    limit = 4,
): Promise<ArticleDoc[]> {
    return findLean<ArticleDoc>(
        Article,
        {
            ...articlePublishedFilter(),
            _id: { $ne: article._id },
            $or: [{ category: article.category }, { tags: { $in: article.tags ?? [] } }],
        },
        { sort: { publishedAt: -1 }, limit, projection: { title: 1, slug: 1, category: 1 } },
    );
}

export async function listArticlesForEntity(
    field: 'relatedColleges' | 'relatedCourses' | 'relatedExams',
    entityId: string,
    limit = 4,
): Promise<ArticleDoc[]> {
    return findLean<ArticleDoc>(
        Article,
        { ...articlePublishedFilter(), [field]: entityId },
        { sort: { publishedAt: -1 }, limit, projection: ARTICLE_CARD_PROJECTION },
    );
}

export async function articleAutocomplete(term: string, limit = 4): Promise<ArticleDoc[]> {
    const rx = new RegExp(escapeRegex(term), 'i');
    return findLean<ArticleDoc>(
        Article,
        { ...articlePublishedFilter(), $or: [{ title: rx }, { tags: rx }] },
        { sort: { publishedAt: -1 }, limit, projection: { title: 1, slug: 1, category: 1 } },
    );
}

export async function countPublishedArticles(): Promise<number> {
    return countDocs(Article, articlePublishedFilter());
}

/** Best-effort page-view counter. */
export async function incrementArticleViewCount(id: string): Promise<void> {
    await connectToDatabase();
    // Page views are analytics, not edits to indexed content or sitemap lastmod.
    await Article.updateOne({ _id: id }, { $inc: { viewCount: 1 } }, { timestamps: false }).exec();
}

/** Indexable article slugs for the sitemap, most recently updated first. */
export async function listArticleSitemapSlugs(limit: number): Promise<SlugRow[]> {
    return listSlugRows<ArticleDoc>(Article, { ...SITEMAP_FILTER, ...articlePublishedFilter() } as FilterQuery<ArticleDoc>, { limit });
}

/**
 * Article passages the AI assistant may quote.
 * Keyword matching only — the assistant is never allowed to answer from anything
 * that is not published platform content.
 */
export async function searchArticlePassages(
    keywords: string[],
    limit = 3,
): Promise<Pick<ArticleDoc, 'title' | 'slug' | 'excerpt' | 'contentHtml'>[]> {
    if (keywords.length === 0) return [];
    const rx = new RegExp(keywords.map(escapeRegex).join('|'), 'i');
    return findLean<ArticleDoc>(
        Article,
        {
            ...articlePublishedFilter(),
            $or: [{ title: rx }, { excerpt: rx }, { tags: rx }],
        },
        {
            sort: { publishedAt: -1 },
            limit,
            projection: { title: 1, slug: 1, excerpt: 1, contentHtml: 1 },
        },
    );
}

/* ---------------------------------- news --------------------------------- */

// One shared exclusion, before paging, limits, and projections on every public news query.
const EXCLUDE_DEMO_NEWS = { $nor: NEWS_SEED_FINGERPRINTS };

export async function listTrendingUpdates(options: {
    limit?: number;
    categories?: string[];
}): Promise<NewsPostDoc[]> {
    const now = new Date();
    const filter: FilterQuery<NewsPostDoc> = {
        ...editorialPublishedFilter('publishDate', now, false),
        ...EXCLUDE_DEMO_NEWS,
        showInTrending: true,
        $or: [{ expiryDate: { $gte: now } }, { expiryDate: null }, { expiryDate: { $exists: false } }],
    };
    if (options.categories?.length) filter.category = { $in: options.categories };

    return findLean<NewsPostDoc>(NewsPost, filter, {
        sort: { priority: -1, publishDate: -1 },
        limit: options.limit ?? 6,
        projection: {
            title: 1,
            slug: 1,
            summary: 1,
            category: 1,
            badge: 1,
            publishDate: 1,
            externalUrl: 1,
            internalUrl: 1,
            targetExamName: 1,
            targetStateName: 1,
        },
    });
}

export async function listNews(filters: {
    q?: string;
    category?: string;
    page?: number;
    pageSize?: number;
}): Promise<Paginated<NewsPostDoc>> {
    const filter: FilterQuery<NewsPostDoc> = { ...editorialPublishedFilter('publishDate'), ...EXCLUDE_DEMO_NEWS };
    if (filters.q) {
        const rx = new RegExp(escapeRegex(filters.q), 'i');
        filter.$or = [{ title: rx }, { summary: rx }, { targetExamName: rx }, { targetStateName: rx }];
    }
    if (filters.category) filter.category = filters.category;

    return paginate<NewsPostDoc>(NewsPost, {
        filter,
        page: filters.page,
        pageSize: filters.pageSize,
        sort: { publishDate: -1 },
        // The exact demo exclusion runs before paging/projection. List cards do
        // not need full notice bodies, audit fields or referenced database IDs.
        projection: {title:1,slug:1,summary:1,category:1,badge:1,publishDate:1,expiryDate:1,externalUrl:1,internalUrl:1,targetExamName:1,targetStateName:1},
    });
}

export async function getNewsBySlug(slug: string): Promise<NewsPostDoc | null> {
    return findOneLean<NewsPostDoc>(NewsPost, { slug, ...editorialPublishedFilter('publishDate'), ...EXCLUDE_DEMO_NEWS });
}

/** Published news snippets matching the assistant's retrieval keywords. */
export async function searchNewsPassages(
    keywords: string[],
    limit = 3,
): Promise<Pick<NewsPostDoc, 'title' | 'slug' | 'summary' | 'contentHtml' | 'category' | 'publishDate'>[]> {
    if (keywords.length === 0) return [];
    const rx = new RegExp(keywords.map(escapeRegex).join('|'), 'i');
    return findLean<NewsPostDoc>(
        NewsPost,
        {
            ...editorialPublishedFilter('publishDate'),
            ...EXCLUDE_DEMO_NEWS,
            $or: [{ title: rx }, { summary: rx }, { contentHtml: rx }],
        },
        {
            sort: { publishDate: -1 },
            limit,
            projection: { title: 1, slug: 1, summary: 1, contentHtml: 1, category: 1, publishDate: 1 },
        },
    );
}

/** Indexable news slugs for the sitemap, most recently updated first. */
export async function listNewsSitemapSlugs(limit: number): Promise<SlugRow[]> {
    return listSlugRows<NewsPostDoc>(NewsPost, { ...SITEMAP_FILTER, ...editorialPublishedFilter('publishDate'), ...EXCLUDE_DEMO_NEWS }, { limit });
}

/* -------------------------------- resources ------------------------------ */

// A single negated conjunction excludes only the precise seeded CAT 2026 row.
// Apply it in the existing query so counts, pagination and limits stay correct.
function publicResourceFilter(): FilterQuery<ResourceDoc> {
    return { ...PUBLISHED, $nor: [{ ...CAT_2026_SAMPLE_PAPER }, ...DEMO_RESOURCE_FINGERPRINTS] };
}

// The detail sidebar only needs links. Keep the original top-six ordering
// and let the caller exclude the current resource after the limit.
export function listResourceLinks(type: string) {
    return findLean<ResourceDoc>(Resource, { ...publicResourceFilter(), type }, {
        sort: { isFeatured: -1, publishedAt: -1 },
        limit: 6,
        projection: { slug: 1, title: 1 },
    });
}

export async function listResources(filters: {
    q?: string;
    type?: string;
    examId?: string;
    year?: number;
    page?: number;
    pageSize?: number;
}): Promise<Paginated<ResourceDoc>> {
    const filter: FilterQuery<ResourceDoc> = { ...publicResourceFilter(), isDeleted: { $ne: true } };
    if (filters.q) {
        const rx = new RegExp(escapeRegex(filters.q), 'i');
        // Keyword discovery includes recorded metadata only, never gated material bodies.
        filter.$or = [{ title: rx }, { description: rx }, { relatedExamName: rx }, { subject: rx }];
    }
    if (filters.type) filter.type = filters.type;
    if (filters.examId) filter.relatedExam = filters.examId;
    if (filters.year) filter.year = filters.year;

    return paginate<ResourceDoc>(Resource, {
        filter,
        page: filters.page,
        pageSize: filters.pageSize,
        sort: { isFeatured: -1, publishedAt: -1 },
        projection: {
            title: 1, slug: 1, type: 1, relatedExamName: 1, year: 1, description: 1,
            isFree: 1, requiresLogin: 1, durationMinutes: 1, questionCount: 1, publishedAt: 1,
            officialReference: 1, status: 1, isDeleted: 1,
        },
    });
}

export async function getResourceBySlug(slug: string): Promise<ResourceDoc | null> {
    return findOneLean<ResourceDoc>(Resource, { ...publicResourceFilter(), slug, isDeleted: { $ne: true }, $expr: { $eq: ['$status', 'published'] } });
}

/** Published guides, papers and preparation resources matching AI retrieval keywords. */
export async function searchResourcePassages(
    keywords: string[],
    limit = 3,
): Promise<
    Pick<
        ResourceDoc,
        | 'title'
        | 'slug'
        | 'type'
        | 'description'
        | 'contentHtml'
        | 'relatedExamName'
        | 'year'
        | 'subject'
        | 'isFree'
        | 'price'
    >[]
> {
    if (keywords.length === 0) return [];
    const rx = new RegExp(keywords.map(escapeRegex).join('|'), 'i');
    return findLean<ResourceDoc>(
        Resource,
        {
            ...publicResourceFilter(),
            isDeleted: false,
            // AI retrieval may read the body; only explicitly public free material qualifies.
            isFree: true,
            requiresLogin: false,
            // Any marker, even explicit null or malformed data, is not ordinary material.
            officialReference: { $exists: false },
            $expr: { $and: [{ $eq: ['$isFree', true] }, { $eq: ['$requiresLogin', false] }] },
            $or: [{ title: rx }, { description: rx }, { contentHtml: rx }, { relatedExamName: rx }, { subject: rx }],
        },
        {
            sort: { isFeatured: -1, publishedAt: -1 },
            limit,
            projection: {
                title: 1,
                slug: 1,
                type: 1,
                description: 1,
                contentHtml: 1,
                relatedExamName: 1,
                year: 1,
                subject: 1,
                isFree: 1,
                price: 1,
            },
        },
    );
}

export async function listResourcesForExam(
    examId: string,
    type: string,
    limit = 12,
): Promise<ResourceDoc[]> {
    return findLean<ResourceDoc>(
        Resource,
        { ...publicResourceFilter(), relatedExam: examId, type },
        {
            sort: { year: -1 }, limit,
            // publicResourceFilter excludes the exact sample before projection.
            projection: { slug: 1, title: 1, year: 1, fileSizeKb: 1, questionCount: 1, durationMinutes: 1 },
        },
    );
}

/**
 * Resource slugs for the sitemap. The `type` comes along because each resource
 * type is published under its own listing prefix.
 */
export async function listResourceSitemapSlugs(
    limit: number,
    options: { type?: string; excludeTypes?: string[] } = {},
): Promise<(SlugRow & { type?: string })[]> {
    await connectToDatabase();
    const filter: FilterQuery<ResourceDoc> = { ...publicResourceFilter(), ...SITEMAP_FILTER };
    if (options.type) filter.type = options.type;
    if (options.excludeTypes?.length) filter.type = { $nin: options.excludeTypes };

    const rows = (await Resource.find(filter)
        .select({ slug: 1, updatedAt: 1, type: 1 })
        .sort({ updatedAt: -1 })
        .limit(limit)
        .lean()
        .exec()) as (SlugRow & { type?: string })[];
    return rows.filter((row) => Boolean(row?.slug));
}

/* ---------------------------------- FAQs --------------------------------- */

export async function listFaqs(scope: string, entityId?: string, limit = 20): Promise<FaqDoc[]> {
    const filter: FilterQuery<FaqDoc> = { scope, status: 'active' };
    if (entityId) filter.entityId = entityId;
    return findLean<FaqDoc>(FAQ, filter, { sort: { displayOrder: 1 }, limit });
}

/**
 * FAQ entries matching any of the given keywords, in natural collection order.
 * Used to ground AI answers in vetted answers we already publish.
 */
export async function searchFaqPassages(
    keywords: string[],
    limit = 3,
): Promise<Pick<FaqDoc, 'question' | 'answerHtml'>[]> {
    if (keywords.length === 0) return [];
    const rx = new RegExp(keywords.map(escapeRegex).join('|'), 'i');
    const rows = await findLean<FaqDoc>(
        FAQ,
        { status: 'active', $or: [{ question: rx }, { answerHtml: rx }] },
        { projection: { question: 1, answerHtml: 1, scope: 1 }, limit },
    );
    return rows.map((row) => ({ question: row.question, answerHtml: row.answerHtml }));
}

/* --------------------------------- reviews ------------------------------- */

/** One predicate for public rows, pagination counts and rating calculations. */
function publicApprovedReviewFilter(minRating = 1): FilterQuery<ReviewDoc> {
    return {
        moderationStatus: 'approved',
        isDeleted: { $ne: true },
        $nor: demoReviewExclusions(),
        'ratings.overall': { $type: 'number', $gte: Math.max(1, minRating), $lte: 5 },
        // Query $type can match an array containing a number; expression
        // $isNumber admits only a scalar and protects $round/$avg aggregates.
        $expr: { $isNumber: '$ratings.overall' },
    };
}

/** A bounded equality join on the college's indexed _id, with only one
 * matching published identity and no private college document fields. Applies
 * to global lists and their counts before any page limit. Missing, draft,
 * archived, or deleted institutions fail closed. */
function publicReviewCollegeJoin(): PipelineStage[] {
    return [
        { $lookup: {
            from: College.collection.name, localField: 'college', foreignField: '_id', as: 'publicCollege',
            pipeline: [
                { $match: { status: 'published', isDeleted: { $ne: true } } },
                { $project: { _id: 1, name: 1, slug: 1 } },
                { $limit: 1 },
            ],
        } },
        { $match: { 'publicCollege.0': { $exists: true } } },
        { $set: {
            collegeName: { $arrayElemAt: ['$publicCollege.name', 0] },
            collegeSlug: { $arrayElemAt: ['$publicCollege.slug', 0] },
        } },
        { $unset: 'publicCollege' },
    ];
}

// Explicit positive projection for every public review read. Private
// identifiers, moderation notes and unsupported historical flags stay in CRM.
export const REVIEW_CARD_PROJECTION = {
    collegeName: 1,
    collegeSlug: 1,
    authorName: 1,
    isAnonymous: 1,
    courseName: 1,
    passingYear: 1,
    title: 1,
    reviewText: 1,
    pros: 1,
    cons: 1,
    'ratings.overall': 1,
    'ratings.placement': 1,
    'ratings.faculty': 1,
    'ratings.infrastructure': 1,
    'ratings.campusLife': 1,
    'ratings.valueForMoney': 1,
    isFeatured: 1,
    createdAt: 1,
} as const;

async function publicReviewCollegeIdentity(collegeId: string) {
    if (!/^[a-f0-9]{24}$/i.test(collegeId)) return null;
    return findOneLean<CollegeDoc>(College, { _id: collegeId, status: 'published', isDeleted: { $ne: true } },
        { projection: { _id: 1, name: 1, slug: 1 } });
}

export async function listCollegeReviewPreviews(collegeId: string): Promise<PublicReview[]> {
    const identity = await publicReviewCollegeIdentity(collegeId);
    if (!identity) return [];
    const rows = await findLean<ReviewDoc>(Review, { ...publicApprovedReviewFilter(), college: collegeId }, {
        sort: { createdAt: -1 }, limit: 3, projection: REVIEW_CARD_PROJECTION,
    });
    return rows.map(row => publicReviewView({ ...row, collegeName: identity.name, collegeSlug: identity.slug }));
}

export async function listCollegeReviews(
    collegeId: string,
    args: { page?: number; pageSize?: number; sort?: string } = {},
): Promise<Paginated<PublicReview>> {
    const page = boundedReviewLimit(args.page, 1, 1000);
    const pageSize = boundedReviewLimit(args.pageSize, 10, 100);
    const identity = await publicReviewCollegeIdentity(collegeId);
    if (!identity) return { items: [], page, pageSize, total: 0, totalPages: 1, hasNext: false, hasPrev: page > 1 };
    const result = await paginate<ReviewDoc>(Review, {
        filter: { ...publicApprovedReviewFilter(), college: collegeId },
        page, pageSize,
        sort: args.sort === 'rating-high' ? { 'ratings.overall': -1, createdAt: -1, _id: -1 } : { createdAt: -1, _id: -1 },
        projection: REVIEW_CARD_PROJECTION,
    });
    return { ...result, items: result.items.map(row => publicReviewView({ ...row, collegeName: identity.name, collegeSlug: identity.slug })) };
}

export async function listRecentApprovedReviews(limit = 6): Promise<PublicReview[]> {
    return listHelpfulReviewCards(1, limit);
}

export interface ApprovedReviewFilters {
    collegeSlug?: string;
    minRating?: number;
    sort?: string;
    page?: number;
    pageSize?: number;
}

function boundedReviewLimit(value: number | undefined, fallback: number, max: number): number {
    return typeof value === 'number' && Number.isFinite(value) ? Math.max(1, Math.min(max, Math.floor(value))) : fallback;
}

/** Legacy caller name; no unverified helpful-vote ranking is exposed. The
 * equality lookup is limited to one college per review, and the card limit is
 * applied only after visibility. */
export async function listHelpfulReviewCards(minRating: number, limit: number): Promise<PublicReview[]> {
    const rows = await aggregateLean<ReviewDoc>(Review, [
        { $match: publicApprovedReviewFilter(minRating || 1) },
        { $sort: { createdAt: -1, _id: -1 } },
        { $project: { ...REVIEW_CARD_PROJECTION, college: 1 } },
        ...publicReviewCollegeJoin(),
        { $limit: boundedReviewLimit(limit, 6, 100) },
        { $project: REVIEW_CARD_PROJECTION },
    ]);
    return rows.map(publicReviewView);
}

/** Global pagination uses a single bounded facet so total and rows share the
 * current published-college predicate. Filtered requests first resolve the
 * indexed canonical college slug, never trust denormalized legacy slugs. */
export async function listApprovedReviews(
    filters: ApprovedReviewFilters = {},
): Promise<Paginated<PublicReview>> {
    const page = boundedReviewLimit(filters.page, 1, 1000);
    const pageSize = boundedReviewLimit(filters.pageSize, 10, 100);
    const filter = publicApprovedReviewFilter(filters.minRating || 1);
    if (filters.collegeSlug) {
        const identity = await findOneLean<CollegeDoc>(College, { slug: filters.collegeSlug, status: 'published', isDeleted: { $ne: true } }, { projection: { _id: 1 } });
        if (!identity) return { items: [], total: 0, page, pageSize, totalPages: 1, hasNext: false, hasPrev: page > 1 };
        filter.college = identity._id;
    }
    const sort: Record<string, 1 | -1> = filters.sort === 'rating-high'
        ? { 'ratings.overall': -1, createdAt: -1, _id: -1 } : { createdAt: -1, _id: -1 };
    const rows = await aggregateLean<{ items: ReviewDoc[]; totals: { count: number }[] }>(Review, [
        { $match: filter },
        { $project: { ...REVIEW_CARD_PROJECTION, college: 1 } },
        ...publicReviewCollegeJoin(),
        { $facet: {
            items: [{ $sort: sort }, { $skip: (page - 1) * pageSize }, { $limit: pageSize }, { $project: REVIEW_CARD_PROJECTION }],
            totals: [{ $count: 'count' }],
        } },
    ]);
    const result = rows[0];
    const total = result?.totals[0]?.count ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    return { items: (result?.items ?? []).map(publicReviewView), total, page, pageSize, totalPages, hasNext: page < totalPages, hasPrev: page > 1 };
}

export interface ApprovedReviewAggregate {
    total: number;
    average: number;
    distribution: { rating: number; count: number }[];
}

/** Totals, mean rating and 1–5 star distribution over all approved reviews. */
export async function aggregateApprovedReviews(): Promise<ApprovedReviewAggregate> {
    const rows = await aggregateLean<{ _id: number; count: number; sum: number }>(Review, [
        { $match: publicApprovedReviewFilter() },
        { $project: { college: 1, 'ratings.overall': 1 } },
        ...publicReviewCollegeJoin(),
        {
            $group: {
                _id: { $round: ['$ratings.overall', 0] },
                count: { $sum: 1 },
                sum: { $sum: '$ratings.overall' },
            },
        },
    ]);

    const total = rows.reduce((sum, row) => sum + row.count, 0);
    const ratingSum = rows.reduce((sum, row) => sum + row.sum, 0);

    return {
        total,
        average: total > 0 ? Number((ratingSum / total).toFixed(2)) : 0,
        distribution: [5, 4, 3, 2, 1].map((rating) => ({
            rating,
            count: rows.find((row) => row._id === rating)?.count ?? 0,
        })),
    };
}

/* --------------------------- review moderation --------------------------- */

/** A review with everything the moderation flow needs (no PII projection games). */
export async function findReviewById(id: string): Promise<ReviewDoc | null> {
    return findOneLean<ReviewDoc>(Review, { _id: id } as FilterQuery<ReviewDoc>);
}

/** Rolling duplicate read under the identity lease. Fail closed on DB
 * errors rather than converting a failed read into a missing review. */
export async function findRecentReviewByIdentity(
    collegeId: string, email: string, since: Date, userId?: string,
): Promise<Pick<ReviewDoc, '_id'> | null> {
    await connectToDatabase();
    // Signed submissions belong to their live account. Unverified guest email
    // claims are scoped to guest rows only and cannot block/probe an account.
    const identity = userId ? { user: userId } : { user: null, email: email.trim().toLowerCase() };
    return Review.findOne({
        college: collegeId, isDeleted: { $ne: true }, createdAt: { $gte: since }, ...identity,
    }).select('_id').lean<Pick<ReviewDoc, '_id'>>().exec();
}

export async function createReview(values: Record<string, unknown>): Promise<string> {
    await connectToDatabase();
    const created = await Review.create(values);
    return String(created._id);
}

/**
 * Applies moderation fields. Keys passed as `undefined` are unset rather than
 * ignored, so clearing a moderation note actually clears it.
 */
export async function updateReviewModeration(
    id: string,
    values: Record<string, unknown>,
    expected: { status: ReviewDoc['moderationStatus']; updatedAt?: Date },
): Promise<boolean> {
    await connectToDatabase();

    const set: Record<string, unknown> = {};
    const unset: Record<string, ''> = {};
    for (const [key, value] of Object.entries(values)) {
        if (value === undefined) unset[key] = '';
        else set[key] = value;
    }

    const result = await Review.updateOne({ _id: id, isDeleted: { $ne: true }, moderationStatus: expected.status, updatedAt: expected.updatedAt ?? { $exists: false } }, {
        ...(Object.keys(set).length > 0 ? { $set: set } : {}),
        ...(Object.keys(unset).length > 0 ? { $unset: unset } : {}),
    }).exec();
    return result.matchedCount === 1;
}

/** Only approved reviews can collect helpful votes. */
export async function incrementReviewHelpful(id: string): Promise<void> {
    await connectToDatabase();
    await Review.updateOne(
        { ...publicApprovedReviewFilter(), _id: id },
        { $inc: { helpfulCount: 1 } },
    ).exec();
}

export interface CollegeRatingStats {
    overall: number;
    placement: number;
    faculty: number;
    infrastructure: number;
    campusLife: number;
    valueForMoney: number;
    count: number;
}

/**
 * Per-criterion averages over a college's approved reviews.
 * Returns `null` when the college has no approved reviews, so the caller can
 * decide what to write instead of guessing from a zeroed row.
 */
export async function aggregateCollegeRating(
    collegeId: string,
): Promise<CollegeRatingStats | null> {
    await connectToDatabase();

    const average = (criterion: string) => {
        const value = '$ratings.' + criterion;
        return { $avg: { $cond: [{ $and: [{ $isNumber: value }, { $gte: [value, 1] }, { $lte: [value, 5] }] }, value, null] } };
    };
    const rows = await Review.aggregate<{ _id: null } & CollegeRatingStats>([
        { $match: { ...publicApprovedReviewFilter(), college: new Types.ObjectId(collegeId) } },
        {
            $group: {
                _id: null,
                overall: { $avg: '$ratings.overall' },
                placement: average('placement'),
                faculty: average('faculty'),
                infrastructure: average('infrastructure'),
                campusLife: average('campusLife'),
                valueForMoney: average('valueForMoney'),
                count: { $sum: 1 },
            },
        },
    ]).exec();

    const row = rows[0];
    if (!row) return null;
    const { _id, ...rating } = row;
    // Missing sub-ratings stay an internal zero sentinel, not a displayed score.
    return { ...rating, placement: rating.placement ?? 0, faculty: rating.faculty ?? 0,
        infrastructure: rating.infrastructure ?? 0, campusLife: rating.campusLife ?? 0,
        valueForMoney: rating.valueForMoney ?? 0 };
}

/** Public shortlist review counts and means from the approved non-demo set,
 * never the potentially stale denormalized college rating. One bounded batch. */
export async function aggregateComparisonReviewRatings(collegeIds:string[]):Promise<{_id:Types.ObjectId;count:number;average:number}[]> {
    return aggregatePublicReviewRatings(collegeIds, 4);
}

/** Directory page-only public aggregate, never one read per card. */
export async function aggregateDirectoryReviewRatings(collegeIds: string[]): Promise<{_id:Types.ObjectId;count:number;average:number}[]> {
    return aggregatePublicReviewRatings(collegeIds, 24);
}

async function aggregatePublicReviewRatings(collegeIds: string[], max: number): Promise<{_id:Types.ObjectId;count:number;average:number}[]> {
    const ids=[...new Set(collegeIds.slice(0,max).filter(id=>/^[a-f0-9]{24}$/i.test(id)))].map(id=>new Types.ObjectId(id));
    if(!ids.length)return [];
    return aggregateLean<{_id:Types.ObjectId;count:number;average:number}>(Review,[
        {$match:{...publicApprovedReviewFilter(),college:{$in:ids}}},
        {$project:{college:1,'ratings.overall':1}},
        ...publicReviewCollegeJoin(),
        {$group:{_id:'$college',count:{$sum:1},average:{$avg:'$ratings.overall'}}},
    ]);
}

/** Colleges that actually have approved reviews — used for the hub filter. */
export async function listReviewedColleges(
    limit = 40,
): Promise<{ slug: string; name: string; count: number }[]> {
    const rows = await aggregateLean<{ _id: string; name: string; count: number }>(Review, [
        { $match: publicApprovedReviewFilter() },
        { $project: { college: 1 } },
        ...publicReviewCollegeJoin(),
        { $group: { _id: '$collegeSlug', name: { $first: '$collegeName' }, count: { $sum: 1 } } },
        { $sort: { count: -1, name: 1 } },
        { $limit: Math.min(limit, 100) },
    ]);

    return rows.map((row) => ({ slug: row._id, name: row.name, count: row.count }));
}

/* ------------------------- admin counts & recency ------------------------ */

export async function countArticles(filter: FilterQuery<ArticleDoc> = {}): Promise<number> {
    return countDocs<ArticleDoc>(Article, filter);
}

export async function countNews(filter: FilterQuery<NewsPostDoc> = {}): Promise<number> {
    return countDocs<NewsPostDoc>(NewsPost, filter);
}

export async function countResources(filter: FilterQuery<ResourceDoc> = {}): Promise<number> {
    return countDocs<ResourceDoc>(Resource, filter);
}

export async function countReviews(filter: FilterQuery<ReviewDoc> = {}): Promise<number> {
    return countDocs<ReviewDoc>(Review, filter);
}

/** Articles awaiting editorial action — powers the admin sidebar badge. */
export async function countDraftArticles(): Promise<number> {
    return countDocs<ArticleDoc>(Article, { status: { $in: ['draft', 'in_review'] } });
}

export async function countPendingReviews(): Promise<number> {
    return countDocs<ReviewDoc>(Review, { moderationStatus: 'pending' });
}

export async function listRecentlyUpdatedArticles(limit = 5): Promise<ArticleDoc[]> {
    return findLean<ArticleDoc>(
        Article,
        {},
        {
            sort: { updatedAt: -1 },
            limit,
            projection: { title: 1, slug: 1, status: 1, updatedAt: 1 },
        },
    );
}
