import {describe,it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {clatProgrammeProspectus,matchClatProgrammeProspectus,validateClatProgrammeProspectus} from '@/lib/clat-programme-prospectus-evidence';
describe('CLAT brochure programme references',()=>{
    it('retains eight exact groups, 24 programme and 45 fee facts',()=>{
        const groups=clatProgrammeProspectus.institutions;
        expect(groups).toHaveLength(8);
        expect(groups.flatMap(g=>g.programmes)).toHaveLength(24);
        expect(groups.flatMap(g=>g.programmes.flatMap(p=>p.fees))).toHaveLength(45);
    });
    it('separates historical fees from the 2027 intake',()=>{
        expect(clatProgrammeProspectus.institutions.filter(g=>g.feeCycle==='2026–27').map(g=>g.identity.sourceId)).toEqual(['IR-L-U-0677']);
    });
    it('preserves contradictory eligibility without guessing',()=>{
        expect(clatProgrammeProspectus.institutions.find(g=>g.identity.sourceId==='IR-L-U-0600')?.programmes.find(p=>p.level==='PG')?.eligibility).toContain('55%');
        expect(clatProgrammeProspectus.institutions.find(g=>g.identity.sourceId==='IR-L-U-1035')?.programmes[0].eligibility).toContain('Confirm');
    });
    it('fails closed on modified amounts',()=>{
        const edited=structuredClone(clatProgrammeProspectus);edited.institutions[0].programmes[0].fees[0].amountINR++;
        expect(()=>validateClatProgrammeProspectus(edited)).toThrow('snapshot differs');
    });
    it('requires exact canonical source marker, campus identity and publication',()=>{
        const g=clatProgrammeProspectus.institutions[0]; const i=g.identity;
        const c={_id:'1',name:i.name,cityName:i.city,stateName:i.state,status:'published',isDeleted:false,ownership:'Government',contact:{website:i.website},dataSourceNote:'NIRF ('+i.sourceId+'): '+i.rankingSource+'.'};
        expect(matchClatProgrammeProspectus(c)).toBe(g);
        expect(matchClatProgrammeProspectus({...c,cityName:'Silvassa'})).toBeNull();
        expect(matchClatProgrammeProspectus({...c,status:'draft'})).toBeNull();
        expect(matchClatProgrammeProspectus({...c,dataSourceNote:''})).toBeNull();
        expect(matchClatProgrammeProspectus({...c,isDeleted:true})).toBeNull();
    });
});
