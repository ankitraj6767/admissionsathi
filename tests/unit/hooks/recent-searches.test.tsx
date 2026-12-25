// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { sanitizeRecentSearches, useRecentSearches } from '@/hooks/use-recent-searches';

const key='as_recent_searches';

afterEach(() => window.localStorage.clear());

describe('privacy-safe recent common searches', () => {
    it('never retains arbitrary raw or malformed queries, canonicalizes public terms', () => {
        expect(sanitizeRecentSearches(['example.student@example.invalid', 'iit delhi', 'IIT Delhi', 12, ' MBA ', null]))
            .toEqual(['IIT Delhi','MBA']);
        expect(sanitizeRecentSearches({ bad: 'private query' })).toEqual([]);
    });

    it('scrubs legacy raw history and shares only safe topics between mounted panels', () => {
        window.localStorage.setItem(key,JSON.stringify(['private-looking query','IIT Delhi']));
        const first=renderHook(()=>useRecentSearches());
        const second=renderHook(()=>useRecentSearches());
        expect(first.result.current.recent).toEqual(['IIT Delhi']);
        expect(window.localStorage.getItem(key)).toBe('["IIT Delhi"]');
        act(()=>first.result.current.push('candidate id 123'));
        expect(second.result.current.recent).toEqual(['IIT Delhi']);
        act(()=>first.result.current.push('mba'));
        expect(second.result.current.recent).toEqual(['MBA','IIT Delhi']);
        expect(window.localStorage.getItem(key)).toBe('["MBA","IIT Delhi"]');
        act(()=>second.result.current.clear());
        expect(first.result.current.recent).toEqual([]);
        expect(window.localStorage.getItem(key)).toBeNull();
    });
});
