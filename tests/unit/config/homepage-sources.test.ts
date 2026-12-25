import { describe, expect, it } from 'vitest';
import { HOMEPAGE_DRAFT_MAP } from '@/config/homepage-defaults';
import { hasHomepageSource, replaceLegacyHomepageCopy, replaceLegacyHomepageFaq } from '@/config/homepage-sources';
import { parseSectionConfig } from '@/schemas/homepage.schema';

describe('homepage evidence labels', () => {
    it('hides existing marketing figures without a dated source', () => {
        expect(hasHomepageSource({ label: 'Success rate', value: '95%', sourceUrl: undefined })).toBe(false);
        expect(hasHomepageSource({ sourceUrl: 'https://example.com/report' })).toBe(false);
        expect(hasHomepageSource({ asOf: '2025-01-01' })).toBe(false);
    });

    it('accepts a dated HTTPS source while rejecting unsafe URL schemes and invalid dates', () => {
        expect(hasHomepageSource({ sourceUrl: 'https://example.com/report', asOf: '2025-01-01' })).toBe(true);
        expect(hasHomepageSource({ sourceUrl: 'javascript:alert(1)', asOf: '2025-01-01' })).toBe(false);
        expect(hasHomepageSource({ sourceUrl: 'http://example.com/report', asOf: '2025-01-01' })).toBe(false);
        expect(hasHomepageSource({ sourceUrl: 'https://example.com/report', asOf: '2026-02-31' })).toBe(false);
        expect(hasHomepageSource({ sourceUrl: 'https://example.com/report', asOf: '9999-12-31' })).toBe(false);
        expect(hasHomepageSource({ sourceUrl: 'https://user:pass@example.com/report', asOf: '2025-01-01' })).toBe(false);
    });

    it('keeps legacy rows editable, and accepts the optional source fields for legitimate figures', () => {
        const sourced = parseSectionConfig('platform_stats', {
            stats: [{ label: 'Published records', value: '10', sourceUrl: 'https://example.com/report', asOf: '2025-01-01' }],
        });
        expect(sourced).toMatchObject({ stats: [{ sourceUrl: 'https://example.com/report', asOf: '2025-01-01' }] });
        expect(() => parseSectionConfig('platform_stats', {
            stats: [{ label: 'Success rate', value: '95%' }],
        })).not.toThrow();
        expect(() => parseSectionConfig('loan_promo', {
            highlights: [{ label: 'Example', value: '8%', sourceUrl: 'javascript:alert(1)', asOf: '2025-01-01' }],
        })).toThrow();
    });

    it('never seeds illustrative platform counts or financial terms as facts', () => {
        expect(HOMEPAGE_DRAFT_MAP.hero?.config.trustStats).toEqual([]);
        expect(HOMEPAGE_DRAFT_MAP.platform_stats?.config.stats).toEqual([]);
        expect(HOMEPAGE_DRAFT_MAP.loan_promo?.config.highlights).toEqual([]);
    });

    it('replaces only known legacy claims while retaining editorial copy', () => {
        expect(replaceLegacyHomepageCopy('Free, unbiased counselling')).toBe('Personal guidance');
        expect(replaceLegacyHomepageCopy('Custom editorial text')).toBe('Custom editorial text');
        expect(replaceLegacyHomepageCopy(undefined)).toBeUndefined();
        expect(replaceLegacyHomepageCopy('Top Colleges Students Are Shortlisting')).toBe('Explore featured colleges');
        expect(replaceLegacyHomepageCopy('Download past 10 years papers')).toBe('Explore available previous-year papers');
        expect(replaceLegacyHomepageFaq('<p>Custom admin answer.</p>')).toBe('<p>Custom admin answer.</p>');
        const legacy = '<p>The first one-to-one session is genuinely free, and you are not asked for card details to book it. Our counsellors are salaried rather than paid per admission, so nobody has a reason to push you towards a particular college. Longer paid sessions with senior counsellors exist, and their price is shown before you book.</p>';
        expect(replaceLegacyHomepageFaq(legacy)).not.toMatch(/salaried|paid sessions|guarantee/);
    });
});
