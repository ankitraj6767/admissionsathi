import { describe,expect,it } from 'vitest';
import manifest from '../../../data/verified/rank-neutral-institution-scholarship-sources-1.json';
import first from '../../../data/verified/official-institution-identities-1.json';
import second from '../../../data/verified/official-institution-identities-2.json';
import { getRankNeutralInstitutionScholarshipSources,validateRankNeutralInstitutionScholarshipSources } from '@/lib/rank-neutral-institution-scholarship-sources';
import { getInstitutionScholarshipSources } from '@/lib/institution-scholarship-sources';
const ids=[...first.institutions,...second.institutions];
function profile(row=manifest.rows[0]!){
    const id=ids.find(i=>i.sourceId===row.sourceId)!;
    return {_id:'test-profile',name:id.name,cityName:id.city,stateName:id.state,status:'published',isDeleted:false,
        contact:{website:id.website},
        dataSourceNote:'Official institution identity ('+id.sourceId+'): '+id.governmentSource+'. Campus: '+id.locationSource+'. Rank and other metrics not verified.'};
}
describe('rank-neutral institution scholarship sources',()=>{
    it('matches all 15 exact distinct government-listed identities using the existing reference display',()=>{
        const {rows}=validateRankNeutralInstitutionScholarshipSources(manifest);
        expect(rows).toHaveLength(15);
        for(const row of rows){
            expect(getRankNeutralInstitutionScholarshipSources(profile(row))).toEqual([row]);
            expect(getInstitutionScholarshipSources(profile(row))).toEqual([row]);
            expect(row).not.toHaveProperty('amount');
            expect(row).not.toHaveProperty('eligibility');
        }
    });
    it('fails closed on profile, status, campus or provenance conflict',()=>{
        const p=profile();
        for(const bad of [{...p,_id:''},{...p,name:p.name+' Other'},{...p,cityName:'Yupia'},{...p,stateName:'Wrong'},
            {...p,contact:{website:'https://nitap.ac.in.evil.example/'}},{...p,contact:{website:'http://nitap.ac.in/'}},
            {...p,status:'draft'},{...p,isDeleted:true},{...p,isDeleted:undefined},
            {...p,dataSourceNote:p.dataSourceNote+' other'},{...p,dataSourceNote:'Demo data '+p.dataSourceNote},
            {...p,dataSourceNote:p.dataSourceNote.replace('Campus:','Other:')}])expect(getRankNeutralInstitutionScholarshipSources(bad)).toEqual([]);
    });
    it('rejects altered policy and URLs and does not infer money or eligibility',()=>{
        const altered=structuredClone(manifest);
        altered.rows[0]!.sourceUrl='https://fake.example/';
        expect(()=>validateRankNeutralInstitutionScholarshipSources(altered)).toThrow();
        expect(()=>validateRankNeutralInstitutionScholarshipSources({...manifest,rows:[{...manifest.rows[0],amount:100},...manifest.rows.slice(1)]})).toThrow();
    });
    it('preserves admin data and source limitations',()=>{
        const p={...profile(),scholarshipsHtml:'<p>Editor policy</p>'};
        const before=structuredClone(p);
        expect(getInstitutionScholarshipSources(p)).toHaveLength(1);
        expect(p).toEqual(before);
        expect(manifest.rows.find(r=>r.sourceId==='issuer-nit-sikkim')?.cycleLabel).toContain('Historical');
        expect(manifest.rows.find(r=>r.sourceId==='issuer-central-university-andhra-pradesh')?.cycleLabel).toContain('batch onwards');
        expect(manifest.rows.find(r=>r.sourceId==='issuer-manipur-university')?.reviewNote).toContain('claim or renewal');
    });
});
