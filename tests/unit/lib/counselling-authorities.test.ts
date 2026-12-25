import { describe, expect, it } from 'vitest';
import { COUNSELLING_SOURCES_REVIEWED_ON, EXAM_REGISTRATION_PORTALS } from '@/config/counselling-authorities';
import { DEFAULT_AUTHORITY_FILTER, filterCounsellingAuthorities, officialCounsellingUrl, reviewedCounsellingRoutes, reviewedCounsellingStates, reviewedStateCounsellingRoutes } from '@/lib/counselling-authorities';
const routes = reviewedCounsellingRoutes();
describe('reviewed counselling routes', () => {
    it('contains 15 distinct routes across five central and ten selected state/UT entries', () => {
        expect(COUNSELLING_SOURCES_REVIEWED_ON).toBe('2026-12-26');
        expect(routes).toHaveLength(15);
        expect(new Set(routes.map(route => route.id)).size).toBe(15);
        expect(routes.filter(route => route.scope === 'national')).toHaveLength(5);
        expect(reviewedCounsellingStates()).toHaveLength(10);
        expect(routes.every(route => officialCounsellingUrl(route.portalUrl) && officialCounsellingUrl(route.sourceUrl))).toBe(true);
    });
    it('keeps the entrance examination portals separate from counselling portals', () => {
        for (const exam of EXAM_REGISTRATION_PORTALS) {
            expect(officialCounsellingUrl(exam.url)).toBeTruthy();
            expect(routes.some(route => route.portalUrl === exam.url)).toBe(false);
        }
        expect(routes.find(route => route.id === 'csab-special')?.examContext).toContain('fresh registration');
        expect(routes.find(route => route.id === 'mcc-ug')?.examContext).toContain('distinct');
    });
    it('filters only reviewed scope and programmes without guessing routes for unknown states', () => {
        expect(reviewedStateCounsellingRoutes('bihar').map(route => route.id)).toEqual(['bihar-ugeac']);
        expect(reviewedStateCounsellingRoutes('uttar-pradesh')).toEqual([]);
        expect(filterCounsellingAuthorities(routes, { ...DEFAULT_AUTHORITY_FILTER, scope: 'state', state: 'delhi' }).map(route => route.id)).toEqual(['delhi-jac']);
        expect(filterCounsellingAuthorities(routes, { ...DEFAULT_AUTHORITY_FILTER, scope: 'national', discipline: 'Medical & dental' }).map(route => route.id)).toEqual(['mcc-ug', 'mcc-pg']);
        expect(filterCounsellingAuthorities(routes, { ...DEFAULT_AUTHORITY_FILTER, state: 'delhi', discipline: 'Medical & dental' })).toEqual([]);
    });
    it('preserves unavailable direct-link caveat and fails closed for lookalike sources', () => {
        expect(routes.find(route => route.id === 'tamil-nadu-tnea')?.portalNote).toContain('could not be independently checked');
        for (const url of ['http://josaa.nic.in/', 'https://josaa.nic.in.example.com/', 'https://fake@josaa.nic.in/', 'https://example.com/', 'javascript:alert(1)']) expect(officialCounsellingUrl(url)).toBeNull();
        expect(officialCounsellingUrl('https://josaa.nic.in/')).toBe('https://josaa.nic.in/');
    });
});
