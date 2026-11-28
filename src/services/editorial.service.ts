import 'server-only';
import { isSeededDemoNews } from '@/config/demo-news';
import { listArticles, listNews } from '@/db/repositories/content.repository';
import { toPlain } from '@/db/repositories/base.repository';
import { cachePublicFirstPage, CACHE_TAGS, CACHE_TTL } from '@/lib/cache';

export const searchArticles = cachePublicFirstPage(
    async (filters: Parameters<typeof listArticles>[0]) => toPlain(await listArticles(filters)),
    'article-search',
    { tags: [CACHE_TAGS.articles], revalidate: CACHE_TTL.medium, firstPage: { page: 1, pageSize: 12 }, defaultSort: 'latest' },
);

const loadNews = cachePublicFirstPage(
    async (filters: Parameters<typeof listNews>[0]) => toPlain(await listNews(filters)),
    'news-search',
    { tags: [CACHE_TAGS.news], revalidate: CACHE_TTL.short, firstPage: { page: 1, pageSize: 15 } },
);

export async function searchNews(filters: Parameters<typeof listNews>[0]) {
    const result = await loadNews(filters);
    // An old first-page entry still has the full body, so hide proven demos
    // even while the normal cache turns over. Never assume off-page matches.
    const items = result.items.filter((item) => !isSeededDemoNews(item));
    if (items.length === result.items.length) return result;
    if (result.page === 1 && result.total === result.items.length) {
        return { ...result, items, total: items.length, totalPages: Math.max(1, Math.ceil(items.length / result.pageSize)) };
    }
    return { ...result, items };
}
