import {describe,it,expect} from 'vitest';
import {
    UGC_REGISTRY_PAGE_SIZE,UGC_REGISTRY_SOURCE,getUgcRegistrySourceRows,
    normalizeUgcRegistryQuery,safeUgcListedWebsite,ugcRegistryPageHref,ugcRegistryPage,
} from '@/lib/ugc-registry-data';

describe('UGC source registry',()=>{
    it('retains the exact distinct source row counts, not claim completed profiles',()=>{
        const rows=getUgcRegistrySourceRows();
        expect(rows).toHaveLength(2807);
        expect(rows.filter(r=>r.kind==='college')).toHaveLength(1500);
        expect(rows.filter(r=>r.kind==='university')).toHaveLength(1307);
        expect(new Set(rows.map(r=>r.sourceId)).size).toBe(2807);
        expect(UGC_REGISTRY_SOURCE.observedSourceCounts.colleges).toBe(14996);
        expect(rows.every(r=>!('fees' in r)&&!('ranking' in r)&&!('courses' in r))).toBe(true);
    });
    it('paginates on the server using fixed bounded size even for enormous input',()=>{
        const initial=ugcRegistryPage();
        expect(initial.rows.length).toEqual(UGC_REGISTRY_PAGE_SIZE);
        expect(initial.total).toBe(2807);
        expect(ugcRegistryPage({page:'99999'}).query.page).toBe(initial.pages);
        expect(ugcRegistryPage({page:'999999999999'}).query.page).toBe(1);
        expect(ugcRegistryPage({page:['1','2']}).query.page).toBe(1);
        expect(ugcRegistryPage({page:'-1'}).query.page).toBe(1);
        expect(ugcRegistryPage({page:'1.5'}).query.page).toBe(1);
        expect(ugcRegistryPage({page:'2'}).rows.every(row=>!initial.rows.some(a=>a.sourceId===row.sourceId))).toBe(true);
    });
    it('keeps source kind/state filters and bounded textual queries consistent with page links',()=>{
        const result=ugcRegistryPage({kind:'university',state:'Maharashtra',q:'University'});
        expect(result.total).toBeGreaterThan(0);
        expect(result.rows.every(row=>row.kind==='university'&&row.state==='Maharashtra')).toBe(true);
        expect(ugcRegistryPageHref(result.query,2)).toBe('/official-institution-catalogue?q=University&kind=university&state=Maharashtra&page=2');
        expect(normalizeUgcRegistryQuery({q:'x'.repeat(200),kind:'unknown',state:'made up'})).toEqual({q:'x'.repeat(80),kind:'all',state:'',page:1});
        const empty=ugcRegistryPage({q:'nonesuch99999999',page:'10'});
        expect(empty.total).toBe(0);expect(empty.rows).toEqual([]);expect(empty.query.page).toBe(1);expect(empty.pages).toBe(1);
    });
    it('does not expose HTTP, credentials, capability queries, special URL schemes or malformed links',()=>{
        expect(safeUgcListedWebsite('https://www.ugc.gov.in/')).toBe('https://www.ugc.gov.in/');
        for(const value of ['http://ugc.gov.in','https://user:pass@example.org','https://example.org:4430','https://example.org/?token=secret','javascript:alert(1)','https://127.0.0.1','https://a.local','//example.org','NA','']){
            expect(safeUgcListedWebsite(value)).toBeNull();
        }
    });
});
