import {describe,it,expect} from 'vitest';
import data from '../../../data/verified/ranked-campus-library-evidence-3.json';
import {getRankedCampusLibraryEvidenceCohort3} from '@/lib/ranked-campus-library-evidence-cohort3';
const profile=(r:typeof data.rows[number],delimiter=': ')=>({name:r.institutionName,cityName:r.city,stateName:r.state,ownership:r.ownership,status:'published',isDeleted:false,contact:{website:r.officialWebsite},dataSourceNote:'NIRF 2025 ('+r.sourceId+')'+delimiter+r.rankingSource+'. Other data unverified.'});
describe('ranked library source cohort 3',()=>{
    it('requires exact published identity, ownership and ranking source marker; admin data wins',()=>{
        expect(data.rows).toHaveLength(18);
        for(const r of data.rows){
            const p=profile(r);
            expect(getRankedCampusLibraryEvidenceCohort3(p)).toEqual([r]);
            expect(getRankedCampusLibraryEvidenceCohort3(profile(r,', '))).toEqual([r]);
            expect(getRankedCampusLibraryEvidenceCohort3({...p,status:'draft'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort3({...p,isDeleted:true})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort3({...p,name:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort3({...p,cityName:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort3({...p,stateName:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort3({...p,ownership:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort3({...p,contact:{website:'https://evil.example/'}})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort3({...p,dataSourceNote:p.dataSourceNote+' Demo data'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort3({...p,dataSourceNote:p.dataSourceNote.replace(r.rankingSource,r.rankingSource+'?spoof=1')})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort3({...p,facilities:['Official admin facility']})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort3({...p,hostelAvailable:true})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort3({...p,hostelFeeRange:{min:0}})).toEqual([]);
        }
    });
    it('retains historical and institution-wide limits without availability assertions',()=>{
        expect(data.rows.find(r=>r.sourceId==='IR-E-U-0573')?.campusScope).toContain('historical');
        const du=data.rows.find(r=>r.sourceId==='IR-O-U-0120');
        expect(du?.campusScope).toContain('not every college campus');
        expect(du?.reviewNote).toContain('not proof');
        expect(data.rows.find(r=>r.sourceId==='IR-E-I-1074')?.sourceUrl).toBe('https://library.iitd.ac.in/page/about-us/');
        for(const r of data.rows){
            expect(r.reviewNote).toBeTruthy();
            expect(r).not.toHaveProperty('hours');
            expect(r).not.toHaveProperty('available');
            expect(r).not.toHaveProperty('capacity');
        }
    });
});
