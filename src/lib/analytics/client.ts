'use client';

import { isSearchAnalyticsEvent, safeAnalyticsPath, safeAnalyticsReferrer, safeSearchAnalyticsProperties } from '@/lib/search-privacy';
import { ANALYTICS_EVENTS, MAX_ANALYTICS_BATCH_EVENTS, type AnalyticsPayload } from './events';
import { isIntakeAnalyticsEvent, safeIntakeAnalyticsProperties } from '@/lib/intake-analytics-privacy';
import { isShortlistAnalyticsEvent, safeShortlistAnalyticsProperties } from '@/lib/shortlist-analytics-privacy';
import { safeBrowserIntakeAttribution } from '@/lib/intake-attribution';

/**
 * Client-side analytics adapter.
 *
 * Providers are configured through NEXT_PUBLIC_ANALYTICS_PROVIDERS so the platform
 * can run first-party only, or add GA4 / GTM / Meta Pixel without code changes.
 */
export type ProviderId = 'first-party' | 'ga' | 'gtm' | 'meta';

interface AnalyticsAdapter {
    id: ProviderId;
    isReady(): boolean;
    track(payload: AnalyticsPayload): void;
    pageView(path: string): void;
}

const ANON_KEY = 'as_anon_id';
const SESSION_KEY = 'as_session_id';

function randomId(prefix: string) {
    return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

export function getAnonymousId(): string {
    if (typeof window === 'undefined') return '';
    let id = window.localStorage.getItem(ANON_KEY);
    if (!id) {
        id = randomId('anon');
        window.localStorage.setItem(ANON_KEY, id);
    }
    return id;
}

export function getSessionId(): string {
    if (typeof window === 'undefined') return '';
    let id = window.sessionStorage.getItem(SESSION_KEY);
    if (!id) {
        id = randomId('sess');
        window.sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
}

function deviceType(): 'mobile' | 'tablet' | 'desktop' {
    if (typeof window === 'undefined') return 'desktop';
    const w = window.innerWidth;
    if (w < 768) return 'mobile';
    if (w < 1024) return 'tablet';
    return 'desktop';
}

function privacySafePayload(payload: AnalyticsPayload): AnalyticsPayload {
    if (isSearchAnalyticsEvent(payload.name)) return { name: payload.name, properties: safeSearchAnalyticsProperties(payload.name, payload.properties) };
    if (isIntakeAnalyticsEvent(payload.name)) return { name: payload.name, properties: safeIntakeAnalyticsProperties(payload.name, payload.properties) };
    if (isShortlistAnalyticsEvent(payload.name)) return { name: payload.name, properties: safeShortlistAnalyticsProperties(payload.name, payload.properties) };
    return { ...payload, path: safeAnalyticsPath(payload.path) };
}

function enrich(payload: AnalyticsPayload) {
    if (isSearchAnalyticsEvent(payload.name) || isIntakeAnalyticsEvent(payload.name) || isShortlistAnalyticsEvent(payload.name)) return privacySafePayload(payload);
    return {
        ...payload,
        path: safeAnalyticsPath(payload.path ?? window.location.pathname),
        anonymousId: getAnonymousId(),
        sessionId: getSessionId(),
        device: deviceType(),
        referrer: safeAnalyticsReferrer(document.referrer),
    };
}

function onPublicAnalyticsPath(path?: unknown): boolean {
    return typeof window !== 'undefined'
        && Boolean(safeAnalyticsPath(window.location.pathname))
        && (path === undefined || Boolean(safeAnalyticsPath(path)));
}

function sendFirstParty(body: string) {
    if (!onPublicAnalyticsPath()) return;
    try {
        let accepted = false;
        try {
            accepted = navigator.sendBeacon?.(
                '/api/analytics/collect',
                new Blob([body], { type: 'application/json' }),
            ) ?? false;
        } catch {
            // A denied beacon can still use the ordinary keepalive transport.
        }
        if (accepted) return;
        void fetch('/api/analytics/collect', {
            method: 'POST',
            body,
            headers: { 'Content-Type': 'application/json' },
            keepalive: true,
        }).catch(() => undefined);
    } catch {
        /* analytics must never break the UI, including when flushing asynchronously */
    }
}

const FLUSH_INTERVAL_MS = 15_000;
// Keep batches under the shared 64 KiB beacon/keepalive quota. JSON UTF-8 uses
// at most three bytes per JavaScript code unit, including non-ASCII text.
const MAX_BATCH_CHARACTERS = 16_000;
const BATCH_PREFIX = '{"events":[';
const BATCH_SUFFIX = ']}';
const EMPTY_BATCH_LENGTH = BATCH_PREFIX.length + BATCH_SUFFIX.length;
const pendingEvents: string[] = [];
let pendingLength = EMPTY_BATCH_LENGTH;
let flushTimer: ReturnType<typeof setTimeout> | undefined;
let listening = false;

/** Drain the queue before changing the session used by the collector. */
export function flushFirstParty() {
    if (flushTimer !== undefined) clearTimeout(flushTimer);
    flushTimer = undefined;
    if (!pendingEvents.length) return;

    const body = pendingEvents.length === 1
        ? pendingEvents[0]!
        : `${BATCH_PREFIX}${pendingEvents.join(',')}${BATCH_SUFFIX}`;
    pendingEvents.length = 0;
    pendingLength = EMPTY_BATCH_LENGTH;
    sendFirstParty(body);
}

/** Send events together during a short window and before a tab goes into the background. */
function queueFirstParty(payload: AnalyticsPayload) {
    if (!onPublicAnalyticsPath(payload.path)) return;
    // JS-capable crawlers should not trigger a collector invocation or inflate views.
    if (/\b(?:Googlebot(?:-\w+)?|GoogleOther|Google-InspectionTool|bingbot|Applebot|Baiduspider|YandexBot|DuckDuckBot|facebookexternalhit|Twitterbot)\b/i.test(navigator.userAgent)) return;
    const event = JSON.stringify(enrich(payload));
    if (pendingLength + 1 + event.length > MAX_BATCH_CHARACTERS) flushFirstParty();
    if (EMPTY_BATCH_LENGTH + event.length > MAX_BATCH_CHARACTERS) {
        sendFirstParty(event);
        return;
    }

    pendingLength += event.length + (pendingEvents.length ? 1 : 0);
    pendingEvents.push(event);
    if (!listening) {
        listening = true;
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') flushFirstParty();
        });
        window.addEventListener('pagehide', flushFirstParty);
    }

    if (pendingEvents.length >= MAX_ANALYTICS_BATCH_EVENTS || document.visibilityState === 'hidden') {
        flushFirstParty();
    } else {
        flushTimer ??= setTimeout(flushFirstParty, FLUSH_INTERVAL_MS);
    }
}

/** First-party adapter: posts to our own Route Handler (no third-party cookies). */
const firstParty: AnalyticsAdapter = {
    id: 'first-party',
    isReady: () => true,
    track(payload) {
        queueFirstParty(payload);
    },
    pageView(path) {
        queueFirstParty({ name: ANALYTICS_EVENTS.pageView, path });
    },
};

type WindowWithTrackers = Window & {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
    fbq?: (...args: unknown[]) => void;
};

const ga: AnalyticsAdapter = {
    id: 'ga',
    isReady: () => typeof (window as WindowWithTrackers).gtag === 'function',
    track(payload) {
        (window as WindowWithTrackers).gtag?.('event', payload.name, {
            ...payload.properties,
            entity_type: payload.entityType,
            entity_slug: payload.entitySlug,
        });
    },
    pageView(path) {
        (window as WindowWithTrackers).gtag?.('event', 'page_view', { page_path: path, page_location: window.location.origin + path, page_referrer: safeAnalyticsReferrer(document.referrer) ?? '' });
    },
};

const gtm: AnalyticsAdapter = {
    id: 'gtm',
    isReady: () => Array.isArray((window as WindowWithTrackers).dataLayer),
    track(payload) {
        (window as WindowWithTrackers).dataLayer?.push({ event: payload.name, ...payload.properties });
    },
    pageView(path) {
        (window as WindowWithTrackers).dataLayer?.push({ event: 'page_view', page_path: path });
    },
};

const meta: AnalyticsAdapter = {
    id: 'meta',
    isReady: () => typeof (window as WindowWithTrackers).fbq === 'function',
    track(payload) {
        (window as WindowWithTrackers).fbq?.('trackCustom', payload.name, payload.properties ?? {});
    },
    pageView() {
        (window as WindowWithTrackers).fbq?.('track', 'PageView');
    },
};

const ALL: Record<ProviderId, AnalyticsAdapter> = { 'first-party': firstParty, ga, gtm, meta };

function enabledProviders(): AnalyticsAdapter[] {
    const raw = process.env.NEXT_PUBLIC_ANALYTICS_PROVIDERS ?? 'first-party';
    return raw
        .split(',')
        .map((s) => s.trim() as ProviderId)
        .filter((id): id is ProviderId => Boolean(ALL[id]))
        .map((id) => ALL[id]);
}

export function firstPartyAnalyticsEnabled(): boolean {
    return enabledProviders().includes(firstParty);
}

export function track(payload: AnalyticsPayload): void {
    if (!onPublicAnalyticsPath(payload.path)) return;
    for (const adapter of enabledProviders()) {
        try {
            if (adapter.isReady()) adapter.track(privacySafePayload(payload));
        } catch {
            /* analytics must never break the UI */
        }
    }
}

/**
 * Sends a content view to first-party analytics even when optional ad/analytics
 * providers are the only providers enabled. Detail-page view counters depend on
 * this first-party event.
 */
export function trackContentView(payload: AnalyticsPayload): void {
    if (!onPublicAnalyticsPath(payload.path)) return;
    try {
        queueFirstParty(privacySafePayload(payload));
    } catch {
        /* storage or browser privacy settings must not break navigation */
    }
    for (const adapter of enabledProviders()) {
        if (adapter.id === 'first-party') continue;
        try {
            if (adapter.isReady()) adapter.track(privacySafePayload(payload));
        } catch {
            /* analytics must never break the UI */
        }
    }
}

export function trackPageView(path: string): void {
    const publicPath = safeAnalyticsPath(path);
    if (!publicPath || !onPublicAnalyticsPath()) return;
    for (const adapter of enabledProviders()) {
        try {
            if (adapter.isReady()) adapter.pageView(publicPath);
        } catch {
            /* noop */
        }
    }
}

/** Reads UTM + click ids from the current URL, persisted for the session. */
export function captureUtm(): Record<string, string> {
    if (!onPublicAnalyticsPath()) return {};
    let stored: Record<string, string> = {};
    try {
        const raw = window.sessionStorage.getItem('as_utm');
        if (raw) stored = safeBrowserIntakeAttribution(JSON.parse(raw));
    } catch { /* storage denial or old malformed attribution must not block intake */ }
    const params = new URLSearchParams(window.location.search);
    const found: Record<string, string> = {};
    for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'gclid', 'fbclid']) {
        const value = params.get(key);
        if (value) found[key] = value.slice(0, 160);
    }
    const merged = safeBrowserIntakeAttribution({
        ...stored, ...found,
        landing_page: stored.landing_page ?? window.location.pathname,
        referrer: stored.referrer ?? document.referrer,
    });
    try { window.sessionStorage.setItem('as_utm', JSON.stringify(merged)); } catch { /* optional */ }
    return merged;
}
