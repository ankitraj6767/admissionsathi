import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findIsrRoutes, verifyStaticCatalog } from './verify-no-isr.mjs';

test('immutable static output and fully request-time routes need no durable ISR writes', () => {
    assert.deepEqual(findIsrRoutes({
        version: 4,
        routes: { '/sitemap.xml': { initialRevalidateSeconds: false } },
        dynamicRoutes: { '/fixed/[slug]': { fallback: false } },
    }), []);
});

test('catches both first-hit generation and periodic or partial output regeneration', () => {
    assert.deepEqual(findIsrRoutes({
        version: 4,
        routes: {
            '/': { initialRevalidateSeconds: 300 },
            '/partial': { initialRevalidateSeconds: false, renderingMode: 'PARTIALLY_STATIC' },
            '/missing-policy': {},
        },
        dynamicRoutes: {
            '/college/[slug]': { fallback: null },
            '/exam/[slug]': { fallback: '/exam/[slug].html' },
            '/chunk/[slug]': { fallback: false, fallbackRevalidate: 60 },
        },
    }).map((route) => route.split(' ')[0]), [
        '/', '/chunk/[slug]', '/college/[slug]', '/exam/[slug]', '/missing-policy', '/partial',
    ]);
});

test('unexpected manifest structure fails closed', () => {
    for (const invalid of [null, { version: 5 }, { version: 4, routes: [], dynamicRoutes: {} }]) {
        assert.throws(() => findIsrRoutes(invalid), /Unrecognized Next\.js prerender manifest/);
    }
});

test('production must include actual catalog pages, even if the ISR policy passes', () => {
    const empty = { version: 4, routes: {}, dynamicRoutes: {} };
    assert.deepEqual(findIsrRoutes(empty), []);
    assert.throws(() => verifyStaticCatalog(empty), /Missing prebuilt public routes/);
});
