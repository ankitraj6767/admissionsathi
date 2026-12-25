import {describe,it,expect} from 'vitest';
import manifest from '../../../data/verified/nongovernment-regulated-programme-evidence-1.json';
import programmeManifest from '../../../data/verified/nongovernment-programme-references-1.json';
import catalogue from '../../../data/verified/official-nongovernment-institution-identities-1.json';
import {getNongovernmentRegulatedProgrammeEvidence,validateNongovernmentRegulatedProgrammeEvidence} from '@/lib/nongovernment-regulated-programme-evidence';
import {resolveProgrammeReferences} from '@/lib/programme-reference-fallback';
function profile(row=manifest.rows[0]!){
    const i=catalogue.institutions.find(x=>x.sourceId===row.sourceId)!;
    return {_id:'real-profile',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,contact:{website:i.website},
        courses:[] as unknown[],dataSourceNote:'Official institution identity ('+i.sourceId+'): '+i.governmentSource+'. Campus: '+i.locationSource+'. Rank and other metrics not verified.'};
}
describe('private/deemed regulated programme evidence',()=>{
    it('validates six exact programme sources, two historical regulator rows and no current approval',()=>{
        const d=validateNongovernmentRegulatedProgrammeEvidence(manifest);expect(d.rows).toHaveLength(6);
        expect(d.rows.filter(r=>r.evidenceKind==='historical-regulator-record')).toHaveLength(2);
        for(const row of d.rows)for(const k of ['approved','isRecognized','currentApproval','intake','seats','eligibility','courseId'])expect(row).not.toHaveProperty(k);
        const bpt=d.rows.find(r=>r.evidenceKind==='policy-conflict')!;
        expect(bpt.summary).toContain('deferred mandatory NEET appearance');expect(bpt.cycleLabel).toContain('2 March 2026');
        expect(bpt.limitation).toContain('conflict');
        expect(d.rows.find(r=>r.regulator==='PCI')?.limitation).toContain('does not establish approval for 2026–27');
        expect(d.rows.find(r=>r.regulator==='INC')?.summary).toContain('differ');
    });
    it('shows a reference only after the existing exact source-programme resolver verifies zero stored relations',async()=>{
        for(const row of manifest.rows){
            const p=profile(row),refs=await resolveProgrammeReferences(p,[],async()=>false);
            expect(getNongovernmentRegulatedProgrammeEvidence(p,[],refs)).toContainEqual(row);
            for(const exists of [true,null]){
                const blocked=await resolveProgrammeReferences(p,[],async()=>exists);
                expect(getNongovernmentRegulatedProgrammeEvidence(p,[],blocked)).toEqual([]);
            }
            expect(getNongovernmentRegulatedProgrammeEvidence(p,[],await resolveProgrammeReferences(p,[],async()=>{throw Error('unknown');}))).toEqual([]);
        }
    });
    it('suppresses mismatches and admin relations even when a source reference is supplied',async()=>{
        const p=profile(),refs=await resolveProgrammeReferences(p,[],async()=>false);
        expect(getNongovernmentRegulatedProgrammeEvidence(p,[{courseName:'admin'}],refs)).toEqual([]);
        for(const invalid of [{...p,ownership:'Government'},{...p,cityName:'Other'},{...p,status:'draft'},{...p,isDeleted:true},{...p,dataSourceNote:p.dataSourceNote+' extra'},{...p,courses:['admin']}])
            expect(getNongovernmentRegulatedProgrammeEvidence(invalid,[],refs)).toEqual([]);
        expect(getNongovernmentRegulatedProgrammeEvidence(p,[],refs.map(x=>({...x,programmeSourceUrl:'https://foreign.example/'})))).toEqual([]);
        expect(getNongovernmentRegulatedProgrammeEvidence(p,[],[...refs,...refs])).toEqual([]);
    });
    it('rejects invented current recognition, changed source, ownership mismatch or alternate programme title',()=>{
        for(const mutate of [(d:typeof manifest)=>{Object.assign(d.rows[0]!,{currentApproval:true});},(d:typeof manifest)=>{d.rows[0]!.regulatorEvidenceUrl='https://unknown.example/';},
            (d:typeof manifest)=>{d.rows[0]!.programmeName='Other degree';},(d:typeof manifest)=>{d.rows[0]!.ownership='Government';},(d:typeof manifest)=>{d.rows[1]=structuredClone(d.rows[0]!);}]) {
            const d=structuredClone(manifest);mutate(d);expect(()=>validateNongovernmentRegulatedProgrammeEvidence(d)).toThrow();
        }
        expect(programmeManifest.institutions.length).toBe(14);
    });
});
