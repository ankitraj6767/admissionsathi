import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Next's v4 manifest describes durable prerenders and fallback generation. */
export function findIsrRoutes(manifest) {
    if (!manifest || manifest.version !== 4 ||
        !isTable(manifest.routes) || !isTable(manifest.dynamicRoutes)) {
        throw new Error('Unrecognized Next.js prerender manifest; review the no-ISR build gate.');
    }

    const routes = [];
    for (const [pathname, entry] of Object.entries(manifest.routes)) {
        if (entry?.initialRevalidateSeconds !== false || entry?.renderingMode === 'PARTIALLY_STATIC' ||
            entry?.experimentalPPR === true) {
            routes.push(pathname + ' (revalidating or partial prerender)');
        }
    }
    for (const [pathname, entry] of Object.entries(manifest.dynamicRoutes)) {
        if (entry?.fallback !== false || typeof entry?.fallbackRevalidate === 'number' ||
            entry?.renderingMode === 'PARTIALLY_STATIC' || entry?.experimentalPPR === true) {
            routes.push(pathname + ' (on-demand fallback, revalidation, or partial prerender)');
        }
    }
    return routes.sort();
}

export function verifyStaticCatalog(manifest) {
    const required = ['/', '/colleges', '/courses', '/exams', '/articles', '/book-counselling',
        '/resources', '/previous-year-papers', '/scholarships', '/manifest.webmanifest', '/sitemaps/colleges.xml', '/sitemaps/courses.xml', '/sitemaps/exams.xml'];
    const sources = new Set(Object.values(manifest.routes).map(entry => entry.srcRoute));
    const missing = required.filter(path => !Object.hasOwn(manifest.routes, path));
    for (const pattern of ['/directory-view/[id]', '/colleges/[slug]', '/colleges/[slug]/fees', '/colleges/course/[slug]',
        '/courses/[slug]', '/courses/[slug]/admission', '/courses/[slug]/fees', '/exams/[slug]', '/exams/[slug]/[section]']) {
        if (!sources.has(pattern)) missing.push(pattern);
    }
    if (missing.length) throw new Error('Missing prebuilt public routes: ' + missing.join(', '));
}

function isTable(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    const filename = process.argv[2] ?? '.next/prerender-manifest.json';
    const manifest = JSON.parse(readFileSync(filename, 'utf8'));
    const routes = findIsrRoutes(manifest);
    if (routes.length) {
        console.error('Durable ISR is disabled, but this build can revalidate or generate these routes:');
        for (const route of routes) console.error('  ' + route);
        process.exitCode = 1;
    } else {
        if (process.env.VERCEL_ENV === 'production') {
            verifyStaticCatalog(manifest);
            const views = JSON.parse(readFileSync('.directory-views.json', 'utf8'));
            for (const id of views.keys()) {
                if (!manifest.routes['/directory-view/' + id]) throw new Error('Missing directory view ' + id);
            }
            console.log('Prebuilt directory views:', views.length);
        }
        console.log('Immutable routes:', Object.keys(manifest.routes).length);
        console.log('ISR build gate passed: no revalidating or on-demand prerendered routes.');
    }
}
