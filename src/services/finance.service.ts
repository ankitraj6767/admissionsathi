import 'server-only';
import { cache } from 'react';
import {
    createLoanCalculation,
    getLoanProviderBySlug,
    getScholarshipBySlug,
    listFeaturedScholarshipRows,
    listLoanCalculationsForUser,
    listProductsForProvider,
    listPublishedLoanProviders,
    listPublishedScholarships,
    listRelatedScholarships,
    listScholarshipsForState,
    paginateScholarships,
} from '@/db/repositories/finance.repository';
import { findCourseIdBySlug } from '@/db/repositories/course.repository';
import { getStateBySlug } from '@/db/repositories/geo.repository';
import { normalizeScholarshipQuery, scholarshipDeadlineConditions, type ScholarshipSearchParams } from '@/lib/scholarship-directory-query';
import { publicScholarshipFilter, sourceOnlyScholarshipIdentities } from '@/lib/scholarship-catalogue';
import { toPlain } from '@/db/repositories/base.repository';
import { isDemoLoanProvider, isDemoLoanProduct } from '@/lib/finance/catalogue-trust';
import { escapeRegex } from '@/lib/utils';
import { CACHE_TAGS, CACHE_TTL, cached } from '@/lib/cache';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';
import type { ScholarshipDoc } from '@/db/models/finance.model';
import type { EmiResult } from '@/lib/finance/emi';
import type { Paginated } from '@/types/common';

/* --------------------------------- loans --------------------------------- */

export const listLoanProviders = cached(
    async () => toPlain((await listPublishedLoanProviders(40)).filter(provider => !isDemoLoanProvider(provider))),
    ['loan-providers-trusted-v2'],
    { tags: [CACHE_TAGS.loanProviders], revalidate: CACHE_TTL.long },
);

const loadLoanProvider = cached(async (slug: string) => {
    const provider = await getLoanProviderBySlug(slug);
    if (!provider || isDemoLoanProvider(provider)) return null;
    const products = await listProductsForProvider(provider._id, 10);
    return toPlain({ provider, products: products.filter(product => !isDemoLoanProduct(product)) });
}, ['loan-provider-detail-trusted-v2'], {
    tags: [CACHE_TAGS.loanProviders], revalidate: CACHE_TTL.medium,
});

export const getLoanProvider = cache(async (slug: string) => loadLoanProvider(slug));

export async function saveLoanCalculation(input: {
    userId: string;
    courseFee?: number;
    loanAmount: number;
    interestRate: number;
    tenureMonths: number;
    moratoriumMonths: number;
    processingFeePercent?: number;
    result: EmiResult;
}): Promise<string> {
    if (!/^[a-f0-9]{24}$/i.test(input.userId)) throw new Error('Calculation account unavailable.');
    return createLoanCalculation({
        user: input.userId,
        courseFee: input.courseFee,
        loanAmount: input.loanAmount,
        interestRate: input.interestRate,
        tenureMonths: input.tenureMonths,
        moratoriumMonths: input.moratoriumMonths,
        processingFeePercent: input.processingFeePercent,
        emi: input.result.emi,
        totalInterest: input.result.totalInterest,
        totalRepayment: input.result.totalRepayment,
    });
}

export async function listUserLoanCalculations(userId: string, limit = 20) {
    return toPlain(await listLoanCalculationsForUser(userId, limit));
}

/* ------------------------------ scholarships ----------------------------- */

export type { ScholarshipSearchParams } from '@/lib/scholarship-directory-query';

export type ScholarshipSearchResult = Paginated<ScholarshipDoc> & { unresolved: string[] };

export async function searchScholarships(
    input: ScholarshipSearchParams,
    resolvedCourseId?: string,
): Promise<ScholarshipSearchResult> {
    const {params, invalid, benefits, page} = normalizeScholarshipQuery(input);
    const empty = (unresolved: string[]): ScholarshipSearchResult => ({
        items: [], total: 0, page, pageSize: 12, totalPages: 1, hasNext: false, hasPrev: page > 1, unresolved,
    });
    if (invalid.length) return empty(invalid);
    const [courseId, state] = await Promise.all([
        params.course ? resolvedCourseId ?? findCourseIdBySlug(params.course) : null,
        params.state ? getStateBySlug(params.state) : null,
    ]);
    if (params.course && !courseId || params.state && !state) {
        return empty([...(params.course && !courseId ? ['course'] : []), ...(params.state && !state ? ['state'] : [])]);
    }
    const filter: Record<string, unknown> = {...publicScholarshipFilter()};
    if (params.q) {
        const rx = new RegExp(escapeRegex(params.q), 'i');
        filter.$or = [{ name: rx }, { provider: rx }];
    }
    if (params.provider) filter.providerType = params.provider;
    if (params.level) filter.targetLevels = params.level;
    if (params.category) filter.targetCategories = params.category;
    if (benefits.length) filter.benefitType = {$in:benefits};
    if (courseId) filter.targetCourses = courseId;
    if (state) filter.targetStates = state._id;
    const dateConditions = scholarshipDeadlineConditions(params,new Date());
    // Source-only AICTE references deliberately do not match raw legacy
    // eligibility or date fields; direct access and the official finder remain.
    if (params.level || params.category || benefits.length || courseId || state || dateConditions.length) {
        filter.$and = [...dateConditions, {$nor:sourceOnlyScholarshipIdentities}];
    }
    const sort: Record<string, 1 | -1> =
        params.sort === 'deadline'
            ? { applicationDeadline: 1, _id: 1 }
            : params.sort === 'amount'
                ? { amountMax: -1, _id: 1 }
                : { isFeatured: -1, applicationDeadline: 1, _id: 1 };
    return {...toPlain(await paginateScholarships({filter,page,pageSize:12,sort})),unresolved:[]};
}

const loadScholarship = cached(async (slug: string) => {
    const scholarship = await getScholarshipBySlug(slug);
    if (!scholarship) return null;

    const related = await listRelatedScholarships(
        scholarship._id,
        scholarship.providerType,
        5,
    );

    return toPlain({ scholarship, related });
}, ['scholarship-detail-public-integrity-v2'], {
    tags: [CACHE_TAGS.scholarships], revalidate: CACHE_TTL.medium,
});

export const getScholarship = cache(async (slug: string) => loadScholarship(slug));

export const listFeaturedScholarships = cached(
    async () => toPlain(await listFeaturedScholarshipRows(8)),
    ['featured-scholarships'],
    { tags: [CACHE_TAGS.scholarships], revalidate: CACHE_TTL.long },
);

/**
 * Bounded public examples, not personalised eligibility. If the college state
 * is known, keep its recorded state targeting (or an empty targeting list)
 * rather than falling back to unrelated states just to fill the page.
 */
export async function listScholarshipsForCollege(
    stateId?: string,
    limit = 8,
): Promise<{ status: 'ready' | 'unavailable'; scope: 'state' | 'general'; items: ScholarshipDoc[] }> {
    const scoped = typeof stateId === 'string' && /^[a-f0-9]{24}$/i.test(stateId);
    const scope = scoped ? 'state' : 'general';
    try {
        const rows = await withHealthyReads(() => scoped
            ? listScholarshipsForState(stateId, limit)
            : listPublishedScholarships(limit));
        return { status: 'ready', scope, items: toPlain(rows) };
    } catch (error) {
        if (!(error instanceof UncacheableRead)) throw error;
        return { status: 'unavailable', scope, items: [] };
    }
}
