import 'server-only';
import { listArticles, listNews } from '@/db/repositories/content.repository';
import { toPlain } from '@/db/repositories/base.repository';
import { cachePublicFirstPage, CACHE_TAGS, CACHE_TTL } from '@/lib/cache';

export const searchArticles = cachePublicFirstPage(
    async (filters: Parameters<typeof listArticles>[0]) => toPlain(await listArticles(filters)),
    'article-search',
    { tags: [CACHE_TAGS.articles], revalidate: CACHE_TTL.medium, firstPage: { page: 1, pageSize: 12 }, defaultSort: 'latest' },
);

export const searchNews = cachePublicFirstPage(
    async (filters: Parameters<typeof listNews>[0]) => toPlain(await listNews(filters)),
    'news-search',
    { tags: [CACHE_TAGS.news], revalidate: CACHE_TTL.short, firstPage: { page: 1, pageSize: 15 } },
);
