import {describe,it,expect} from 'vitest';
import data from '../../../data/verified/ranked-campus-library-evidence-7.json';
import {getRankedCampusLibraryEvidenceCohort7} from '@/lib/ranked-campus-library-evidence-cohort7';
const profile=(r:typeof data.rows[number],delimiter=': ')=>({name:r.institutionName,cityName:r.city,stateName:r.state,ownership:r.ownership,status:'published',isDeleted:false,contact:{website:r.officialWebsite},dataSourceNote:'NIRF 2025 ('+r.sourceId+')'+delimiter+r.rankingSource+'. Other data unverified.'});
describe('ranked library source cohort 7',()=>{
    it('requires exact published identity, ownership and ranking source marker; admin data wins',()=>{
        expect(data.rows).toHaveLength(19);
        for(const r of data.rows){
            const p=profile(r);
            expect(getRankedCampusLibraryEvidenceCohort7(p)).toEqual([r]);
            expect(getRankedCampusLibraryEvidenceCohort7(profile(r,', '))).toEqual([r]);
            expect(getRankedCampusLibraryEvidenceCohort7({...p,status:'draft'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort7({...p,isDeleted:true})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort7({...p,name:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort7({...p,cityName:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort7({...p,stateName:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort7({...p,ownership:'Other'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort7({...p,contact:{website:'https://evil.example/'}})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort7({...p,dataSourceNote:p.dataSourceNote+' Demo data'})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort7({...p,dataSourceNote:p.dataSourceNote.replace(r.rankingSource,r.rankingSource+'?spoof=1')})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort7({...p,facilities:['Official admin facility']})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort7({...p,hostelAvailable:true})).toEqual([]);
            expect(getRankedCampusLibraryEvidenceCohort7({...p,hostelFeeRange:{min:0}})).toEqual([]);
        }
    });
    it('retains historical and institution-wide limits without availability assertions',()=>{
        expect(data.rows.find(r=>r.sourceId==='IR-O-U-0439')?.campusScope).toContain('not all affiliated colleges');
        expect(data.rows.find(r=>r.sourceId==='IR-C-C-8308')?.reviewNote).toContain('not presented as completed');
        expect(data.rows.find(r=>r.sourceId==='IR-C-C-41035')?.reviewNote).toContain('individual accessibility needs are not established');
        expect(data.rows.find(r=>r.sourceId==='IR-O-U-0260')?.reviewNote).toContain('not established by the catalogue');
        for(const r of data.rows){
            expect(r.reviewNote).toBeTruthy();
            expect(r).not.toHaveProperty('hours');
            expect(r).not.toHaveProperty('available');
            expect(r).not.toHaveProperty('capacity');
        }
    });
});
