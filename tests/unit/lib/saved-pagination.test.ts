import { describe, expect, it } from 'vitest';
import { savedPage, savedPageHref, SAVED_MAX_PAGE } from '@/lib/saved-pagination';

describe('saved page query limits', () => {
    it('bounds numeric query page and rejects ambiguous, malformed or large strings', () => {
        expect(savedPage('34')).toBe(34);
        expect(savedPage('0')).toBe(1);
        expect(savedPage('999')).toBe(SAVED_MAX_PAGE);
        for (const input of [undefined, ['2', '3'], '1.5', '-3', 'NaN', '9999', ' 5', '2&user=mine']) {
            expect(savedPage(input)).toBe(1);
        }
    });
    it('creates plain page URLs with no identity or cursor', () => {
        expect(savedPageHref(1)).toBe('/dashboard/saved');
        expect(savedPageHref(20)).toBe('/dashboard/saved?page=20');
    });
});
