import {describe,it,expect} from 'vitest';
import data from '../../../data/verified/ranked-campus-library-evidence-9.json';
import {getRankedCampusLibraryEvidenceCohort9} from '@/lib/ranked-campus-library-evidence-cohort9';
const profile=(r:typeof data.rows[number],delimiter=': ')=>({name:r.institutionName,cityName:r.city,stateName:r.state,ownership:r.ownership,status:'published',isDeleted:false,contact:{website:r.officialWebsite},dataSourceNote:'NIRF 2025 ('+r.sourceId+')'+delimiter+r.rankingSource+'. Other data unverified.'});
describe('ranked library source cohort 9',()=>{
    it('requires exact published identity, ownership and ranking source marker; admin data wins',()=>{
        expect(data.rows).toHaveLength(20);
        for(const r of data.rows){
            const p=profile(r);
            expect(getRankedCampusLibraryEvidenceCohort9(p)).toEqual([r]);
            expect(getRankedCampusLibraryEvidenceCohort9(profile(r,', '))).toEqual([r]);
            expect(getRankedCampusLibraryEvidenceCohort9({...p,status:'draft'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort9({...p,isDeleted:true})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort9({...p,name:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort9({...p,cityName:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort9({...p,stateName:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort9({...p,ownership:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort9({...p,contact:{website:'https://evil.example/'}})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort9({...p,dataSourceNote:p.dataSourceNote+' Demo data'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort9({...p,dataSourceNote:p.dataSourceNote.replace(r.rankingSource,r.rankingSource+'?spoof=1')})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort9({...p,facilities:['Official admin facility']})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort9({...p,hostelAvailable:true})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort9({...p,hostelFeeRange:{min:0}})).toEqual([]);
        }
    });
    it('retains historical and institution-wide limits without availability assertions',()=>{
        expect(data.rows.find(r=>r.sourceId==='IR-G-U-0199')?.campusScope).toContain('historical');
        expect(data.rows.find(r=>r.sourceId==='IR-G-S-8898')?.campusScope).toContain('not Thanjavur');
        expect(data.rows.find(r=>r.sourceId==='IR-O-U-0050')?.campusScope).toContain('not Diphu campus');
        expect(data.rows.find(r=>r.sourceId==='IR-G-U-0336')?.reviewNote).toContain('not identical provision across other CAU colleges');
        expect(data.rows.find(r=>r.sourceId==='IR-G-U-0060')?.reviewNote).toContain('not assumed to be available now');
        for(const r of data.rows){
            expect(r.reviewNote).toBeTruthy();
            expect(r).not.toHaveProperty('hours');
            expect(r).not.toHaveProperty('available');
            expect(r).not.toHaveProperty('capacity');
        }
    });
});
