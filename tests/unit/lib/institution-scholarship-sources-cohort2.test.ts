import {describe,expect,it} from 'vitest';
import c1 from '../../../data/verified/nirf-2025-cohort.json';
import c2 from '../../../data/verified/nirf-2025-cohort-2.json';
import c3 from '../../../data/verified/nirf-2025-cohort-3.json';
import c4 from '../../../data/verified/nirf-2025-cohort-4.json';
import c5 from '../../../data/verified/nirf-2025-cohort-5.json';
import manifest from '../../../data/verified/institution-scholarship-sources-2.json';
import {validateInstitutionScholarshipSourcesCohort2,getInstitutionScholarshipSourcesCohort2} from '@/lib/institution-scholarship-sources-cohort2';
import {getInstitutionScholarshipSources} from '@/lib/institution-scholarship-sources';
const catalogue=[...c1.institutions,...c2.institutions,...c3.institutions,...c4.institutions,...c5.institutions];
const data=validateInstitutionScholarshipSourcesCohort2(manifest);
function profile(id:string) {
    const i=catalogue.find(x=>x.sourceId===id)!;
    return {_id:'college-id',name:i.name,cityName:i.city,stateName:i.state,status:'published',isDeleted:false,
        contact:{website:i.website},dataSourceNote:'Identity and ownership reviewed; NIRF 2025 '+i.category+' #'+i.rank+' ('+id+'): '+i.rankingSource+'. Ownership: '+i.ownershipSource+'. Other profile metrics not verified.',scholarshipsHtml:'Admin-authored details'};
}
describe('institution scholarship source cohort 2',()=>{
    it('matches 15 new exact institutions, combines with prior reviewed source and preserves editor fields',()=>{
        expect(data.rows).toHaveLength(15);
        for(const row of data.rows) {
            const p=profile(row.sourceId);
            expect(getInstitutionScholarshipSourcesCohort2(p)).toEqual([row]);
            expect(getInstitutionScholarshipSources(p)).toEqual([row]);
            expect(p.scholarshipsHtml).toBe('Admin-authored details');
        }
        expect(getInstitutionScholarshipSources(profile('IR-E-U-0456'))).toHaveLength(1);
        expect(getInstitutionScholarshipSources(profile('IR-L-U-0585'))).toEqual([]);
    });
    it('fails closed for missing provenance, wrong rank source, spoof host, different campus or inactive state',()=>{
        const p=profile('IR-E-U-0490');
        for(const bad of [{...p,name:'VIT Chennai'},{...p,cityName:'Chennai'},{...p,stateName:'Other'},
            {...p,contact:{website:'https://vit.ac.in.example.org/'}},{...p,contact:{website:'https://chennai.vit.ac.in/'}},{...p,contact:{website:'https://vit.ac.in/other-campus'}},
            {...p,dataSourceNote:'No source marker'},{...p,dataSourceNote:p.dataSourceNote.replace('EngineeringRanking.html','UniversityRanking.html')},
            {...p,dataSourceNote:p.dataSourceNote.replace('EngineeringRanking.html','EngineeringRanking.html.fake')},{...p,isDeleted:true},{...p,status:'draft'}])
            expect(getInstitutionScholarshipSourcesCohort2(bad)).toEqual([]);
    });
    it('rejects modified provider source, scope, amount, deadline, institution and duplicate identity',()=>{
        for(const mutate of [
            (x:typeof manifest)=>{x.rows[0]!.sourceUrl='https://upes.ac.in.example.org/';},
            (x:typeof manifest)=>{x.rows[0]!.sourceKind='Guaranteed award';},
            (x:typeof manifest)=>{Object.assign(x.rows[0]!,{amount:123});},
            (x:typeof manifest)=>{Object.assign(x.rows[0]!,{deadline:'2027-01-01'});},
            (x:typeof manifest)=>{x.rows[0]!.institutionName='Wrong campus';},
            (x:typeof manifest)=>{x.rows[1]=structuredClone(x.rows[0]!);},
        ]) {const x=structuredClone(manifest);mutate(x);expect(()=>validateInstitutionScholarshipSourcesCohort2(x)).toThrow();}
    });
});
