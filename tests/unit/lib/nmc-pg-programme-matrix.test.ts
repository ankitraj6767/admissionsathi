import { describe,expect,it } from 'vitest';
import raw from '../../../data/verified/nmc-pg-programme-matrix-2026-27.json';
import { validateNmcPgMatrix,nmcPgSummary,parseNmcPgFilters,searchNmcPgMatrix,nmcPgPageHref } from '@/lib/nmc-pg-programme-matrix';
import { matchNmcPgProgrammes,validateNmcPgProfileEvidence } from '@/lib/nmc-pg-profile-evidence';
import profile from '../../../data/verified/nmc-pg-profile-evidence-2026-27.json';
describe('NMC PG 2026–27 source matrix',()=>{
    it('reconciles every source row and exact approved-seat footer, without counting course titles as offerings',()=>{
        const m=validateNmcPgMatrix(raw);
        expect(m.records).toHaveLength(10476);
        expect(m.records.reduce((sum,r)=>sum+r[5],0)).toBe(68305);
        expect(nmcPgSummary).toMatchObject({rowCount:10476,reportedSeats:68305,titleStringCount:62,institutionCodeCount:718,nonstandardCodeRows:7,asOf:'2026-11-06'});
        expect(m.records[0]).toEqual([1,8,0,0,0,1]);
        const last=searchNmcPgMatrix(parseNmcPgFilters({page:'99999'}));
        expect(last.last).toBe(10476);expect(last.rows.at(-1)).toMatchObject({serial:10476,page:231,seats:3,collegeCode:'GJ/042/P/5'});
    });
    it('retains unusual printed codes and explicit one long-duration course without guessing degree or duration',()=>{
        expect(searchNmcPgMatrix(parseNmcPgFilters({code:'1-New PG Stand'})).total).toBe(6);
        expect(searchNmcPgMatrix(parseNmcPgFilters({code:'2-New PG Stand'})).total).toBe(1);
        const long=searchNmcPgMatrix(parseNmcPgFilters({type:'Long Duration Courses'}));
        expect(long.rows).toHaveLength(1);expect(long.rows[0]).toMatchObject({serial:9356,programme:'M.Ch. Neuro Surgery (6 years)',seats:2});
    });
    it('bounds server results, preserves exact filters and rejects array or invented filters',()=>{
        expect(searchNmcPgMatrix(parseNmcPgFilters({})).rows).toHaveLength(24);
        expect(searchNmcPgMatrix(parseNmcPgFilters({q:'MD anaesthesiology'})).total).toBeGreaterThan(0);
        const filters=parseNmcPgFilters({q:'medicine',state:'Tamil Nadu',code:'TN/008/P/4',page:'2'});
        expect(nmcPgPageHref(filters,2)).toBe('/official-medical-pg-programmes?q=medicine&state=Tamil+Nadu&code=TN%2F008%2FP%2F4&page=2');
        const result=searchNmcPgMatrix(filters);expect(result.total).toBeGreaterThan(0);expect(result.rows.every(r=>r.collegeCode==='TN/008/P/4'&&r.state==='Tamil Nadu')).toBe(true);
        expect(parseNmcPgFilters({q:['a','b'],code:'invented',state:'invalid',type:'bad',page:'-1'})).toEqual({q:'',state:'',type:'',page:1,code:''});
        for(const q of ['private@example.invalid','https://example.invalid','token=secret','a'.repeat(161)])expect(parseNmcPgFilters({q}).q).toBe('');
        expect(searchNmcPgMatrix(parseNmcPgFilters({q:'not-a-real-programme-09834'})).total).toBe(0);
    });
    it('matches only five exact canonical profiles and refuses stale or ambiguous identity',()=>{
        let count=0;
        for(const i of raw.profileMatches){
            const college={_id:'id',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:i.exactSourceMarker};
            const match=matchNmcPgProgrammes(college);expect(match?.code).toBe(i.code);count+=match?.rows.length??0;
            expect(match?.rows.every(r=>r.collegeCode===i.code)).toBe(true);
            for(const patch of [{cityName:'Other city'},{ownership:'Other'},{dataSourceNote:'fake source'},{isDeleted:true},{status:'draft'},{contact:{website:'https://example.invalid/'}},{name:'Other medical college'}])expect(matchNmcPgProgrammes({...college,...patch})).toBeNull();
        }
        expect(count).toBe(105);
        for(const p of validateNmcPgProfileEvidence(profile).profiles){
            const source=raw.records.filter(r=>r[2]===p.identity.sourceInstitutionIndex);
            expect(p.rows).toEqual(source.map(([serial,page,,title,type,seats])=>({serial,page,programme:raw.programmes[title],type:raw.courseTypes[type],seats})));
        }
    });
    it('fails closed for altered source facts and changed exact links',()=>{
        const m=structuredClone(raw);m.records[0][5]=2;expect(()=>validateNmcPgMatrix(m)).toThrow(/matrix differs/);
        const changed=structuredClone(raw);changed.profileMatches[0].name='other';expect(()=>validateNmcPgMatrix(changed)).toThrow(/matrix differs/);
    });
});
