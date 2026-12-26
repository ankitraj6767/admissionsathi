import {describe,expect,it} from 'vitest';
import data from '../../../data/verified/ranked-campus-media-4.json';
import {getRankedCampusMedia} from '@/lib/ranked-campus-media';
const college=(row:typeof data.rows[number])=>({name:row.institutionName,cityName:row.city,stateName:row.state,ownership:row.ownership,status:'published',isDeleted:false,contact:{website:row.officialWebsite},dataSourceNote:'NIRF 2025 ('+row.sourceId+'): '+row.rankingSource+'.'});
describe('ranked campus media source links',()=>{
    it('resolves all 25 exact published fingerprints only',()=>{
        expect(data.rows).toHaveLength(25);
        for(const row of data.rows){
            const input=college(row);
            expect(getRankedCampusMedia(input)).toEqual([row]);
            expect(getRankedCampusMedia({...input,cityName:'Other city'})).toEqual([]);
            expect(getRankedCampusMedia({...input,ownership:'Other'})).toEqual([]);
            expect(getRankedCampusMedia({...input,status:'draft'})).toEqual([]);
            expect(getRankedCampusMedia({...input,isDeleted:true})).toEqual([]);
            expect(getRankedCampusMedia({...input,dataSourceNote:'No marker'})).toEqual([]);
            expect(getRankedCampusMedia({...input,dataSourceNote:input.dataSourceNote+' Demo data'})).toEqual([]);
            expect(getRankedCampusMedia({...input,contact:{website:'https://wrong.example/'}})).toEqual([]);
        }
    });
    it('keeps precise historical PDF page and named campus scope',()=>{
        const jodhpur=data.rows.find(r=>r.sourceId==='IR-E-U-0395')!;
        expect(jodhpur.sourceUrl).toMatch(/\.pdf#page=3$/);
        expect(jodhpur.sourceScope).toContain('Historical');
        const bits=data.rows.find(r=>r.sourceId==='IR-P-U-0391')!;
        expect(bits.sourceScope).toContain('not Goa, Hyderabad or Dubai');
        expect(data.rows.every(r=>r.sourceUrl.startsWith('https://'))).toBe(true);
        expect(data.rows.every(r=>!('photos'in r)&&!('thumbnail'in r)&&!('embed'in r))).toBe(true);
    });
});
