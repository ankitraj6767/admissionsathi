import { describe, expect, it } from 'vitest';
import {
    AUTHORITY_REFERENCE_PATTERN, catalogueQualityHref, isRecognisedAuthorityUrl,
    parseCatalogueQualityQuery, safeCatalogueEvidenceUrl, sourceReferences,
} from '@/lib/catalogue-quality';

describe('catalogue quality filters and evidence links', () => {
    it('bounds and allow-lists all query input', () => {
        expect(parseCatalogueQualityQuery({ q: 'x'.repeat(130), scope: 'not-a-status', filter: '$where', page: '9999' })).toEqual({
            q: 'x'.repeat(100), scope: 'published', filter: 'needs-review', page: 1000,
        });
        expect(parseCatalogueQualityQuery({ q: ['a', 'b'], filter: ['all'], page: '-1' })).toEqual({
            q: '', scope: 'published', filter: 'needs-review', page: 1,
        });
    });

    it('preserves search and scope when moving between queues', () => {
        const query = parseCatalogueQualityQuery({ q: 'IIT & Delhi', scope: 'draft', filter: 'missingSource', page: '3' });
        expect(catalogueQualityHref(query, { filter: 'all', page: 1 })).toBe('/admin/catalogue-quality?q=IIT+%26+Delhi&scope=draft&filter=all');
    });

    it('accepts only usable HTTPS references and rejects misleading authorities', () => {
        expect(isRecognisedAuthorityUrl('https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html')).toBe(true);
        expect(AUTHORITY_REFERENCE_PATTERN.test('Ranking source: https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html.')).toBe(true);
        for (const value of [
            'https://nirfindia.org.attacker.example/x',
            'https://attacker.example/https://nirfindia.org/Rankings/',
            'https://nirfindia.org@attacker.example/Rankings/',
            'http://nirfindia.org/Rankings/',
        ]) {
            expect(isRecognisedAuthorityUrl(value)).toBe(false);
            expect(AUTHORITY_REFERENCE_PATTERN.test(value)).toBe(false);
        }
        for (const value of ['javascript:alert(1)', 'https://example.org/path', 'https://127.0.0.1/', 'https://127.1/', 'https://college.example/', 'https://intranet.local/', 'https://localhost', 'https://user:pass@college.edu/', 'http://college.edu/']) {
            expect(safeCatalogueEvidenceUrl(value)).toBeUndefined();
        }
    });

    it('extracts and deduplicates safe references without marking institutional sites as authorities', () => {
        expect(sourceReferences('See https://ugc.gov.in/universitydetails. Also https://college.edu/admission, and https://ugc.gov.in/universitydetails.')).toEqual([
            { url: 'https://ugc.gov.in/universitydetails', recognisedAuthority: true },
            { url: 'https://college.edu/admission', recognisedAuthority: false },
        ]);
    });
});
