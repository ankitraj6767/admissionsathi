import {describe,expect,it} from 'vitest';
import raw from '../../../data/verified/general-degree-programme-evidence-2026-27.json';
import {matchGeneralDegreeEvidence,validateGeneralDegreeEvidence} from '@/lib/general-degree-programme-evidence';
describe('official computing, science and commerce programme references',()=>{
    it('pins 37 programme references, 13 schedules, 60 exact fee facts across five colleges',()=>{
        const a=validateGeneralDegreeEvidence(raw);
        expect(a.institutions.flatMap(g=>g.programmes)).toHaveLength(37);
        expect(a.institutions.flatMap(g=>g.schedules)).toHaveLength(13);
        expect(a.institutions.flatMap(g=>g.schedules.flatMap(s=>s.fees))).toHaveLength(60);
    });
    it('preserves BCA, BSc CS, MCA and BCom distinct, exact eligibility and explicitly scoped curriculum without inventing tuition',()=>{
        const psg=raw.institutions.find(g=>g.identity.sourceId==='IR-C-C-41124')!;
        expect(psg.programmes.find(p=>p.title.includes('(BCA)'))?.eligibility).toContain('HSC with Mathematics');
        expect(psg.programmes.find(p=>p.title.includes('(MCA)'))?.route).toContain('entrance score');
        expect(psg.programmes.find(p=>p.title==='B.Sc. Computer Science')?.curriculum).toContain('2025–26-and-onwards');
        expect(psg.schedules).toEqual([]);
    });
    it('preserves exact first-year programme/minor combination and four instalments; separate morning/evening',()=>{
        const sx=raw.institutions.find(g=>g.identity.sourceId==='IR-C-C-11881')!;
        expect(sx.schedules.find(s=>s.name==='Computer Science Honours with Mathematics')?.fees.map(f=>f.amountINR)).toEqual([69900,35700,36700,34200]);
        expect(sx.schedules.find(s=>s.name==='B.Com. Honours morning')?.fees[0].amountINR).toBe(44400);
        expect(sx.schedules.find(s=>s.name==='B.Com. Honours evening')?.fees[0].amountINR).toBe(61400);
    });
    it('keeps DU year/category amounts and PUC actual semester schedule distinct, no future fees inferred',()=>{
        const and=raw.institutions.find(g=>g.identity.sourceId==='IR-C-C-6380')!;
        expect(and.schedules[0].fees.map(f=>f.amountINR)).toEqual([39875,2555,38935,555,37635,655,37635,655]);
        const h=raw.institutions.find(g=>g.identity.sourceId==='IR-C-C-6425')!;
        expect(h.schedules[0].fees.map(f=>f.amountINR)).toEqual([63095,87053,795]);
        const puc=raw.institutions.find(g=>g.identity.sourceId==='IR-C-C-8308')!;
        expect(puc.schedules[0].note).toContain('semester 7 and 8 fees will be notified separately');
        expect(puc.programmes.find(p=>p.title==='B.Com.')?.route).toContain('PUCET');
        expect(puc.programmes.find(p=>p.title==='B.Sc. Physics')?.route).toContain('class-XII merit');
    });
    it('rejects near-campus/source spoof/demo/incorrect ownership and modified amounts',()=>{
        for(const g of raw.institutions){
            const i=g.identity;
            const c={_id:'id',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:'Verified ('+i.sourceId+'), '+i.rankingSource+'.'};
            expect(matchGeneralDegreeEvidence(c)?.identity.sourceId).toBe(i.sourceId);
            for(const patch of [{name:i.name+' other'},{cityName:'Other'},{ownership:'Other'},{status:'draft'},{dataSourceNote:c.dataSourceNote+' Demo'},{dataSourceNote:c.dataSourceNote.replace('.html.','.html.evil')},{contact:{website:'https://example.com/'}}])expect(matchGeneralDegreeEvidence({...c,...patch})).toBeNull();
        }
        const changed=structuredClone(raw);changed.institutions[1].schedules[0].fees[0].amountINR++;
        expect(()=>validateGeneralDegreeEvidence(changed)).toThrow('snapshot differs');
    });
});
