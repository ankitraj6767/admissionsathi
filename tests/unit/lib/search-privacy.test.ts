import { describe, expect, it } from 'vitest';
import { SEARCH_EXAMPLES, searchAnalyticsTopic, publicSearchTopic, safeAnalyticsPath, publicAnalyticsPageRows, safeAnalyticsReferrer, safeSearchAnalyticsProperties } from '@/lib/search-privacy';

describe('privacy-safe search reporting', () => {
    it('uses a fixed exact public allowlist, never a guessed PII detector', () => {
        expect(publicSearchTopic('  iit  DELHI   ')).toBe('IIT Delhi');
        expect(searchAnalyticsTopic('NEET UG')).toBe('NEET UG');
        for (const raw of ['public exam private student name', 'student@example.org', '9876543210', 'IIT Delhi: application 12345', 'x'.repeat(500)]) {
            expect(publicSearchTopic(raw)).toBeNull();
            expect(searchAnalyticsTopic(raw)).toBe('Other search');
        }
        expect(SEARCH_EXAMPLES).not.toContain('Other search');
    });
    it('drops arbitrary properties, result URLs, and invalid entity types', () => {
        expect(safeSearchAnalyticsProperties('search', { term: 'student@email.example', results: 3, scope: 'autocomplete', id: 'private' })).toEqual({ term: 'Other search', results: 3, scope: 'autocomplete' });
        expect(safeSearchAnalyticsProperties('search_result_click', { term: 'MBA', type: 'college', url: 'https://example.com/private' })).toEqual({ term: 'MBA', type: 'college' });
        expect(safeSearchAnalyticsProperties('search_result_click', { term: 'secret', type: 'secret' })).toEqual({ term: 'Other search' });
    });
    it('rejects private routes and malformed paths, but preserves public route boundaries', () => {
        for (const path of ['/admin/users/id', '/ADMIN', '/dashboard/', '/compare-programmes?ids=public-id', '/college-match?budget=123456', '/filtered/college-match?budget=123456', '/newsletter/confirm/token', '/resource-access/id', '/education-loans/calculator', '/education-loans/COMPARE/fixture', '/%61dmin', '/%2561dmin', '/foo/../admin', '/foo//bar', '/foo\n', '/K', '/', '/' + 'x'.repeat(400)]) {
            if (path === '/') expect(safeAnalyticsPath(path)).toBe('/');
            else expect(safeAnalyticsPath(path)).toBeUndefined();
        }
        for (const path of ['/login-guide', '/education-loans/fixture-bank', '/official-institution-catalogue/college/fixture']) {
            expect(safeAnalyticsPath(path + '?query=private#fragment')).toBe(path);
        }
        expect(publicAnalyticsPageRows([{ _id: '/colleges/fixture', count: 1 }, { _id: '/admin/users/id', count: 3 }, { _id: '/colleges/fixture?secret', count: 8 }, { _id: null, count: 9 }])).toEqual([{ _id: '/colleges/fixture', count: 1 }]);
    });
    it('removes query and fragment from analytics paths and all referrer details beyond origin', () => {
        expect(safeAnalyticsPath('/search?q=private#fragment')).toBe('/search');
        expect(safeAnalyticsPath('//example.com/private')).toBeUndefined();
        expect(safeAnalyticsPath('https://example.com/private')).toBeUndefined();
        expect(safeAnalyticsReferrer('https://example.com/private?q=private#secret')).toBe('https://example.com');
        expect(safeAnalyticsReferrer('javascript:alert(1)')).toBeUndefined();
    });
});
