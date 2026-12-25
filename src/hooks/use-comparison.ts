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
        inMemory = raw ? normalizeComparisonSlugs(JSON.parse(raw)) : [];
        return inMemory;
    } catch {
        return inMemory;
    }
}

function write(slugs: string[]) {
    inMemory = slugs;
    try {
        window.localStorage.setItem(KEY, JSON.stringify(slugs));
        storageFailed = false;
    } catch {
        storageFailed = true;
    }
    // Keep other mounted trays current even if browser storage is unavailable.
    window.dispatchEvent(new CustomEvent(EVENT, { detail: slugs }));
}

/** Shared comparison tray persisted in localStorage and synced across components. */
export function useComparison(maxColleges: number = COMPARISON_MAX) {
    const [slugs, setSlugs] = useState<string[]>([]);
    const [ready, setReady] = useState(false);

    useEffect(() => {
        setSlugs(read());
        setReady(true);
        const onLocalChange = (e: Event) => {
            setSlugs(normalizeComparisonSlugs((e as CustomEvent<string[]>).detail));
        };
        const onStorage = (event: StorageEvent) => {
            if (event.key === KEY || event.key === null) {
                storageFailed = false;
                setSlugs(read());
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
        write(next);
        setSlugs(next);
        next.filter((slug) => !current.includes(slug)).forEach((slug) =>
            track({ name: ANALYTICS_EVENTS.collegeCompare, properties: { slug, count: next.length } }));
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

    return { slugs, ready, add, remove, toggle, clear, has, replace, max: maxColleges };
}

export const COMPARE_STORAGE_KEY = KEY;
