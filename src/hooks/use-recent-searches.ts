'use client';

import { useSyncExternalStore } from 'react';
import { publicSearchTopic } from '@/lib/search-privacy';

const KEY = 'as_recent_searches';
const MAX = 6;
const EMPTY: string[] = [];
let snapshot: string[] = EMPTY;
const listeners = new Set<() => void>();

/** Only editorially reviewed public educational terms may be persisted. */
export function sanitizeRecentSearches(value: unknown): string[] {
    if (!Array.isArray(value)) return [];
    const result: string[] = [];
    for (const entry of value.slice(0, 40)) {
        const topic = publicSearchTopic(entry);
        if (topic && !result.includes(topic)) result.push(topic);
        if (result.length >= MAX) break;
    }
    return result;
}

function publish(next: string[]) {
    if (next.length === snapshot.length && next.every((value, index) => value === snapshot[index])) return;
    snapshot = next.length ? next : EMPTY;
    listeners.forEach(listener => listener());
}

function persist(next: string[]) {
    try {
        if (next.length) window.localStorage.setItem(KEY, JSON.stringify(next));
        else window.localStorage.removeItem(KEY);
    } catch {
        /* Storage may be disabled; in-memory public topics still work. */
    }
}

function sync() {
    try {
        const raw = window.localStorage.getItem(KEY);
        if (raw === null) {
            publish([]);
            return;
        }
        let parsed: unknown;
        try { parsed = JSON.parse(raw); } catch { parsed = []; }
        const safe = sanitizeRecentSearches(parsed);
        publish(safe);
        // Replace legacy free-text history without rendering it or transmitting it.
        if (JSON.stringify(safe) !== raw) persist(safe);
    } catch {
        /* Keep the current safe in-memory snapshot if storage is inaccessible. */
    }
}

function storageChanged(event: StorageEvent) {
    if (event.key === KEY || event.key === null) sync();
}
function subscribe(listener: () => void) {
    listeners.add(listener);
    if (listeners.size === 1) {
        window.addEventListener('storage', storageChanged);
        sync();
    }
    return () => {
        listeners.delete(listener);
        if (listeners.size === 0) window.removeEventListener('storage', storageChanged);
    };
}
function push(value: string) {
    const safe = publicSearchTopic(value);
    if (!safe) return;
    const next = [safe, ...snapshot.filter(term => term !== safe)].slice(0, MAX);
    publish(next);
    persist(next);
}
function clear() {
    publish([]);
    persist([]);
}
const getSnapshot = () => snapshot;
const getServerSnapshot = () => EMPTY;

/** Shared device-local common topics; arbitrary queries are never persisted. */
export function useRecentSearches() {
    const recent = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
    return { recent, push, clear };
}
