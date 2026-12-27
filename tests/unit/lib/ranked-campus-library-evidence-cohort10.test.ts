import {describe,it,expect} from 'vitest';
import data from '../../../data/verified/ranked-campus-library-evidence-10.json';
import {getRankedCampusLibraryEvidenceCohort10} from '@/lib/ranked-campus-library-evidence-cohort10';
const profile=(r:typeof data.rows[number],delimiter=': ')=>({name:r.institutionName,cityName:r.city,stateName:r.state,ownership:r.ownership,status:'published',isDeleted:false,contact:{website:r.officialWebsite},dataSourceNote:'NIRF 2025 ('+r.sourceId+')'+delimiter+r.rankingSource+'. Other data unverified.'});
describe('ranked library source cohort 10',()=>{
    it('requires exact published identity, ownership and ranking source marker; admin data wins',()=>{
        expect(data.rows).toHaveLength(15);
        for(const r of data.rows){
            const p=profile(r);
            expect(getRankedCampusLibraryEvidenceCohort10(p)).toEqual([r]);
            expect(getRankedCampusLibraryEvidenceCohort10(profile(r,', '))).toEqual([r]);
            expect(getRankedCampusLibraryEvidenceCohort10({...p,status:'draft'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort10({...p,isDeleted:true})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort10({...p,name:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort10({...p,cityName:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort10({...p,stateName:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort10({...p,ownership:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort10({...p,contact:{website:'https://evil.example/'}})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort10({...p,dataSourceNote:p.dataSourceNote+' Demo data'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort10({...p,dataSourceNote:p.dataSourceNote.replace(r.rankingSource,r.rankingSource+'?spoof=1')})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort10({...p,facilities:['Official admin facility']})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort10({...p,hostelAvailable:true})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort10({...p,hostelFeeRange:{min:0}})).toEqual([]);
        }
    });
    it('retains historical and institution-wide limits without availability assertions',()=>{
        const relocated=data.rows.find(r=>r.sourceId==='IR-E-U-0619');
        expect(relocated?.campusScope).toContain('temporary-campus');
        expect(relocated?.reviewNote).toContain('current Sohra campus');
        expect(relocated?.reviewNote).toContain('historical context only');
        expect(data.rows.find(r=>r.sourceId==='IR-C-C-6502')?.campusScope).toContain('11 October 2017');
        const niper=data.rows.find(r=>r.sourceId==='IR-P-U-0380');
        expect(niper?.sourceCheck).toBe('official-direct-read');
        expect(niper?.campusScope).toContain('September 2023');
        expect(niper?.reviewNote).toContain('Current operation, student access and library services are not verified');
        expect(niper?.sourceUrl).toBe('https://www.pharmaceuticals.gov.in/sites/default/files/Final-Upgrading%20NIPERs%20to%20meet%20evolving%20needs%20of%20Pharmaceutical%20business%20and%20NIPERs%20in%20top%2050%20in%20world%20ranking.pdf#page=56');
        expect(data.rows.find(r=>r.sourceId==='IR-L-U-0511')?.sourceUrl).toBe('https://clat2026.consortiumofnlus.ac.in/clat-2026/nlus/brochure/RMLNLU.pdf#page=1');
        for(const r of data.rows){
            expect(r.reviewNote).toBeTruthy();
            expect(r).not.toHaveProperty('hours');
            expect(r).not.toHaveProperty('available');
            expect(r).not.toHaveProperty('capacity');
        }
    });
});
