import { describe, expect, it } from 'vitest';
import {
    normalizePlannerCatalogueSlugs, parsePlannerCatalogueResponse, plannerCatalogueHref,
    plannerCatalogueSelectionHref, plannerLinkedColleges,
} from '@/lib/planner-catalogue';

describe('planner catalogue import safety', () => {
    it('uses only bounded, plain public college slugs for discovery and comparison links', () => {
        expect(plannerCatalogueHref('college-a')).toBe('/admission-planner?college=college-a#catalogue-import');
        expect(plannerCatalogueSelectionHref(['a', 'b', 'a'])).toBe('/admission-planner?college=a&college=b#catalogue-import');
        expect(plannerCatalogueSelectionHref(['../admin'])).toBe('/admission-planner');
        expect(plannerLinkedColleges(['a', 'b', 'a'])).toEqual(['a', 'b']);
        expect(plannerLinkedColleges(['a,b'])).toBeNull();
        expect(plannerLinkedColleges(['a', 'b', 'c', 'd', 'e'])).toBeNull();
        expect(normalizePlannerCatalogueSlugs(['a,b', 'B,../admin', 'c,d,e'])).toEqual(['a', 'b', 'c', 'd']);
    });

    it('rejects unrequested or malformed response records, and discards anything beyond public labels', () => {
        const publicRecord = { slug: 'a', name: 'College A', location: 'Delhi', programmes: ['MBA', 'MBA'] };
        expect(parsePlannerCatalogueResponse({ colleges: [{ ...publicRecord, targetDate: '2026-03-01', admissionOpen: true }] }, ['a', 'b'])).toEqual({
            colleges: [{ ...publicRecord, programmes: ['MBA'] }], missingCount: 1,
        });
        expect(parsePlannerCatalogueResponse({ colleges: [{ ...publicRecord, slug: 'unrequested' }] }, ['a'])).toBeNull();
        expect(parsePlannerCatalogueResponse({ colleges: [{ ...publicRecord, programmes: [null] }] }, ['a'])).toBeNull();
        expect(parsePlannerCatalogueResponse({ colleges: [publicRecord, publicRecord] }, ['a'])).toBeNull();
    });
});
