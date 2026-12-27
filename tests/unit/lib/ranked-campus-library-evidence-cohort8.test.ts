import {describe,it,expect} from 'vitest';
import data from '../../../data/verified/ranked-campus-library-evidence-8.json';
import {getRankedCampusLibraryEvidenceCohort8} from '@/lib/ranked-campus-library-evidence-cohort8';
const profile=(r:typeof data.rows[number],delimiter=': ')=>({name:r.institutionName,cityName:r.city,stateName:r.state,ownership:r.ownership,status:'published',isDeleted:false,contact:{website:r.officialWebsite},dataSourceNote:'NIRF 2025 ('+r.sourceId+')'+delimiter+r.rankingSource+'. Other data unverified.'});
describe('ranked library source cohort 8',()=>{
    it('requires exact published identity, ownership and ranking source marker; admin data wins',()=>{
        expect(data.rows).toHaveLength(20);
        for(const r of data.rows){
            const p=profile(r);
            expect(getRankedCampusLibraryEvidenceCohort8(p)).toEqual([r]);
            expect(getRankedCampusLibraryEvidenceCohort8(profile(r,', '))).toEqual([r]);
            expect(getRankedCampusLibraryEvidenceCohort8({...p,status:'draft'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort8({...p,isDeleted:true})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort8({...p,name:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort8({...p,cityName:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort8({...p,stateName:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort8({...p,ownership:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort8({...p,contact:{website:'https://evil.example/'}})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort8({...p,dataSourceNote:p.dataSourceNote+' Demo data'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort8({...p,dataSourceNote:p.dataSourceNote.replace(r.rankingSource,r.rankingSource+'?spoof=1')})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort8({...p,facilities:['Official admin facility']})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort8({...p,hostelAvailable:true})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort8({...p,hostelFeeRange:{min:0}})).toEqual([]);
        }
    });
    it('retains historical and institution-wide limits without availability assertions',()=>{
        expect(data.rows.find(r=>r.sourceId==='IR-D-U-0689')?.campusScope).toContain('historical');
        expect(data.rows.find(r=>r.sourceId==='IR-O-U-0190')?.campusScope).toContain('2024–25');
        expect(data.rows.find(r=>r.sourceId==='IR-O-U-0196')?.sourceUrl).toBe('https://ail.uok.edu.in/Main/AboutUs.aspx');
        expect(data.rows.find(r=>r.sourceId==='IR-E-U-0473')?.reviewNote).toContain('not inferred');
        expect(data.rows.find(r=>r.sourceId==='IR-A-U-0575')?.reviewNote).toContain('does not prove identical service access');
        for(const r of data.rows){
            expect(r.reviewNote).toBeTruthy();
            expect(r).not.toHaveProperty('hours');
            expect(r).not.toHaveProperty('available');
            expect(r).not.toHaveProperty('capacity');
        }
    });
});
