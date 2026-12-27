import {describe,expect,it} from 'vitest';
import data from '../../../data/verified/ranked-campus-media-4.json';
import data5 from '../../../data/verified/ranked-campus-media-5.json';
import data6 from '../../../data/verified/ranked-campus-media-6.json';
import {getRankedCampusMedia,getRankedCampusMediaReviewedOn,validateRankedCampusMedia5,validateRankedCampusMedia6} from '@/lib/ranked-campus-media';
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

describe('independent exact source-only campus media cohort5',()=>{
    it('resolves four reviewed live identity fingerprints, preserving old cohort dates',()=>{
        expect(validateRankedCampusMedia5(data5)).toBe(true);
        expect(data5.rows.map(r=>r.sourceId)).toEqual(['IR-A-U-0626','IR-E-U-0092','IR-E-U-0202','IR-E-U-0207']);
        for(const row of data5.rows){
            const p=college(row),matches=getRankedCampusMedia(p);
            expect(matches).toEqual([row]);
            expect(getRankedCampusMediaReviewedOn(matches[0]!)).toBe('2026-12-28');
            expect(getRankedCampusMedia({...p,dataSourceNote:'No marker'})).toEqual([]);
            expect(getRankedCampusMedia({...p,cityName:'Other city'})).toEqual([]);
            expect(getRankedCampusMedia({...p,contact:{website:'https://wrong.example/'}})).toEqual([]);
            expect(getRankedCampusMedia({...p,status:'draft'})).toEqual([]);
            expect(getRankedCampusMedia({...p,isDeleted:true})).toEqual([]);
        }
        expect(getRankedCampusMediaReviewedOn(getRankedCampusMedia(college(data.rows[0]!))[0]!)).toBe('2026-12-27');
    });
    it('rejects duplicate, altered exact URL, http and invented review dates',()=>{
        for(const mutate of [
            (m:typeof data5)=>{m.rows[0]!.sourceUrl='https://evil.example/path';},
            (m:typeof data5)=>{m.rows[0]!.sourceUrl='http://www.spabhopal.ac.in/Studios.aspx';},
            (m:typeof data5)=>{m.rows[1]=m.rows[0]!;},
            (m:typeof data5)=>{m.reviewedOn='2027-01-01';},
            (m:typeof data5)=>{m.rows[3]!.sourceUrl=m.rows[3]!.sourceUrl.replace('#page=1','#page=2');}
        ]){
            const altered=structuredClone(data5);mutate(altered);expect(validateRankedCampusMedia5(altered)).toBe(false);
        }
        expect(data5.rows.every(r=>!('photos'in r)&&!('thumbnail'in r)&&!('embed'in r))).toBe(true);
    });
});

describe('cohort6 exact historical issuer photograph-document references',()=>{
    it('resolves four exact profiles and four precise historical PDF pages, no claimed media asset',()=>{
        expect(validateRankedCampusMedia6(data6)).toBe(true);
        expect(data6.rows.map(r=>r.sourceId)).toEqual(['IR-E-U-0906','IR-G-U-0336','IR-O-U-0050','IR-O-U-0196']);
        for(const row of data6.rows){
            const p=college(row),matches=getRankedCampusMedia(p);
            expect(matches).toEqual([row]);
            expect(getRankedCampusMediaReviewedOn(matches[0]!)).toBe('2026-12-28');
            expect(row.kind).toBe('photo-document');
            expect(row.sourceUrl).toMatch(/\.pdf#page=[14]$/);
            expect(row.sourceScope).toContain('Historical');
            expect(getRankedCampusMedia({...p,dataSourceNote:'No marker'})).toEqual([]);
            expect(getRankedCampusMedia({...p,cityName:'Other city'})).toEqual([]);
            expect(getRankedCampusMedia({...p,contact:{website:'https://wrong.example/'}})).toEqual([]);
            expect(getRankedCampusMedia({...p,status:'draft'})).toEqual([]);
            expect(getRankedCampusMedia({...p,isDeleted:true})).toEqual([]);
        }
        expect(data6.rows.every(r=>!('photos'in r)&&!('thumbnail'in r)&&!('embed'in r))).toBe(true);
    });
    it('rejects altered exact page, unapproved asset, duplicate and another campus',()=>{
        for(const mutate of [
            (m:typeof data6)=>{m.rows[0]!.sourceUrl=m.rows[0]!.sourceUrl.replace('#page=4','#page=5');},
            (m:typeof data6)=>{m.rows[0]!.sourceUrl='https://iitjammu.ac.in/campus.jpg';},
            (m:typeof data6)=>{m.rows[0]!.city='Paloura';},
            (m:typeof data6)=>{m.rows[1]=m.rows[0]!;}
        ]){
            const altered=structuredClone(data6);mutate(altered);expect(validateRankedCampusMedia6(altered)).toBe(false);
        }
    });
});
