import { describe, expect, it } from 'vitest';
import {
    NMC_REVIEW_PROFILES, NMC_REVIEW_SOURCE_ROWS, NMC_REVIEW_ROUTE, NMC_DRY_RUN_COMMAND,
    compareNmcReferences, parseNmcReviewQuery, nmcReviewHref, requireNmcReferenceReview,
} from '@/lib/admin/nmc-pg-reference-review';

describe('NMC source review policy', () => {
    it('uses only the exact pinned 105-row subset across five source profiles', () => {
        expect(NMC_REVIEW_PROFILES).toHaveLength(5);
        expect(NMC_REVIEW_SOURCE_ROWS).toBe(105);
        expect(NMC_REVIEW_PROFILES.map(profile => profile.rows.length)).toEqual([27,27,25,15,11]);
        expect(NMC_DRY_RUN_COMMAND).toBe('node --import tsx --conditions=react-server scripts/import-nmc-pg-programme-references.mjs --database=admissionssathi');
    });
    it('permits only known profiles and an explicit scalar check, no reflected arbitrary query', () => {
        expect(parseNmcReviewQuery({ profile: ['bad'], check: ['1'] })).toEqual({ profile: NMC_REVIEW_PROFILES[0], check: false });
        const profile = NMC_REVIEW_PROFILES[2];
        const query = parseNmcReviewQuery({ profile: profile.identity.code, check: '1' });
        expect(query.profile).toBe(profile);
        expect(query.check).toBe(true);
        expect(nmcReviewHref(profile, true)).toBe(NMC_REVIEW_ROUTE + '?' + new URLSearchParams({ profile: profile.identity.code, check: '1' }));
        expect(parseNmcReviewQuery({ profile: 'private' }).profile).toBe(NMC_REVIEW_PROFILES[0]);
    });
    it('preserves the existing stronger coverage permission and staff boundary', () => {
        const permissions = ['college.read', 'college.update', 'course.read'];
        expect(() => requireNmcReferenceReview({ roles: ['super_admin'], permissions })).not.toThrow();
        expect(() => requireNmcReferenceReview({ roles: ['student'], permissions })).toThrow();
        for (const permission of permissions) expect(() => requireNmcReferenceReview({ roles: ['super_admin'], permissions: permissions.filter(value => value !== permission) })).toThrow();
    });
    it('cannot imply missing drafts without an exact institutional anchor', () => {
        const report = compareNmcReferences([], [{ _id: 'nmc-pg-2026-11-06:private-key', note: 'sensitive' }]);
        expect(report.counts).toEqual({ exact: 0, missing: 0, conflict: 0, blocked: 105 });
        expect(report.unexpectedEditionDocs).toBe(1);
        expect(JSON.stringify(report)).not.toContain('private-key');
        expect(JSON.stringify(report)).not.toContain('sensitive');
    });
});
