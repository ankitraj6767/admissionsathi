import 'server-only';
import { countLeads } from '@/db/repositories/lead.repository';
import { countPendingReviews, countDraftArticles } from '@/db/repositories/content.repository';
import { CACHE_TAGS, CACHE_TTL, cached } from '@/lib/cache';

const options = { tags: [CACHE_TAGS.adminCounts], revalidate: CACHE_TTL.short };

/**
 * These permission-gated platform counters are shared by sidebar and command
 * centre. Identical cache keys/in-flight loads avoid repeating the same cold
 * count on a dashboard visit. Only successful numeric aggregates are cached;
 * no identities, roles or individual private rows enter these loaders. Each
 * consumer must check its own live permission before starting any loader.
 */
export const getAdminNewLeadCount = cached(
    () => countLeads({ status: 'new', isDeleted: { $ne: true } }),
    ['admin-counter-new-leads-v1'], options,
);
export const getAdminPendingReviewCount = cached(
    countPendingReviews, ['admin-counter-pending-reviews-v1'], options,
);
export const getAdminDraftArticleCount = cached(
    countDraftArticles, ['admin-counter-draft-articles-v1'], options,
);
