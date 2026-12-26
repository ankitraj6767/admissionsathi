import {describe,expect,it} from 'vitest';
import data from '../../../data/verified/ranked-contact-references-6.json';
import {getRankedContactReferences} from '@/lib/ranked-contact-references';
const college=(row:typeof data.rows[number])=>({name:row.institutionName,cityName:row.city,stateName:row.state,status:'published',isDeleted:false,contact:{website:row.officialWebsite},dataSourceNote:'NIRF 2025 ('+row.sourceId+'): '+row.rankingSource+'.'});
describe('ranked contact references',()=>{
    it('resolves all 25 exact identity fingerprints and fails closed for mismatches',()=>{
        expect(data.rows).toHaveLength(25);
        for(const row of data.rows){
            const input=college(row);
            expect(getRankedContactReferences(input)).toEqual([row]);
            expect(getRankedContactReferences({...input,cityName:'Other city'})).toEqual([]);
            expect(getRankedContactReferences({...input,status:'draft'})).toEqual([]);
            expect(getRankedContactReferences({...input,isDeleted:true})).toEqual([]);
            expect(getRankedContactReferences({...input,dataSourceNote:'No source marker'})).toEqual([]);
            expect(getRankedContactReferences({...input,dataSourceNote:input.dataSourceNote+' Demo data'})).toEqual([]);
            expect(getRankedContactReferences({...input,contact:{website:'https://wrong.example/'}})).toEqual([]);
        }
    });
    it('retains exact programme and historical context, permits page-only sources',()=>{
        const nujs=data.rows.find(r=>r.sourceId==='IR-L-U-0585')!;
        expect(nujs.sourceScope).toContain('20 July 2026');
        expect(nujs.sourceUrl).toMatch(/\.pdf#page=3$/);
        expect(nujs.phone).toBeNull();
        const gn=data.rows.find(r=>r.sourceId==='IR-E-U-0139')!;
        expect(gn.email).toBeNull();
        expect(gn.phone).toBeNull();
        expect(data.rows.every(r=>!r.phone||/^\+91(?:(?:431|542|661|326|824|141|771|294|671|612)\d{7}|(?:1905|1262)\d{6})$/.test(r.phone))).toBe(true);
    });
});
