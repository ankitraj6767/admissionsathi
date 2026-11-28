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
        console.log('ISR build gate passed: no revalidating or on-demand prerendered routes.');
    }
}
