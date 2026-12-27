import {describe,it,expect} from 'vitest';
import data from '../../../data/verified/ranked-campus-library-evidence-5.json';
import {getRankedCampusLibraryEvidenceCohort5} from '@/lib/ranked-campus-library-evidence-cohort5';
const profile=(r:typeof data.rows[number],delimiter=': ')=>({name:r.institutionName,cityName:r.city,stateName:r.state,ownership:r.ownership,status:'published',isDeleted:false,contact:{website:r.officialWebsite},dataSourceNote:'NIRF 2025 ('+r.sourceId+')'+delimiter+r.rankingSource+'. Other data unverified.'});
describe('ranked library source cohort 5',()=>{
    it('requires exact published identity, ownership and ranking source marker; admin data wins',()=>{
        expect(data.rows).toHaveLength(20);
        for(const r of data.rows){
            const p=profile(r);
            expect(getRankedCampusLibraryEvidenceCohort5(p)).toEqual([r]);
            expect(getRankedCampusLibraryEvidenceCohort5(profile(r,', '))).toEqual([r]);
            expect(getRankedCampusLibraryEvidenceCohort5({...p,status:'draft'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort5({...p,isDeleted:true})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort5({...p,name:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort5({...p,cityName:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort5({...p,stateName:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort5({...p,ownership:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort5({...p,contact:{website:'https://evil.example/'}})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort5({...p,dataSourceNote:p.dataSourceNote+' Demo data'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort5({...p,dataSourceNote:p.dataSourceNote.replace(r.rankingSource,r.rankingSource+'?spoof=1')})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort5({...p,facilities:['Official admin facility']})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort5({...p,hostelAvailable:true})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort5({...p,hostelFeeRange:{min:0}})).toEqual([]);
        }
    });
    it('retains historical and institution-wide limits without availability assertions',()=>{
        const dpu=data.rows.find(r=>r.sourceId==='IR-N-I-1110');
        expect(dpu?.campusScope).toContain('Pimpri');
        expect(dpu?.reviewNote).toContain('named dental college only');
        const saveetha=data.rows.find(r=>r.sourceId==='IR-N-I-1441');
        expect(saveetha?.reviewNote).toContain('not evidence of identical resources');
        expect(data.rows.find(r=>r.sourceId==='IR-N-C-8528')?.reviewNote).toContain('No current seating capacity');
        expect(data.rows.find(r=>r.sourceId==='IR-N-C-13829')?.reviewNote).toContain('hostel room availability');
        for(const r of data.rows){
            expect(r.reviewNote).toBeTruthy();
            expect(r).not.toHaveProperty('hours');
            expect(r).not.toHaveProperty('available');
            expect(r).not.toHaveProperty('capacity');
        }
    });
});
