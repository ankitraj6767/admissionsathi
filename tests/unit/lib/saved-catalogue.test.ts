import { describe, expect, it } from 'vitest';
import { isSavedObjectId, savedCatalogueHref, savedComparisonHref, safeSavedLabel } from '@/lib/saved-catalogue';
import { safeShortlistAnalyticsProperties } from '@/lib/shortlist-analytics-privacy';
describe('saved catalogue URL boundary', () => {
    it('links only exact known public type and slug, excluding unsafe paths or private comparison tokens', () => {
        expect(savedCatalogueHref('college', 'iit-bombay')).toBe('/colleges/iit-bombay');
        expect(savedCatalogueHref('course', 'b-tech')).toBe('/courses/b-tech');
        for (const slug of ['../admin', '/dashboard/profile', '//external.test', 'slug?token=private', 'slug#private', 'slug%2fadmin', 'slug\\admin', 'slug\n']) expect(savedCatalogueHref('college', slug)).toBe('');
        expect(savedCatalogueHref('__proto__', 'college')).toBe('');
        expect(savedCatalogueHref('comparison', 'private-share-token')).toBe('');
        expect(savedComparisonHref(['valid', 'https://evil.test', 'another', 'valid', 'extra'])).toBe('/compare-colleges?colleges=valid,another');
        expect(isSavedObjectId('507f1f77bcf86cd799439011')).toBe(true);
        expect(isSavedObjectId('507f1f77bcf86cd799439011\n')).toBe(false);
        expect(isSavedObjectId({ $ne: null })).toBe(false);
    });
    it('keeps bounded plain historical labels without control characters, and coarse analytics without selection', () => {
        expect(safeSavedLabel('Old\u0000 label')).toBe('Old  label');
        expect(safeSavedLabel({ private: 'not a label' })).toBe('');
        expect(safeShortlistAnalyticsProperties('college_compare', { slug: 'private-selection', count: 2, userId: 'private' })).toEqual({ count: 2 });
        expect(safeShortlistAnalyticsProperties('college_save', { slug: 'private-selection', note: 'private' })).toEqual({ type: 'college' });
        expect(safeShortlistAnalyticsProperties('college_compare', { count: 999 })).toEqual({});
    });
});
