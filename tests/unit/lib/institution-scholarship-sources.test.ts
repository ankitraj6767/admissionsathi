import { describe, expect, it } from 'vitest';
import p1 from '../../../data/verified/programmes-1.json';
import p2 from '../../../data/verified/programmes-2.json';
import p3 from '../../../data/verified/programmes-3.json';
import manifest from '../../../data/verified/institution-scholarship-sources-1.json';
import { validateProgrammeReferences } from '@/lib/programme-reference-fallback';
import { getInstitutionScholarshipSources, validateInstitutionScholarshipSources } from '@/lib/institution-scholarship-sources';
const institutions=validateProgrammeReferences([p1,p2,p3]);
const data=validateInstitutionScholarshipSources(manifest);
function profile(sourceId:string) {
    const i=institutions.find(i=>i.sourceId===sourceId)!;
    return {_id:'college-id',name:i.institutionName,cityName:i.city,stateName:i.state,ownership:i.sourceId==='IR-D-C-45654'?'Private':undefined,status:'published',isDeleted:false,
        contact:{website:i.officialWebsite},dataSourceNote:'Source ('+i.sourceId+'): '+i.rankingSource+'. Verified.',courses:['editor-programme']};
}
describe('official institution aid source references',()=>{
    it('every one of the 15 source references matches only the exact verified institution, independent of editor programmes',()=>{
        expect(data.rows).toHaveLength(15);
        for(const row of data.rows) expect(getInstitutionScholarshipSources(profile(row.sourceId))).toEqual([row]);
        expect(getInstitutionScholarshipSources(profile('IR-L-U-0585'))).toEqual([]);
    });
    it('rejects fake/mismatched identity, other city or state, spoof domain, absent provenance, inactive or deleted college',()=>{
        const p=profile(data.rows[0]!.sourceId);
        for(const bad of [{...p,name:'Another college'},{...p,cityName:'Wrong city'},{...p,stateName:'Wrong state'},
            {...p,contact:{website:'https://www.iitm.ac.in.example.org/'}},{...p,dataSourceNote:'No exact ranking identity'},
            {...p,status:'draft'},{...p,isDeleted:true}]) expect(getInstitutionScholarshipSources(bad)).toEqual([]);
        const jamia=profile('IR-P-U-0107');
        expect(getInstitutionScholarshipSources({...jamia,contact:{website:'https://www.jamiahamdard.ac.in/'}})).toHaveLength(1);
        expect(getInstitutionScholarshipSources({...jamia,contact:{website:'https://www.jamiahamdard.ac.in/wrong'}})).toEqual([]);
    });
    it('rejects altered labels, source substitution, duplicate identity, fabricated eligibility and dates',()=>{
        for(const mutate of [
            (x:typeof manifest)=>{x.rows[0]!.sourceUrl='https://iitm.ac.in.example.org/';},
            (x:typeof manifest)=>{Object.assign(x.rows[0]!,{amount:100000});},
            (x:typeof manifest)=>{Object.assign(x.rows[0]!,{cycleLabel:'2027 guaranteed'});},
            (x:typeof manifest)=>{x.rows[1]=structuredClone(x.rows[0]!);},
            (x:typeof manifest)=>{x.rows[0]!.institutionName='Wrong institute';},
        ]){const x=structuredClone(manifest);mutate(x);expect(()=>validateInstitutionScholarshipSources(x)).toThrow();}
    });
});
