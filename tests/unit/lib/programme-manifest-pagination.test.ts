import { describe, expect, it } from 'vitest';
import { PROGRAMME_MANIFESTS, programmeManifestKey, feeManifestKey, programmeCoverageRows, feeCoverageRows } from '@/lib/admin/programme-manifest-coverage';
import { publicPrefetchMode } from '@/lib/public-link-prefetch';
import {
    PROGRAMME_COVERAGE_COHORTS, PROGRAMME_COVERAGE_PAGE_SIZE, parseProgrammeCoverageQuery,
    programmeCoverageHref, completeProgrammeCoverageReport, selectProgrammeCoveragePage,
} from '@/lib/admin/programme-manifest-pagination';

const manifests=PROGRAMME_MANIFESTS;
if(!manifests)throw Error('Reviewed manifests unavailable');
const snapshot={colleges:[],courses:[],categories:[],relations:[]};
function report(){
    const programmes=programmeCoverageRows(snapshot);
    return {programmes,fees:feeCoverageRows(snapshot,programmes,[])};
}
describe('bounded programme manifest coverage presentation',()=>{
    it('exposes every programme and fee key exactly once in stable source order across bounded pages',()=>{
        const programmeKeys:string[]=[];
        for(const cohort of PROGRAMME_COVERAGE_COHORTS){
            const first=parseProgrammeCoverageQuery({cohort:cohort.key});
            for(let page=1;page<=first.totalPages;page++){
                const slice=selectProgrammeCoveragePage(parseProgrammeCoverageQuery({cohort:cohort.key,page:String(page)}),null);
                expect(slice.programmes.length).toBeLessThanOrEqual(PROGRAMME_COVERAGE_PAGE_SIZE);
                expect(slice.fees).toHaveLength(0);
                programmeKeys.push(...slice.programmes.map(row=>programmeManifestKey(row.source)));
            }
        }
        expect(programmeKeys).toEqual(manifests.programmes.map(programmeManifestKey));
        const feeKeys:string[]=[];
        const first=parseProgrammeCoverageQuery({view:'fees'});
        for(let page=1;page<=first.totalPages;page++){
            const slice=selectProgrammeCoveragePage(parseProgrammeCoverageQuery({view:'fees',page:String(page)}),null);
            expect(slice.fees.length).toBeLessThanOrEqual(PROGRAMME_COVERAGE_PAGE_SIZE);
            expect(slice.programmes).toHaveLength(0);
            feeKeys.push(...slice.fees.map(row=>feeManifestKey(row.source)));
        }
        expect(feeKeys).toEqual(manifests.fees.map(feeManifestKey));
    });
    it('normalizes only scalar allowlisted view/cohort/page and does not prefetch checked routes',()=>{
        const defaultQuery=parseProgrammeCoverageQuery({});
        expect(parseProgrammeCoverageQuery({view:['fees'],cohort:'private-token',page:'001',check:['1']})).toMatchObject({view:'programmes',cohort:defaultQuery.cohort,check:false,page:1});
        const feeQuery=parseProgrammeCoverageQuery({view:'fees',page:'99999',check:'1'});
        expect(feeQuery.page).toBe(Math.ceil(manifests.fees.length/24));
        expect(feeQuery.check).toBe(true);
        const href=programmeCoverageHref('fees','private-token',feeQuery.page,true);
        expect(href).toContain('view=fees');
        expect(href).toContain('check=1');
        expect(href).not.toContain('private-token');
        expect(publicPrefetchMode(href)).toBe('none');
    });
    it('associates exact source keys after report reorder, retaining full comparison scope',()=>{
        const full=report();
        const index=completeProgrammeCoverageReport({programmes:[...full.programmes].reverse(),fees:[...full.fees].reverse()});
        expect(index?.programmes.size).toBe(manifests.programmes.length);
        expect(index?.fees.size).toBe(manifests.fees.length);
        const query=parseProgrammeCoverageQuery({view:'fees',page:'2',check:'1'});
        const page=selectProgrammeCoveragePage(query,index);
        expect(page.fees.every(({source,row})=>row?.state==='missing'&&feeManifestKey(row.source)===feeManifestKey(source))).toBe(true);
    });
    it('rejects partial, duplicate and unexpected exact source keys rather than hiding comparison conflicts',()=>{
        const full=report();
        expect(completeProgrammeCoverageReport({...full,programmes:full.programmes.slice(1)})).toBeNull();
        expect(completeProgrammeCoverageReport({...full,fees:[full.fees[0],...full.fees.slice(0,-1)]})).toBeNull();
        const bad={...full.programmes[0],source:{...full.programmes[0].source,sourceId:'different-private-id'}};
        expect(completeProgrammeCoverageReport({...full,programmes:[bad,...full.programmes.slice(1)]})).toBeNull();
    });
});
