'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { track } from '@/lib/analytics/client';
import { ANALYTICS_EVENTS } from '@/lib/analytics/events';
import { COMPARISON_MAX, normalizeComparisonSlugs } from '@/lib/college-comparison';

const KEY = 'as_compare_colleges';
const EVENT = 'as_compare_changed';
type Snapshot = { slugs: string[]; ready: boolean; storageAvailable: boolean };
// The constant server snapshot is always anonymous. Browser state is never read
// while generating server HTML or shared between server requests.
const initialSnapshot: Snapshot = { slugs: [], ready: false, storageAvailable: true };
let snapshot = initialSnapshot;
let storageFailed = false;
const subscribers = new Set<() => void>();

function getSnapshot() { return snapshot; }
function getServerSnapshot() { return initialSnapshot; }

function publish(slugs: string[]) {
    const storageAvailable = !storageFailed;
    if (snapshot.ready && snapshot.storageAvailable === storageAvailable
        && snapshot.slugs.length === slugs.length
        && snapshot.slugs.every((slug, index) => slug === slugs[index])) return;
    snapshot = { slugs, ready: true, storageAvailable };
    for (const subscriber of subscribers) subscriber();
}

/** One read on initial subscription (and on cross-tab change). Actions still
 * reconcile the latest storage before editing to avoid overwriting unseen
 * changes. If storage is blocked or corrupt, preserve all volatile edits and
 * never replace the user's inaccessible data. */
function read(): string[] {
    if (!storageFailed) {
        let next = snapshot.slugs;
        try {
            const raw = window.localStorage.getItem(KEY);
            const parsed: unknown = raw === null ? [] : JSON.parse(raw);
            if (!Array.isArray(parsed)) throw new Error('Unknown comparison storage.');
            next = normalizeComparisonSlugs(parsed);
        } catch {
            storageFailed = true;
        }
        publish(next);
    } else publish(snapshot.slugs);
    return snapshot.slugs;
}

function onLocalChange(event: Event) {
    // Preserve the existing same-window event contract while rejecting malformed
    // selection values and retaining stable snapshots for no-op events.
    const detail = (event as CustomEvent<unknown>).detail;
    if (Array.isArray(detail)) publish(normalizeComparisonSlugs(detail));
}
function onStorage(event: StorageEvent) {
    if ((event.key === KEY || event.key === null) && !storageFailed) read();
}

/** The entire page shares one pair of listeners, not two per college card.
 * Re-read whenever the first subscriber returns after a period without mounted
 * consumers, to reconcile updates that occurred during navigation. */
function subscribe(subscriber: () => void) {
    const wasEmpty = subscribers.size === 0;
    subscribers.add(subscriber);
    if (wasEmpty) {
        window.addEventListener(EVENT, onLocalChange);
        window.addEventListener('storage', onStorage);
        read();
    }
    return () => {
        subscribers.delete(subscriber);
        if (!subscribers.size) {
            window.removeEventListener(EVENT, onLocalChange);
            window.removeEventListener('storage', onStorage);
            // A new mount must wait for a fresh browser read. Keep volatile
            // selections only inside the browser module, never in SSR output.
            snapshot = { ...snapshot, ready: false };
        }
    };
}

function write(slugs: string[]) {
    if (!storageFailed) {
        try { window.localStorage.setItem(KEY, JSON.stringify(slugs)); }
        catch { storageFailed = true; }
    }
    publish(slugs);
    // Keep any existing same-window listeners current even if storage failed.
    window.dispatchEvent(new CustomEvent(EVENT, { detail: slugs }));
    return !storageFailed;
}

function commit(current: string[], next: string[]) {
    const persisted = write(next);
    next.filter((slug) => !current.includes(slug)).forEach(() =>
        track({ name: ANALYTICS_EVENTS.collegeCompare, properties: { count: next.length } }));
    return { persisted };
}

function addToSelection(current: string[], slug: string, maxColleges: number, limitOverride: number) {
    const limit = Number.isFinite(limitOverride)
        ? Math.min(maxColleges, COMPARISON_MAX, Math.max(0, Math.floor(limitOverride)))
        : Math.min(maxColleges, COMPARISON_MAX);
    const [valid] = normalizeComparisonSlugs(slug, 1);
    if (!valid || valid !== slug) return { ok: false as const, error: 'This college cannot be added.' };
    if (current.includes(valid)) return { ok: true as const };
    if (current.length >= limit) {
        return { ok: false as const, error: limitOverride === maxColleges
            ? `You can compare up to ${limit} colleges.`
            : `You can add up to ${limit} colleges here. Remove a choice before adding another.` };
    }
    commit(current, normalizeComparisonSlugs([...current, valid], maxColleges));
    return { ok: true as const };
}

/** Shared browser-only comparison tray. No additional telemetry is sent on
 * hydration, storage events, or resubscription. User actions retain the same
 * count-only analytics and maximum of four published-safe slugs. */
export function useComparison(maxColleges: number = COMPARISON_MAX) {
    const { slugs, ready, storageAvailable } = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

    const replace = useCallback((selection: string[]) =>
        commit(read(), normalizeComparisonSlugs(selection, maxColleges)), [maxColleges]);

    const add = useCallback((slug: string, limitOverride: number = maxColleges) =>
        addToSelection(read(), slug, maxColleges, limitOverride), [maxColleges]);
    const remove = useCallback((slug: string) => {
        const current = read();
        commit(current, normalizeComparisonSlugs(current.filter((s) => s !== slug), maxColleges));
    }, [maxColleges]);
    const toggle = useCallback((slug: string) => {
        const current = read();
        if (current.includes(slug)) {
            commit(current, normalizeComparisonSlugs(current.filter((s) => s !== slug), maxColleges));
            return { ok: true as const };
        }
        return addToSelection(current, slug, maxColleges, maxColleges);
    }, [maxColleges]);
    const clear = useCallback(() => { replace([]); }, [replace]);
    const has = useCallback((slug: string) => slugs.includes(slug), [slugs]);

    return { slugs, ready, storageAvailable, add, remove, toggle, clear, has, replace, max: maxColleges };
}

export const COMPARE_STORAGE_KEY = KEY;
