'use client';

import { useCallback, useEffect, useState } from 'react';
import { track } from '@/lib/analytics/client';
import { ANALYTICS_EVENTS } from '@/lib/analytics/events';
import { COMPARISON_MAX, normalizeComparisonSlugs } from '@/lib/college-comparison';

const KEY = 'as_compare_colleges';
const EVENT = 'as_compare_changed';
let inMemory: string[] = [];
let storageFailed = false;

function read(): string[] {
    if (storageFailed) return inMemory;
    try {
        const raw = window.localStorage.getItem(KEY);
        const parsed: unknown = raw === null ? [] : JSON.parse(raw);
        if (!Array.isArray(parsed)) throw new Error('Unknown comparison storage.');
        inMemory = normalizeComparisonSlugs(parsed);
        return inMemory;
    } catch {
        // Corrupt or blocked storage is not overwritten by a later edit.
        storageFailed = true;
        return inMemory;
    }
}

function write(slugs: string[]) {
    inMemory = slugs;
    if (!storageFailed) {
        try { window.localStorage.setItem(KEY, JSON.stringify(slugs)); }
        catch { storageFailed = true; }
    }
    // Keep other mounted trays current even if browser storage is unavailable.
    window.dispatchEvent(new CustomEvent(EVENT, { detail: slugs }));
    return !storageFailed;
}

/** Shared comparison tray persisted in localStorage and synced across components. */
export function useComparison(maxColleges: number = COMPARISON_MAX) {
    const [slugs, setSlugs] = useState<string[]>([]);
    const [ready, setReady] = useState(false);
    const [storageAvailable, setStorageAvailable] = useState(true);

    useEffect(() => {
        setSlugs(read());
        setStorageAvailable(!storageFailed);
        setReady(true);
        const onLocalChange = (e: Event) => {
            setSlugs(normalizeComparisonSlugs((e as CustomEvent<string[]>).detail));
            setStorageAvailable(!storageFailed);
        };
        const onStorage = (event: StorageEvent) => {
            if (event.key === KEY || event.key === null) {
                // Preserve volatile edits; another tab must not erase them
                // after browser storage has failed in this session.
                if (storageFailed) return;
                setSlugs(read());
                setStorageAvailable(!storageFailed);
            }
        };
        window.addEventListener(EVENT, onLocalChange);
        window.addEventListener('storage', onStorage);
        return () => {
            window.removeEventListener(EVENT, onLocalChange);
            window.removeEventListener('storage', onStorage);
        };
    }, []);

    const replace = useCallback((selection: string[]) => {
        const current = read();
        const next = normalizeComparisonSlugs(selection, maxColleges);
        const persisted = write(next);
        setSlugs(next);
        next.filter((slug) => !current.includes(slug)).forEach(() =>
            track({ name: ANALYTICS_EVENTS.collegeCompare, properties: { count: next.length } }));
        return { persisted };
    }, [maxColleges]);

    const add = useCallback(
        (slug: string, limitOverride: number = maxColleges) => {
            const current = read();
            const limit = Number.isFinite(limitOverride)
                ? Math.min(maxColleges, COMPARISON_MAX, Math.max(0, Math.floor(limitOverride)))
                : Math.min(maxColleges, COMPARISON_MAX);
            const [valid] = normalizeComparisonSlugs(slug, 1);
            if (!valid || valid !== slug) return { ok: false as const, error: 'This college cannot be added.' };
            if (current.includes(valid)) return { ok: true as const };
            if (current.length >= limit) {
                return { ok: false as const, error: limitOverride === maxColleges ? `You can compare up to ${limit} colleges.` : `You can add up to ${limit} colleges here. Remove a choice before adding another.` };
            }
            replace([...current, valid]);
            return { ok: true as const };
        },
        [maxColleges, replace],
    );

    const remove = useCallback((slug: string) => {
        replace(read().filter((s) => s !== slug));
    }, [replace]);

    const toggle = useCallback(
        (slug: string) => (read().includes(slug) ? (remove(slug), { ok: true as const }) : add(slug)),
        [add, remove],
    );

    const clear = useCallback(() => { replace([]); }, [replace]);

    const has = useCallback((slug: string) => slugs.includes(slug), [slugs]);

    return { slugs, ready, storageAvailable, add, remove, toggle, clear, has, replace, max: maxColleges };
}

export const COMPARE_STORAGE_KEY = KEY;
