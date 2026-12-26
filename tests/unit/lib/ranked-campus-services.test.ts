import {describe,expect,it} from 'vitest';
import data from '../../../data/verified/ranked-campus-services-2.json';
import {getRankedCampusServices} from '@/lib/ranked-campus-services';

const college=(row:typeof data.rows[number])=>({name:row.institutionName,cityName:row.city,stateName:row.state,status:'published',isDeleted:false,contact:{website:row.officialWebsite},dataSourceNote:'NIRF 2025 ('+row.sourceId+'): '+row.rankingSource+'.'});
describe('ranked campus services',()=>{
    it('resolves all 18 exact identity/source fingerprints only',()=>{
        expect(data.rows).toHaveLength(18);
        for(const row of data.rows){
            const input=college(row);
            expect(getRankedCampusServices(input)).toEqual([row]);
            expect(getRankedCampusServices({...input,cityName:'Other city'})).toEqual([]);
            expect(getRankedCampusServices({...input,status:'in_review'})).toEqual([]);
            expect(getRankedCampusServices({...input,isDeleted:true})).toEqual([]);
            expect(getRankedCampusServices({...input,dataSourceNote:input.dataSourceNote+' Demo data'})).toEqual([]);
            expect(getRankedCampusServices({...input,contact:{website:'https://wrong.example/'}})).toEqual([]);
            expect(getRankedCampusServices({...input,facilities:['Admin facility']})).toEqual([]);
            expect(getRankedCampusServices({...input,hostelAvailable:true})).toEqual([]);
            expect(getRankedCampusServices({...input,hostelFeeRange:{min:0}})).toEqual([]);
        }
    });
    it('keeps historical source context and explicit accommodation limitations',()=>{
        const ism=data.rows.find(r=>r.sourceId==='IR-E-U-0205')!;
        expect(ism.campusScope).toContain('historical UG Admissions 2025–26');
        expect(ism.sourceUrl).toMatch(/\.pdf#page=18$/);
        expect(data.rows.find(r=>r.sourceId==='IR-E-U-0378')?.reviewNote).toContain('depends on availability');
        expect(data.rows.every(r=>r.sourceUrl.startsWith('https://'))).toBe(true);
    });
});
