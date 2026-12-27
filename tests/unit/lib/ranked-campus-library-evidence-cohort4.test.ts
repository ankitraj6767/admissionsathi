import {describe,it,expect} from 'vitest';
import data from '../../../data/verified/ranked-campus-library-evidence-4.json';
import {getRankedCampusLibraryEvidenceCohort4} from '@/lib/ranked-campus-library-evidence-cohort4';
const profile=(r:typeof data.rows[number],delimiter=': ')=>({name:r.institutionName,cityName:r.city,stateName:r.state,ownership:r.ownership,status:'published',isDeleted:false,contact:{website:r.officialWebsite},dataSourceNote:'NIRF 2025 ('+r.sourceId+')'+delimiter+r.rankingSource+'. Other data unverified.'});
describe('ranked library source cohort 4',()=>{
    it('requires exact published identity, ownership and ranking source marker; admin data wins',()=>{
        expect(data.rows).toHaveLength(19);
        for(const r of data.rows){
            const p=profile(r);
            expect(getRankedCampusLibraryEvidenceCohort4(p)).toEqual([r]);
            expect(getRankedCampusLibraryEvidenceCohort4(profile(r,', '))).toEqual([r]);
            expect(getRankedCampusLibraryEvidenceCohort4({...p,status:'draft'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort4({...p,isDeleted:true})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort4({...p,name:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort4({...p,cityName:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort4({...p,stateName:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort4({...p,ownership:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort4({...p,contact:{website:'https://evil.example/'}})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort4({...p,dataSourceNote:p.dataSourceNote+' Demo data'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort4({...p,dataSourceNote:p.dataSourceNote.replace(r.rankingSource,r.rankingSource+'?spoof=1')})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort4({...p,facilities:['Official admin facility']})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort4({...p,hostelAvailable:true})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort4({...p,hostelFeeRange:{min:0}})).toEqual([]);
        }
    });
    it('retains historical and institution-wide limits without availability assertions',()=>{
        expect(data.rows.find(r=>r.sourceId==='IR-L-U-0880')?.campusScope).toContain('historical');
        const bits=data.rows.find(r=>r.sourceId==='IR-P-U-0391');
        expect(bits?.campusScope).toContain('Pilani campus');
        expect(bits?.reviewNote).toContain('other campus facilities are not inferred');
        expect(data.rows.find(r=>r.sourceId==='IR-P-C-35006')?.campusScope).toContain('Ooty');
        expect(data.rows.find(r=>r.sourceId==='IR-O-U-0234')?.reviewNote).toContain('not every MAHE campus');
        for(const r of data.rows){
            expect(r.reviewNote).toBeTruthy();
            expect(r).not.toHaveProperty('hours');
            expect(r).not.toHaveProperty('available');
            expect(r).not.toHaveProperty('capacity');
        }
    });
});
