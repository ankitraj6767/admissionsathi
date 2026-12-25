import { describe, expect, it } from 'vitest';
import { FUNDING_CATEGORIES, FUNDING_RESOURCES, FUNDING_SOURCE_CHECKED_ON, INTEREST_SUBVENTION_CLAIM_NOTICE, fundingResourcesByCategory } from '@/config/education-funding';

const officialHosts = new Set([
    'scholarships.gov.in', 'www.myscheme.gov.in', 'pmvidyalaxmi.co.in', 'www.education.gov.in',
    'www.financialservices.gov.in', 'www.jansamarth.in', 'www.rbi.org.in', 'rbi.org.in', 'ncfe.org.in',
]);

describe('official education funding resource directory', () => {
    it('publishes distinct scholarship, loan and literacy groups with unique entries', () => {
        expect(FUNDING_CATEGORIES.map((c) => c.id)).toEqual(['scholarships', 'loans', 'literacy']);
        expect(new Set(FUNDING_RESOURCES.map((r) => r.id)).size).toBe(FUNDING_RESOURCES.length);
        expect(FUNDING_RESOURCES).toHaveLength(9);
        for (const category of FUNDING_CATEGORIES) expect(fundingResourcesByCategory(category.id)).toHaveLength(3);
    });

    it('uses reviewed, official HTTPS sources with no affiliate or tracking params', () => {
        for (const resource of FUNDING_RESOURCES) {
            expect(resource.checkedOn).toBe(FUNDING_SOURCE_CHECKED_ON);
            expect(resource.publisher.trim()).not.toBe('');
            expect(resource.nextStep.trim()).not.toBe('');
            for (const link of [resource.sourceUrl, resource.portalUrl].filter(Boolean)) {
                const url = new URL(link!);
                expect(url.protocol).toBe('https:');
                expect(officialHosts.has(url.hostname)).toBe(true);
                expect(url.username).toBe('');
                expect(url.password).toBe('');
                expect(url.port).toBe('');
                expect([...url.searchParams.keys()].every((key) => key === 'Id')).toBe(true);
            }
        }
    });

    it('distinguishes existing bank claims from new applications', () => {
        expect(INTEREST_SUBVENTION_CLAIM_NOTICE.referenceYear).toBe('FY 2025–26');
        expect(INTEREST_SUBVENTION_CLAIM_NOTICE.bankClaimDeadline).toBe('2026-12-31');
        expect(INTEREST_SUBVENTION_CLAIM_NOTICE.text).toContain('not a scholarship or new education-loan application deadline');
    });

    it('contains no unsupported interest quotes, guarantee promises or individual eligibility fields', () => {
        for (const resource of FUNDING_RESOURCES) {
            expect(resource).not.toHaveProperty('interestRate');
            expect(resource).not.toHaveProperty('amount');
            expect(resource).not.toHaveProperty('eligible');
            expect(resource.description).not.toMatch(/guaranteed approval|instant approval|\d+(?:\.\d+)?%/i);
        }
    });
});
