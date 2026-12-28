import {describe,expect,it} from 'vitest';
import data from '../../../data/verified/ranked-campus-media-4.json';
import data5 from '../../../data/verified/ranked-campus-media-5.json';
import data6 from '../../../data/verified/ranked-campus-media-6.json';
import data7 from '../../../data/verified/ranked-campus-media-7.json';
import data8 from '../../../data/verified/ranked-campus-media-8.json';
import data9 from '../../../data/verified/ranked-campus-media-9.json';
import {getRankedCampusMedia,getRankedCampusMediaReviewedOn,validateRankedCampusMedia5,validateRankedCampusMedia6,validateRankedCampusMedia7,validateRankedCampusMedia8,validateRankedCampusMedia9} from '@/lib/ranked-campus-media';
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

describe('cohort7 exact issuer photograph documents and named Srinagar campus tour',()=>{
    it('resolves five exact published profiles, no older cohort overrides and no copied media',()=>{
        expect(validateRankedCampusMedia7(data7)).toBe(true);
        expect(data7.rows.map(r=>r.sourceId)).toEqual(['IR-M-U-1006','IR-O-U-0392','IR-G-U-0060','IR-L-U-1035','IR-E-U-0197']);
        expect(data7.rows.filter(r=>r.kind==='photo-document')).toHaveLength(4);
        expect(data7.rows.filter(r=>r.kind==='campus-tour-page')).toHaveLength(1);
        for(const row of data7.rows){
            const p=college(row);
            expect(getRankedCampusMedia(p)).toEqual([row]);
            expect(getRankedCampusMediaReviewedOn(getRankedCampusMedia(p)[0]!)).toBe('2026-12-28');
            for(const patch of [{name:'Other institution'},{cityName:'Other city'},{stateName:'Other state'},{ownership:'Private'},{status:'draft'},{isDeleted:true},{dataSourceNote:'No marker'},{dataSourceNote:p.dataSourceNote+' Demo data'},{contact:{website:'https://wrong.example/'}}]){
                expect(getRankedCampusMedia({...p,...patch})).toEqual([]);
            }
            expect(row).not.toHaveProperty('photos');expect(row).not.toHaveProperty('thumbnail');expect(row).not.toHaveProperty('embed');
        }
        expect(data7.rows[4]!.sourceScope).toContain('Capture date not specified');
        expect(getRankedCampusMedia(college(data6.rows[0]!))).toEqual([data6.rows[0]]);
    });
    it('rejects changed manifest, wrong PDF page, query-bearing link, wrong campus, duplicate and invented category',()=>{
        for(const mutate of [
            (m:typeof data7)=>{m.rows[0]!.sourceUrl=m.rows[0]!.sourceUrl.replace('#page=3','#page=4');},
            (m:typeof data7)=>{m.rows[4]!.sourceUrl+='?lang=en';},
            (m:typeof data7)=>{m.rows[0]!.city='Patna';},
            (m:typeof data7)=>{m.rows[1]=m.rows[0]!;},
            (m:typeof data7)=>{m.reviewedOn='2027-01-01';},
            (m:typeof data7)=>{m.rows[4]!.kind='photo-gallery';}
        ]){
            const altered=structuredClone(data7);mutate(altered);expect(validateRankedCampusMedia7(altered)).toBe(false);
        }
    });
});

describe('cohort8 four exact historical campus photo-document links',()=>{
    it('resolves only exact published fingerprints, retaining distinct previous cohorts and literal page scope',()=>{
        expect(validateRankedCampusMedia8(data8)).toBe(true);
        expect(data8.rows.map(r=>r.sourceId)).toEqual(['IR-P-U-0085','IR-C-C-8308','IR-D-U-0686','IR-P-C-30858']);
        expect(data8.rows.map(r=>new URL(r.sourceUrl).hash)).toEqual(['#page=1','#page=26','#page=7','#page=119']);
        for(const row of data8.rows){
            const p=college(row);
            expect(getRankedCampusMedia(p)).toEqual([row]);
            expect(getRankedCampusMediaReviewedOn(getRankedCampusMedia(p)[0]!)).toBe('2026-12-28');
            expect(row.kind).toBe('photo-document');
            expect(row.sourceScope).toContain('Historical');
            for(const patch of [{name:'Other institution'},{cityName:'Other city'},{stateName:'Other state'},{ownership:'Private'},{status:'draft'},{isDeleted:true},{dataSourceNote:'No marker'},{dataSourceNote:p.dataSourceNote+' Demo data'},{contact:{website:'https://wrong.example/'}}]){
                expect(getRankedCampusMedia({...p,...patch})).toEqual([]);
            }
            expect(row).not.toHaveProperty('photo');expect(row).not.toHaveProperty('photos');expect(row).not.toHaveProperty('thumbnail');expect(row).not.toHaveProperty('embed');
        }
        expect(getRankedCampusMedia(college(data7.rows[0]!))).toEqual([data7.rows[0]]);
    });
    it('rejects altered physical page, query, changed digest, duplicate and copied previous cohort',()=>{
        for(const mutate of [
            (m:typeof data8)=>{m.rows[1]!.sourceUrl=m.rows[1]!.sourceUrl.replace('#page=26','#page=27');},
            (m:typeof data8)=>{m.rows[0]!.sourceUrl=m.rows[0]!.sourceUrl.replace('.pdf#','.pdf?x=1#');},
            (m:typeof data8)=>{m.rows[0]!.title+=' changed';},
            (m:typeof data8)=>{m.rows[1]=m.rows[0]!;},
            (m:typeof data8)=>{m.rows[3]=data7.rows[0]!;},
            (m:typeof data8)=>{m.rows[0]!.city='Raipur';}
        ]){
            const altered=structuredClone(data8);mutate(altered);expect(validateRankedCampusMedia8(altered)).toBe(false);
        }
    });
});

describe('cohort9 four named historical campus photo-document pages',()=>{
    it('resolves exact published source marker, old geographical labels and physical pages only',()=>{
        expect(validateRankedCampusMedia9(data9)).toBe(true);
        expect(data9.rows.map(r=>r.sourceId)).toEqual(['IR-P-I-1077','IR-C-C-41124','IR-G-U-0518','IR-N-C-28507']);
        expect(data9.rows.map(r=>new URL(r.sourceUrl).hash)).toEqual(['#page=24','#page=1','#page=73','#page=48']);
        expect(data9.rows[0]!.sourceScope).toContain('predates Telangana statehood');
        expect(data9.rows[2]!.sourceScope).toContain('Not the Mukteswar or Bengaluru campus');
        expect(data9.rows[3]!.sourceScope).toContain('Not the adjacent Maulana Azad Medical College');
        for(const row of data9.rows){
            const p=college(row);
            expect(getRankedCampusMedia(p)).toEqual([row]);
            expect(getRankedCampusMediaReviewedOn(getRankedCampusMedia(p)[0]!)).toBe('2026-12-28');
            expect(row.kind).toBe('photo-document');expect(row.sourceScope).toContain('Historical');
            for(const patch of [{name:'Other institution'},{cityName:'Other city'},{stateName:'Other state'},{ownership:'Other'},{status:'draft'},{isDeleted:true},{dataSourceNote:'No marker'},{dataSourceNote:p.dataSourceNote+' Demo data'},{contact:{website:'https://wrong.example/'}}]){
                expect(getRankedCampusMedia({...p,...patch})).toEqual([]);
            }
            expect(row).not.toHaveProperty('photos');expect(row).not.toHaveProperty('thumbnail');expect(row).not.toHaveProperty('embed');
        }
        expect(getRankedCampusMedia(college(data7.rows[0]!))).toEqual([data7.rows[0]]);
        expect(getRankedCampusMedia(college(data8.rows[0]!))).toEqual([data8.rows[0]]);
    });
    it('rejects changed physical page, query URL, geographic relabeling, duplicate and copied prior cohort',()=>{
        for(const mutate of [
            (m:typeof data9)=>{m.rows[0]!.sourceUrl=m.rows[0]!.sourceUrl.replace('#page=24','#page=23');},
            (m:typeof data9)=>{m.rows[3]!.sourceUrl=m.rows[3]!.sourceUrl.replace('.pdf#','.pdf?x=1#');},
            (m:typeof data9)=>{m.rows[0]!.state='Andhra Pradesh';},
            (m:typeof data9)=>{m.rows[2]!.city='Bengaluru';},
            (m:typeof data9)=>{m.rows[1]=m.rows[0]!;},
            (m:typeof data9)=>{m.rows[3]=data8.rows[0]!;}
        ]){
            const altered=structuredClone(data9);mutate(altered);expect(validateRankedCampusMedia9(altered)).toBe(false);
        }
    });
});
