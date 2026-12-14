import 'server-only';
import { revalidatePath, updateTag } from 'next/cache';
import { after } from 'next/server';
import { logger } from './logger';

const sitemapInputs = new Set([
    'colleges', 'courses', 'course-categories', 'exams', 'predictors', 'articles',
    'news', 'resources', 'scholarships', 'loan-providers', 'counsellors', 'geo', 'pages',
]);

export function invalidateTag(tag: string): void {
    invalidateTags([tag]);
}

/**
 * Used only by Server Actions. Expire the data before evicting the rendered
 * document so the next CDN fill cannot use stale-while-revalidate data.
 * Only remove this application's tagged public responses, never the whole CDN.
 */
export function invalidateTags(tags: string[]): void {
    const unique = [...new Set(tags)];
    unique.forEach((tag) => updateTag(tag));
    if (process.env.VERCEL !== '1') return;
    const content = unique.filter((tag) => tag !== 'admin-counts' && tag !== 'link-health');
    if (content.length === 0) return;
    if (content.some((tag) => sitemapInputs.has(tag))) content.push('sitemaps');
    after(async () => {
        try {
            const { dangerouslyDeleteByTag } = await import('@vercel/functions');
            await dangerouslyDeleteByTag(content.map((tag) => 'as-public-' + tag));
        } catch {
            // The database change succeeded. TTLs bound staleness on purge failure.
            logger.warn('cdn.public_refresh_failed', { tags: content });
        }
    });
}

export function invalidatePaths(paths: string[]): void {
    paths.forEach((path) => revalidatePath(path));
}
