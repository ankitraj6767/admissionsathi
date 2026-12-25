import { describe, expect, it } from 'vitest';
import { NIRF_EDITION_REVIEW, VERIFICATION_AUTHORITIES, VERIFICATION_CHECKLIST, VERIFICATION_FIELDS } from '@/config/institution-verification';
import { DEFAULT_VERIFICATION_FILTERS, toggleVerificationStep, verificationAuthorities } from '@/lib/institution-verification';

describe('verification source and scope', () => {
    it('retains observed historical NIRF edition and does not invent a 2026 ranking', () => {
        expect(NIRF_EDITION_REVIEW.latestPublishedEditionObserved).toBe(2025);
        expect(NIRF_EDITION_REVIEW.edition2026Verified).toBe(false);
        expect(NIRF_EDITION_REVIEW.publishedEditionUrl).toEqual('https://www.nirfindia.org/Rankings/2025/Ranking.html');
        expect(NIRF_EDITION_REVIEW.reviewSummary).toContain('No official 2026 ranking edition was verified');
    });
    it('uses unique authority records and approved official link domains only', () => {
        expect(VERIFICATION_AUTHORITIES).toHaveLength(11);
        expect(new Set(VERIFICATION_AUTHORITIES.map((item) => item.id)).size).toBe(11);
        const domains = ['ugc.gov.in', 'ugc.ac.in', 'aicte-india.org', 'nmc.org.in', 'pci.gov.in', 'coa.gov.in', 'dciindia.gov.in', 'indiannursingcouncil.org', 'barcouncilofindia.org', 'nbaind.org', 'naac.gov.in'];
        for (const authority of VERIFICATION_AUTHORITIES) {
            expect(authority.checks).toHaveLength(3);
            expect(authority.caution.length).toBeGreaterThan(30);
            for (const link of [authority.primary, ...('supporting' in authority ? authority.supporting : [])]) {
                const url = new URL(link.url);
                expect(url.protocol).toBe('https:');
                expect(url.username).toBe('');
                expect(url.password).toBe('');
                expect(domains.some((domain) => url.hostname === domain || url.hostname.endsWith('.' + domain))).toBe(true);
            }
        }
        for (const field of VERIFICATION_FIELDS) expect(verificationAuthorities({ field: field.id, mode: 'campus' }).some((item) => item.id === 'ugc')).toBe(true);
    });
    it('suggests relevant authorities by field and separate study mode without claiming approval', () => {
        expect(verificationAuthorities(DEFAULT_VERIFICATION_FILTERS)).toHaveLength(11);
        expect(verificationAuthorities({ field: 'medicine', mode: 'campus' }).map((item) => item.id)).toEqual(['ugc', 'nmc', 'naac']);
        expect(verificationAuthorities({ field: 'pharmacy', mode: 'distance-online' }).map((item) => item.id)).toEqual(['ugc', 'ugc-deb', 'aicte', 'pci', 'nba', 'naac']);
        expect(verificationAuthorities({ field: 'law', mode: 'campus' }).map((item) => item.id)).toEqual(['ugc', 'bci', 'naac']);
        expect(VERIFICATION_AUTHORITIES.find((item) => item.id === 'naac')?.status).toBe('information-only');
        expect(VERIFICATION_AUTHORITIES.find((item) => item.id === 'bci')?.caution).toContain('not proof of approval');
    });
    it('supports local checklist toggle without unknown or duplicated entries', () => {
        let list: string[] = [];
        for (const step of VERIFICATION_CHECKLIST) list = toggleVerificationStep(list, step.id);
        expect(list).toHaveLength(6);
        expect(toggleVerificationStep(list, 'identity')).toHaveLength(5);
        expect(toggleVerificationStep([...list, 'identity', 'unknown'], 'unknown')).toEqual(list);
    });
});
