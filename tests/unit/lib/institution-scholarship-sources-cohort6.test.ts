import {describe,it,expect} from 'vitest';
import data from '../../../data/verified/institution-scholarship-sources-6.json';
import {getInstitutionScholarshipSourcesCohort6} from '@/lib/institution-scholarship-sources-cohort6';
const profile=(r:typeof data.rows[number],delimiter=': ')=>({name:r.institutionName,cityName:r.city,stateName:r.state,ownership:r.ownership,status:'published',isDeleted:false,contact:{website:r.officialWebsite},dataSourceNote:'NIRF 2025 ('+r.sourceId+')'+delimiter+r.rankingSource+'. Other data unverified.'});
describe('ranked scholarship source cohort 6',()=>{
    it('requires exact published reviewed identity, ownership and source indicator',()=>{
        expect(data.rows).toHaveLength(20);
        for(const r of data.rows){
            const p=profile(r);
            expect(getInstitutionScholarshipSourcesCohort6(p)).toEqual([r]);
            expect(getInstitutionScholarshipSourcesCohort6(profile(r,', '))).toEqual([r]);
            expect(getInstitutionScholarshipSourcesCohort6({...p,status:'draft'})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort6({...p,isDeleted:true})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort6({...p,name:'Other'})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort6({...p,cityName:'Other'})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort6({...p,stateName:'Other'})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort6({...p,ownership:'Other'})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort6({...p,contact:{website:'https://evil.example/'}})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort6({...p,dataSourceNote:p.dataSourceNote+' Demo data'})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort6({...p,dataSourceNote:p.dataSourceNote.replace(r.rankingSource,r.rankingSource+'?spoof=1')})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort6({...p,dataSourceNote:p.dataSourceNote.replace(r.sourceId,'IR-X-X-9999')})).toEqual([]);
        }
    });
    it('preserves programme and historic cycle scope without inferring current award or eligibility',()=>{
        const historical=data.rows.find(r=>r.sourceId==='IR-A-C-43708');
        expect(historical?.cycleLabel).toContain('historical');
        expect(historical?.reviewNote).toContain('29 January 2025');
        const department=data.rows.find(r=>r.sourceId==='IR-O-U-0323');
        expect(department?.reviewNote).toContain('department-level');
        const anna=data.rows.find(r=>r.sourceId==='IR-O-U-0439');
        expect(anna?.reviewNote).toContain('not all affiliated institutions');
        for(const r of data.rows){
            expect(r.reviewNote).toBeTruthy();expect(r.cycleLabel).toBeTruthy();
            expect(r).not.toHaveProperty('amount');
            expect(r).not.toHaveProperty('eligible');
            expect(r).not.toHaveProperty('applicationOpen');
        }
    });
});
