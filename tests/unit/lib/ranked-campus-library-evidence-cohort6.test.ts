import {describe,it,expect} from 'vitest';
import data from '../../../data/verified/ranked-campus-library-evidence-6.json';
import {getRankedCampusLibraryEvidenceCohort6} from '@/lib/ranked-campus-library-evidence-cohort6';
const profile=(r:typeof data.rows[number],delimiter=': ')=>({name:r.institutionName,cityName:r.city,stateName:r.state,ownership:r.ownership,status:'published',isDeleted:false,contact:{website:r.officialWebsite},dataSourceNote:'NIRF 2025 ('+r.sourceId+')'+delimiter+r.rankingSource+'. Other data unverified.'});
describe('ranked library source cohort 6',()=>{
    it('requires exact published identity, ownership and ranking source marker; admin data wins',()=>{
        expect(data.rows).toHaveLength(20);
        for(const r of data.rows){
            const p=profile(r);
            expect(getRankedCampusLibraryEvidenceCohort6(p)).toEqual([r]);
            expect(getRankedCampusLibraryEvidenceCohort6(profile(r,', '))).toEqual([r]);
            expect(getRankedCampusLibraryEvidenceCohort6({...p,status:'draft'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort6({...p,isDeleted:true})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort6({...p,name:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort6({...p,cityName:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort6({...p,stateName:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort6({...p,ownership:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort6({...p,contact:{website:'https://evil.example/'}})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort6({...p,dataSourceNote:p.dataSourceNote+' Demo data'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort6({...p,dataSourceNote:p.dataSourceNote.replace(r.rankingSource,r.rankingSource+'?spoof=1')})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort6({...p,facilities:['Official admin facility']})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort6({...p,hostelAvailable:true})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort6({...p,hostelFeeRange:{min:0}})).toEqual([]);
        }
    });
    it('retains historical and institution-wide limits without availability assertions',()=>{
        expect(data.rows.find(r=>r.sourceId==='IR-E-U-0207')?.reviewNote).toContain('not treated as completed');
        expect(data.rows.find(r=>r.sourceId==='IR-M-S-87')?.reviewNote).toContain('not presented as completed');
        expect(data.rows.find(r=>r.sourceId==='IR-E-U-0092')?.campusScope).toContain('brochure 2026');
        expect(data.rows.find(r=>r.sourceId==='IR-E-U-0197')?.sourceUrl).toBe('https://erp.nitsri.ac.in/Department/DisplayDeptPage.aspx?ItemID=ockei&nDeptID=ck&page=oaqgs');
        for(const r of data.rows){
            expect(r.reviewNote).toBeTruthy();
            expect(r).not.toHaveProperty('hours');
            expect(r).not.toHaveProperty('available');
            expect(r).not.toHaveProperty('capacity');
        }
    });
});
