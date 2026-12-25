import {describe,it,expect} from 'vitest';
import manifest from '../../../data/verified/nongovernment-institution-financial-aid-1.json';
import catalogue from '../../../data/verified/official-nongovernment-institution-identities-1.json';
import {getNongovernmentInstitutionFinancialAid,validateNongovernmentInstitutionFinancialAid} from '@/lib/nongovernment-institution-financial-aid';
import {getInstitutionScholarshipSources} from '@/lib/institution-scholarship-sources';
function profile(row=manifest.rows[0]!){
    const id=catalogue.institutions.find(i=>i.sourceId===row.sourceId)!;
    return {_id:'real-record',name:row.institutionName,cityName:row.city,stateName:row.state,ownership:row.ownership,status:'published',isDeleted:false,
        contact:{website:row.officialWebsite},scholarshipsHtml:null as string|null,
        dataSourceNote:'Official institution identity ('+row.sourceId+'): '+id.governmentSource+'. Campus: '+id.locationSource+'. Rank and other metrics not verified.'};
}
describe('private / deemed institutional financial aid source references',()=>{
    it('validates 15 unique reviewed issuer references, including a deemed identity, no stored aid or fee claims',()=>{
        const data=validateNongovernmentInstitutionFinancialAid(manifest);
        expect(data.rows).toHaveLength(15);
        expect(new Set(data.rows.map(r=>r.sourceId)).size).toBe(15);
        expect(data.rows.some(r=>r.ownership==='Deemed')).toBe(true);
        for(const row of data.rows){
            expect(getNongovernmentInstitutionFinancialAid(profile(row))).toEqual([row]);
            expect(getInstitutionScholarshipSources(profile(row))).toEqual([row]);
            for(const key of ['amount','amountMax','currency','tuition','feeRange','programmeId','eligibility','isOpen','rankingSource'])expect(row).not.toHaveProperty(key);
        }
    });
    it('rejects wrong ownership, campus, marker, publication, and website',()=>{
        const p=profile();
        for(const invalid of [{...p,_id:null},{...p,ownership:undefined},{...p,ownership:'Government'},{...p,ownership:'Deemed'},
            {...p,name:p.name+' Campus'},{...p,cityName:'Chennai'},{...p,stateName:'Other'},{...p,status:'draft'},{...p,isDeleted:true},{...p,isDeleted:undefined},
            {...p,contact:{website:'https://krea.edu.in.evil.example/'}},{...p,contact:{website:'https://krea.edu.in/other'}},{...p,contact:{website:'http://krea.edu.in/'}},
            {...p,dataSourceNote:p.dataSourceNote+' extra'},{...p,dataSourceNote:'Demo data '+p.dataSourceNote}]){
            expect(getNongovernmentInstitutionFinancialAid(invalid)).toEqual([]);
            expect(getInstitutionScholarshipSources(invalid)).toEqual([]);
        }
    });
    it('leaves administrator scholarship content in control',()=>{
        const p={...profile(),scholarshipsHtml:'<p>Administrator approved scholarship terms</p>'};
        const before=structuredClone(p);
        expect(getInstitutionScholarshipSources(p)).toEqual([]);
        expect(p).toEqual(before);
    });
    it('distinguishes named programme, first-semester, historical and upcoming-cycle source scope',()=>{
        expect(manifest.rows.find(r=>r.sourceId.includes('ashoka'))?.cycleLabel).toContain('August 2027');
        expect(manifest.rows.find(r=>r.sourceId.includes('kk-university'))?.cycleLabel).toContain('first-semester');
        expect(manifest.rows.find(r=>r.sourceId.includes('nirma'))?.cycleLabel).toContain('MBA phase');
        expect(manifest.rows.find(r=>r.sourceId.includes('baddi'))?.cycleLabel).toContain('2025–26 (historical)');
        expect(manifest.rows.find(r=>r.sourceId.includes('azim-premji'))?.cycleLabel).toContain('applicable campus');
    });
    it('rejects invented financial terms, modified source, ownership edit and duplicate identity',()=>{
        for(const mutate of [(d:typeof manifest)=>{Object.assign(d.rows[0]!,{amount:1000});},(d:typeof manifest)=>{d.rows[0]!.sourceUrl='https://unknown.example/';},
            (d:typeof manifest)=>{d.rows[0]!.ownership='Government';},(d:typeof manifest)=>{d.rows[1]=structuredClone(d.rows[0]!);}]){
            const d=structuredClone(manifest);mutate(d);expect(()=>validateNongovernmentInstitutionFinancialAid(d)).toThrow();
        }
    });
});
