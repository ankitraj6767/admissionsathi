import 'server-only';
import type { FilterQuery } from 'mongoose';
import { Exam, ExamDate, type ExamDateDoc, type ExamDoc } from '@/db/models/exam.model';
import { Course } from '@/db/models/course.model';
import { connectToDatabase } from '@/db/connect';
import { escapeRegex } from '@/lib/utils';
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

export const EXAM_CARD_PROJECTION = {
    name: 1,
    shortName: 1,
    slug: 1,
    conductingBody: 1,
    level: 1,
    category: 1,
    mode: 1,
    examYear: 1,
    registrationStart: 1,
    registrationEnd: 1,
    examDateFrom: 1,
    examDateTo: 1,
    resultDate: 1,
    admitCardDate: 1,
    counsellingStart: 1,
    officialWebsite: 1,
    scheduleSourceUrl: 1,
    scheduleSourceRetrievedAt: 1,
    scheduleSourceFingerprint: 1,
    logo: 1,
    acceptedByCollegeCount: 1,
    predictorEnabled: 1,
    isFeatured: 1,
} as const;

export interface ExamListFilters {
    q?: string;
    unresolvedFilters?: string[];
    category?: string;
    level?: string;
    mode?: string;
    year?: number;
    featured?: boolean;
    page?: number;
    pageSize?: number;
    sort?: string;
}

const EXAM_SORTS: Record<string, Record<string, 1 | -1>> = {
    default: { isFeatured: -1, displayOrder: 1, shortName: 1 },
    upcoming: { examDateFrom: 1 },
    popular: { viewCount: -1 },
    'name-asc': { shortName: 1 },
};

export async function listExams(filters: ExamListFilters): Promise<Paginated<ExamDoc>> {
    const empty=()=>({items:[],total:0,page:filters.page??1,pageSize:filters.pageSize??12,totalPages:1,hasNext:false,hasPrev:false});
    if(filters.unresolvedFilters?.length)return empty();
    const filter: FilterQuery<ExamDoc> = { ...PUBLISHED, isDeleted: { $ne: true } };
    if (filters.q) {
        const rx = new RegExp(escapeRegex(filters.q), 'i');
        filter.$or = [{ name: rx }, { shortName: rx }, { conductingBody: rx }];
    }
    if (filters.category) filter.category = filters.category;
    if (filters.level) filter.level = filters.level;
    if (filters.mode) filter.mode = filters.mode;
    if(filters.year!==undefined){
        if(!Number.isSafeInteger(filters.year)||filters.year<2000||filters.year>2100)return empty();
        filter.examYear=filters.year;
        filter.$expr={$isNumber:'$examYear'};
    }
    if (filters.featured) filter.isFeatured = true;

    return paginate<ExamDoc>(Exam, {
        filter,
        page: filters.page,
        pageSize: filters.pageSize,
        sort: EXAM_SORTS[filters.sort ?? 'default'] ?? EXAM_SORTS.default,
        projection: EXAM_CARD_PROJECTION,
    });
}

/** Bounded cycle options from actual visible exam rows, never inferred years. */
export async function listPublishedExamYears():Promise<number[]> {
    const rows=await aggregateLean<{_id:number}>(Exam,[
        {$match:{...PUBLISHED,isDeleted:{$ne:true},examYear:{$type:'number',$gte:2000,$lte:2100},$expr:{$isNumber:'$examYear'}}},
        {$group:{_id:'$examYear'}},
        {$sort:{_id:-1}},
        {$limit:24},
    ]);
    return rows.map(row=>row._id).filter(year=>Number.isSafeInteger(year)&&year>=2000&&year<=2100);
}

export async function getExamBySlug(slug: string, { populateRelatedCourses = true } = {}): Promise<ExamDoc | null> {
    return findOneLean<ExamDoc>(
        Exam,
        { slug, status: 'published' },
        { projection: { scheduleSourceNote: 0 }, populate: populateRelatedCourses ? { path: 'relatedCourses', model: Course, match: { status: 'published', isDeleted: { $ne: true } }, select: 'name slug level' } : undefined },
    );
}

export async function listExamDates(examId: string, examYear?: number): Promise<ExamDateDoc[]> {
    return findLean<ExamDateDoc>(
        ExamDate,
        { exam: examId, status: 'active', isDeleted: { $ne: true }, ...(examYear ? { examYear } : {}) },
        { sort: { startDate: 1, displayOrder: 1 }, limit: 60, projection: { sourceNote: 0 } },
    );
}

export async function listUpcomingExamDates(limit = 8): Promise<ExamDateDoc[]> {
    return findLean<ExamDateDoc>(
        ExamDate,
        { status: 'active', isDeleted: { $ne: true }, startDate: { $gte: new Date() } },
        { sort: { startDate: 1 }, limit },
    );
}

export async function listFeaturedExams(limit = 8): Promise<ExamDoc[]> {
    return findLean<ExamDoc>(
        Exam,
        { ...PUBLISHED, isFeatured: true },
        { sort: { displayOrder: 1 }, limit, projection: EXAM_CARD_PROJECTION },
    );
}

export async function examAutocomplete(term: string, limit = 6): Promise<ExamDoc[]> {
    const rx = new RegExp(escapeRegex(term), 'i');
    return findLean<ExamDoc>(
        Exam,
        { ...PUBLISHED, $or: [{ name: rx }, { shortName: rx }] },
        { sort: { isFeatured: -1 }, limit, projection: { name: 1, shortName: 1, slug: 1, category: 1, examYear: 1 } },
    );
}

export async function countPublishedExams(): Promise<number> {
    return countDocs(Exam, PUBLISHED);
}

/** Indexable exam slugs for the sitemap, most recently updated first. */
export async function listExamSitemapSlugs(limit: number): Promise<SlugRow[]> {
    return listSlugRows<ExamDoc>(Exam, SITEMAP_FILTER as FilterQuery<ExamDoc>, { limit });
}

/** Best-effort page-view counter. */
export async function incrementExamViewCount(id: string): Promise<void> {
    await connectToDatabase();
    // Page views are analytics, not edits to indexed content or sitemap lastmod.
    await Exam.updateOne({ _id: id }, { $inc: { viewCount: 1 } }, { timestamps: false }).exec();
}

/** Short name + slug pairs for the exam picker in a filter panel. */
export interface ExamOptionRow {
    shortName: string;
    slug: string;
}

/**
 * Published exams reduced to picker options.
 *
 * `sort` is explicit because the college filter panel lists them in the curated
 * display order while the course filter panel keeps the collection's own order.
 */
export async function listPublishedExamOptions(
    options: { limit?: number; sort?: Record<string, 1 | -1> } = {},
): Promise<ExamOptionRow[]> {
    const rows = await findLean<ExamDoc>(Exam, { ...PUBLISHED, isDeleted: { $ne: true } }, {
        sort: options.sort ?? { displayOrder: 1 },
        limit: options.limit ?? 20,
        projection: { shortName: 1, slug: 1 },
    });
    return rows.map((row) => ({ shortName: row.shortName, slug: row.slug }));
}

export interface ExamDirectoryRow {
    _id: unknown;
    shortName: string;
    slug: string;
    category?: string;
    acceptedByCollegeCount?: number;
}

/**
 * Published exams with the fields the `/colleges/exam` directory groups on.
 * Separate from `listPublishedExamOptions`, which is deliberately a two-field
 * projection for filter dropdowns.
 */
export async function listExamDirectoryRows(limit = 80): Promise<ExamDirectoryRow[]> {
    const rows = await findLean<ExamDoc>(Exam, PUBLISHED, {
        sort: { displayOrder: 1, shortName: 1 },
        limit,
        projection: { shortName: 1, slug: 1, category: 1, acceptedByCollegeCount: 1 },
    });
    return rows.map((row) => ({
        _id: row._id,
        shortName: row.shortName,
        slug: row.slug,
        category: row.category,
        acceptedByCollegeCount: row.acceptedByCollegeCount,
    }));
}

/** Resolves an exam slug to its id, for filter params that arrive as slugs. */
export async function findExamIdBySlug(slug: string): Promise<string | null> {
    const exam = await findOneLean<ExamDoc>(Exam, { slug, status: 'published', isDeleted: { $ne: true } }, { projection: { _id: 1 } });
    return exam ? String(exam._id) : null;
}

/** Exact public exam identity for a resource relation facet. Do not turn a
 * hidden, deleted or unresolved exam into an unfiltered material catalogue. */
export async function findResourceExamOptionBySlug(slug: string): Promise<(ExamOptionRow & { id:string }) | null> {
    const exam=await findOneLean<ExamDoc>(Exam,{slug,status:'published',isDeleted:{$ne:true}},{
        projection:{_id:1,slug:1,shortName:1},
    });
    return exam&&exam.slug===slug&&typeof exam.shortName==='string'&&exam.shortName.trim()&&exam._id?
        {id:String(exam._id),slug:exam.slug,shortName:exam.shortName}:null;
}

/** Denormalised name for a slug, for the CRM fields on a lead. */
export async function findExamNameBySlug(
    slug: string,
): Promise<Pick<ExamDoc, '_id' | 'name'> | null> {
    return findOneLean<ExamDoc>(Exam, { slug, ...PUBLISHED, isDeleted: { $ne: true } }, { projection: { name: 1 } });
}

export async function listExamsByIds(ids: string[]): Promise<ExamDoc[]> {
    if (!ids.length) return [];
    return findLean<ExamDoc>(Exam, { _id: { $in: ids }, ...PUBLISHED, isDeleted: { $ne: true } }, { projection: EXAM_CARD_PROJECTION, limit: 20 });
}

/** Current published linked exams in the editorial order specified on the
 * college. A draft/archived/deleted target is not public through its parent. */
export async function listExamLinksByIds(ids: string[]) {
    type ExamLink = Pick<ExamDoc, '_id' | 'name' | 'shortName' | 'slug'>;
    const byId = new Map<string, ExamLink>();
    // findLean caps each query at 500, even if a college has more references.
    for (let start = 0; start < ids.length; start += 500) {
        const batch = ids.slice(start, start + 500);
        const rows = await findLean<ExamDoc>(Exam, { _id: { $in: batch }, ...PUBLISHED, isDeleted: { $ne: true } }, {
            projection: { name: 1, shortName: 1, slug: 1 }, limit: batch.length,
        });
        for (const row of rows) byId.set(String(row._id), row);
    }
    return ids.flatMap((id) => {
        const row = byId.get(id);
        return row ? [{ id, name: row.name, shortName: row.shortName, slug: row.slug }] : [];
    });
}
