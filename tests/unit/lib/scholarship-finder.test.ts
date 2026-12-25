import { describe, expect, it } from 'vitest';
import { loadScholarshipFinderData } from '@/lib/scholarship-finder-data';
import { DEFAULT_FINDER_FILTERS, filterReviewedScholarships, finderWindowStatus, reviewedScholarshipGuidelineUrl } from '@/lib/scholarship-finder';

const data = loadScholarshipFinderData();
const now = Date.parse('2026-12-26T00:00:00+05:30');
describe('reviewed scholarship explorer', () => {
    it('loads the ten reviewed schemes only, with all official sources and dates', () => {
        expect(data.academicYear).toBe('2026-27');
        expect(data.reviewedOn).toBe('2026-12-26');
        expect(data.schemes).toHaveLength(10);
        expect(new Set(data.schemes.map(scheme => scheme.slug)).size).toBe(10);
        for (const scheme of data.schemes) {
            expect(scheme.sources.length).toBeGreaterThan(0);
            expect(scheme.sources.every(source => reviewedScholarshipGuidelineUrl(source) === source)).toBe(true);
            expect(scheme.calendarSource).toBe('https://scholarships.gov.in/All-Scholarships');
        }
    });
    it('filters documented scheme attributes only with no individual eligibility inference', () => {
        const slugs = (filters: Partial<typeof DEFAULT_FINDER_FILTERS>) => filterReviewedScholarships(data.schemes, { ...DEFAULT_FINDER_FILTERS, ...filters }, now).map(scheme => scheme.slug);
        expect(slugs({ stage: 'Diploma', focus: 'pwd' })).toEqual(['top-class-education-disabilities', 'saksham-scholarship'].sort((a, b) => {
            const aa = data.schemes.find(scheme => scheme.slug === a)!;
            const bb = data.schemes.find(scheme => scheme.slug === b)!;
            return aa.name.localeCompare(bb.name);
        }));
        expect(slugs({ region: 'north-east' })).toEqual(['ugc-ishan-uday']);
        expect(slugs({ stage: 'Postgraduate', region: 'north-east' })).toEqual([]);
        expect(slugs({ focus: 'girls' })).toEqual(['pragati-scholarship-girls']);
        expect(slugs({ focus: 'special-circumstances' })).toEqual(['aicte-swanath-scholarship']);
        expect(slugs({ window: 'past' })).toHaveLength(2);
        expect(slugs({ window: 'within' })).toHaveLength(8);
    });
    it('keeps SC/ST current-rule gaps and fresh/renewal context explicit', () => {
        for (const slug of ['top-class-education-sc', 'top-class-education-st']) {
            const scheme = data.schemes.find(row => row.slug === slug)!;
            expect(scheme.guidelineGap).toBeTruthy();
            expect(scheme.eligibility.join(' ')).toContain('2026–27');
            expect(scheme.eligibility.join(' ')).not.toMatch(/INR\s+\d/);
        }
        expect(data.schemes.find(row => row.slug === 'pm-usp-central-sector-csss')?.deadlineContext).toMatch(/Renewal notices/);
        expect(data.schemes.find(row => row.slug === 'ugc-ishan-uday')?.eligibility.join(' ')).toContain('strictly below INR 4.5 lakh');
    });
    it('respects date-only precision across the IST day boundary', () => {
        const scheme = { opening: '2026-06-01', deadline: '2026-12-31' };
        expect(finderWindowStatus(scheme, Date.parse('2026-12-31T23:59:59+05:30'))).toBe('within');
        expect(finderWindowStatus(scheme, Date.parse('2027-01-01T00:00:00+05:30'))).toBe('past');
        expect(finderWindowStatus(scheme, Date.parse('2026-05-31T23:59:59+05:30'))).toBe('upcoming');
        expect(finderWindowStatus({ ...scheme, deadline: '2026-02-30' }, now)).toBe('unknown');
    });
    it('rejects unofficial, redirected and malformed source hosts', () => {
        for (const source of ['https://example.com/guide.pdf', 'https://scholarships.gov.in.evil.example/public/schemeGuidelines/a.pdf', 'https://scholarships.gov.in/redirect', 'http://scholarships.gov.in/public/schemeGuidelines/a.pdf', 'https://user@scholarships.gov.in/public/schemeGuidelines/a.pdf', 'javascript:alert(1)']) {
            expect(reviewedScholarshipGuidelineUrl(source)).toBeNull();
        }
    });
});
