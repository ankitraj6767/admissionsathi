import { describe, expect, it } from 'vitest';
import { publicPrefetchMode } from '@/lib/public-link-prefetch';
import { buildManifestCoverage, MANIFEST_COHORTS, MANIFEST_TOTAL } from '@/lib/admin/manifest-coverage';
import {
    completeManifestCoverageReport, manifestCoverageHref, parseManifestCoverageQuery, selectManifestCoveragePage, MANIFEST_COVERAGE_PAGE_SIZE,
} from '@/lib/admin/manifest-coverage-pagination';

describe('manifest coverage bounded presentation', () => {
    it('keeps all source rows addressable exactly once across stable cohort pages', () => {
        let sourceCount = 0;
        for (const cohort of MANIFEST_COHORTS) {
            const first = parseManifestCoverageQuery({ cohort: cohort.key });
            const collected = [];
            for(let page=1;page<=first.totalPages;page++){
                const query = parseManifestCoverageQuery({cohort:cohort.key,page:String(page)});
                const slice = selectManifestCoveragePage(query,null);
                expect(slice.rows.length).toBeLessThanOrEqual(MANIFEST_COVERAGE_PAGE_SIZE);
                expect(slice.start).toBe((page-1)*MANIFEST_COVERAGE_PAGE_SIZE+1);
                collected.push(...slice.rows.map(row=>row.source.institution.sourceId));
            }
            expect(collected).toEqual(cohort.sources.map(source=>source.institution.sourceId));
            sourceCount+=collected.length;
        }
        expect(sourceCount).toBe(MANIFEST_TOTAL);
    });
    it('validates cohort and page input, retains explicit check only', () => {
        const first = MANIFEST_COHORTS[0];
        expect(parseManifestCoverageQuery({cohort:'unknown-private',page:'999999',check:['1']}).cohort).toBe(first);
        expect(parseManifestCoverageQuery({page:'999999'}).page).toBe(Math.ceil(first.sources.length/MANIFEST_COVERAGE_PAGE_SIZE));
        for(const page of ['0','-1','2.5','1e2','0002','1000000', ['2']])expect(parseManifestCoverageQuery({page}).page).toBe(1);
        expect(parseManifestCoverageQuery({check:['1']}).check).toBe(false);
        expect(manifestCoverageHref(first.key,2,true)).toContain('check=1');
        expect(publicPrefetchMode(manifestCoverageHref(first.key,2,true))).toBe('none');
        expect(manifestCoverageHref('private-token',1)).not.toContain('private-token');
        expect(manifestCoverageHref(first.key,1,false)).not.toContain('check=');
    });
    it('retains complete global comparison scope and exact row association on every page', () => {
        const report = buildManifestCoverage([],[]);
        expect(completeManifestCoverageReport(report)).toBe(report);
        expect(Object.values(report.counts).reduce((a,b)=>a+b,0)).toBe(MANIFEST_TOTAL);
        for(const cohort of MANIFEST_COHORTS){
            const query = parseManifestCoverageQuery({cohort:cohort.key,page:'99999',check:'1'});
            const slice = selectManifestCoveragePage(query,report);
            expect(slice.rows.every(({source,row})=>row?.source.institution.sourceId===source.institution.sourceId&&row?.state==='missing')).toBe(true);
        }
    });
    it('fails closed for missing, misassociated or duplicate cohort rows', () => {
        const report=buildManifestCoverage([],[]);
        expect(completeManifestCoverageReport({...report,cohorts:report.cohorts.slice(1)})).toBeNull();
        const first={...report.cohorts[0],rows:[...report.cohorts[0].rows].reverse()};
        expect(completeManifestCoverageReport({...report,cohorts:[first,...report.cohorts.slice(1)]})).toBeNull();
        expect(completeManifestCoverageReport({...report,cohorts:[report.cohorts[0],...report.cohorts.slice(0,-1)]})).toBeNull();
    });
});
