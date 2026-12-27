import { describe,it,expect } from 'vitest';
import manifest from '../../../data/verified/clat-2026-round1-course-crosswalk.json';
import programmes1 from '../../../data/verified/programmes-1.json';
import programmes2 from '../../../data/verified/programmes-2.json';
import mapping from '../../../data/verified/programmes-2-mapping.json';
import { COURSE_SEEDS } from '@/db/seeds/data/course.data';
import { matchClatHistoricalCourseCoverage,validateClatCourseCrosswalk } from '@/lib/clat-course-crosswalk';
import { parseClatFilters as parseUg,queryClatRows as queryUg } from '@/lib/clat-historical-ranks';
import { parseClatFilters as parsePg,queryClatRows as queryPg } from '@/lib/clat-pg-historical-ranks';
const exact=(slug:string)=>({...manifest.canonicalEntries.find(e=>e.identity.slug===slug)!.identity,status:'published',isDeleted:false});
describe('exact CLAT 2026 Round I historical course cross-references',()=>{
    it('matches explicit canonical and source-programme identity and same-cycle proof, with no WBNUJS UG alias',()=>{
        const m=validateClatCourseCrosswalk(manifest);expect(m.canonicalEntries.map(e=>e.identity.slug)).toEqual(['ba-llb','llm']);expect(m.sources).toHaveLength(7);
        for(const e of m.canonicalEntries){expect(COURSE_SEEDS.find(r=>r.slug===e.identity.slug)).toMatchObject({slug:e.identity.slug,name:e.identity.name,level:e.identity.level,durationMonths:e.identity.durationMonths,categorySlug:'law'});
            for(const s of e.historicalScopes){const cohort=s.reviewedProgramme.sourceManifest==='programmes-1.json'?programmes1:programmes2;
                const inst=cohort.institutions.find(i=>i.sourceId===s.institution.sourceId)!;expect(inst).toMatchObject(s.institution);
                const pr=inst.programmes.find(p=>p.programmeName===s.reviewedProgramme.title)!;expect(pr).toMatchObject({durationMonths:e.identity.durationMonths,programmeSourceUrl:s.reviewedProgramme.programmeSourceUrl,admissionsUrl:s.reviewedProgramme.admissionsUrl});
                if(cohort===programmes2)expect(mapping.programmeMappings.find(r=>r.sourceId===s.institution.sourceId&&r.exactProgrammeName===s.reviewedProgramme.title)).toMatchObject({canonicalCourseSlug:e.identity.slug,canonicalCourseName:e.identity.name,level:e.identity.level,durationMonths:e.identity.durationMonths,categorySlug:'law'});
                for(const ref of s.cycleIdentityEvidence){const source=m.sources.find(x=>x.id===ref.sourceId)!;expect(source.sha256).toMatch(/^[a-f0-9]{64}$/);expect(ref.pages.every(p=>p>=1&&typeof source.pdfPages==='number'&&p<=source.pdfPages)).toBe(true);}
            }
        }
        expect(m.withheld.map(r=>[r.scope,r.entryId])).toEqual([['UG',5],['UG',6]]);
        expect(m.canonicalEntries[1].historicalScopes[1].cycleIdentityEvidence).toContainEqual({sourceId:'nalsar-ibl',pages:[3]});
        expect(m.canonicalEntries[1].historicalScopes[2].cycleIdentityEvidence).toContainEqual({sourceId:'wbnujs-notice',pages:[1]});
    });
    it('links only exact aggregate programme filter and all 68 rows, 64 numeric AIR values, no personal scope or rank preset',()=>{
        const scopes=[...matchClatHistoricalCourseCoverage(exact('ba-llb'))!.scopes,...matchClatHistoricalCourseCoverage(exact('llm'))!.scopes];
        expect(scopes.map(s=>[s.scope,s.allocationEvidence.entryId])).toEqual([['UG',1],['UG',2],['PG',1],['PG',2],['PG',4]]);
        let count=0,numeric=0;
        for(const scope of scopes){const u=new URL(scope.href,'https://fixture.invalid');expect([...u.searchParams.keys()]).toEqual(['programme']);expect(u.pathname).toBe(scope.scope==='UG'?'/clat-historical-ranks':'/clat-pg-historical-ranks');
            const parse=scope.scope==='UG'?parseUg:parsePg,query=scope.scope==='UG'?queryUg:queryPg;
            const f=parse(Object.fromEntries(u.searchParams));expect(f).toEqual({entryId:scope.allocationEvidence.entryId,reservation:'',type:'',page:1,invalid:false});
            const first=query(f);const rows=Array.from({length:first.pageCount},(_,i)=>query({...f,page:i+1}).rows).flat();
            expect(rows).toHaveLength(scope.allocationEvidence.reservationRows);expect(rows.every(r=>r.programme===scope.allocationEvidence.literalLabel&&r.sourceUrl===scope.allocationEvidence.sourceUrl)).toBe(true);
            expect(rows.filter(r=>typeof r.air==='string'&&/^\d+$/.test(r.air))).toHaveLength(scope.allocationEvidence.numericAirValues);count+=rows.length;numeric+=scope.allocationEvidence.numericAirValues;
        }
        expect([count,numeric]).toEqual([68,64]);
    });
    it('rejects malformed/changed catalogue identities, BBA LL.B. or generic LLB substitution, and any altered reviewed scope',()=>{
        const c=exact('ba-llb');for(const patch of [{name:'BBA LLB'},{name:'B.A. LL.B. (Hons)'},{slug:'bba-llb'},{slug:'llb'},{durationMonths:36},{durationMonths:'60'},{level:'Undergraduate'},{level:['Integrated']},{categoryName:'Management'},{isDeleted:true},{isDeleted:undefined},{status:'draft'},{status:['published']}])expect(matchClatHistoricalCourseCoverage({...c,...patch})).toBeNull();
        expect(matchClatHistoricalCourseCoverage({...exact('llm'),durationMonths:24})).toBeNull();const changed=structuredClone(manifest);changed.canonicalEntries[0].historicalScopes[0].allocationEvidence.entryId=5;expect(()=>validateClatCourseCrosswalk(changed)).toThrow();
    });
});
