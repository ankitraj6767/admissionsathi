import 'server-only';
import { isSeededDemoNews } from '@/config/demo-news';
import { listArticles, listNews, listPublishedArticleCategories } from '@/db/repositories/content.repository';
import { toPlain } from '@/db/repositories/base.repository';
import { cached, cachePublicFirstPage, CACHE_TAGS, CACHE_TTL } from '@/lib/cache';

export const searchArticles = cachePublicFirstPage(
    async (filters: Parameters<typeof listArticles>[0]) => toPlain(await listArticles(filters)),
    'article-search-v2-public-card-only',
    { tags: [CACHE_TAGS.articles], revalidate: CACHE_TTL.medium, firstPage: { page: 1, pageSize: 12 }, defaultSort: 'latest' },
);

export const getArticleCategoryOptions=cached(
    ()=>listPublishedArticleCategories(24),
    ['published-article-category-options-v1'],
    {tags:[CACHE_TAGS.articles],revalidate:CACHE_TTL.medium},
);

const loadNews = cachePublicFirstPage(
    async (filters: Parameters<typeof listNews>[0]) => toPlain(await listNews(filters)),
    'news-search-v2-public-card-only',
    { tags: [CACHE_TAGS.news], revalidate: CACHE_TTL.short, firstPage: { page: 1, pageSize: 15 } },
);

export async function searchNews(filters: Parameters<typeof listNews>[0]) {
    const result = await loadNews(filters);
    // The current v2 cache contains only public card projections. Preserve
    // defensive filtering if a legacy full row is supplied; the authoritative
    // exact demo predicate is applied by the repository before pagination.
    const items = result.items.filter((item) => !isSeededDemoNews(item));
    if (items.length === result.items.length) return result;
    if (result.page === 1 && result.total === result.items.length) {
        return { ...result, items, total: items.length, totalPages: Math.max(1, Math.ceil(items.length / result.pageSize)) };
    }
    return { ...result, items };
}
