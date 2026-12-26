import {describe,it,expect} from 'vitest';
import data from '../../../data/verified/institution-scholarship-sources-5.json';
import {getInstitutionScholarshipSourcesCohort5} from '@/lib/institution-scholarship-sources-cohort5';
const profile=(r:typeof data.rows[number],delimiter=': ')=>({name:r.institutionName,cityName:r.city,stateName:r.state,ownership:r.ownership,status:'published',isDeleted:false,contact:{website:r.officialWebsite},dataSourceNote:'NIRF 2025 ('+r.sourceId+')'+delimiter+r.rankingSource+'. Other data unverified.'});
describe('ranked scholarship source cohort 5',()=>{
    it('requires exact published reviewed identity, ownership and source indicator',()=>{
        expect(data.rows).toHaveLength(20);
        for(const r of data.rows){
            const p=profile(r);
            expect(getInstitutionScholarshipSourcesCohort5(p)).toEqual([r]);
            expect(getInstitutionScholarshipSourcesCohort5(profile(r,', '))).toEqual([r]);
            expect(getInstitutionScholarshipSourcesCohort5({...p,status:'draft'})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort5({...p,isDeleted:true})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort5({...p,name:'Other'})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort5({...p,cityName:'Other'})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort5({...p,stateName:'Other'})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort5({...p,ownership:'Other'})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort5({...p,contact:{website:'https://evil.example/'}})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort5({...p,dataSourceNote:p.dataSourceNote+' Demo data'})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort5({...p,dataSourceNote:p.dataSourceNote.replace(r.rankingSource,r.rankingSource+'?spoof=1')})).toEqual([]);
            expect(getInstitutionScholarshipSourcesCohort5({...p,dataSourceNote:p.dataSourceNote.replace(r.sourceId,'IR-X-X-9999')})).toEqual([]);
        }
    });
    it('preserves programme and historic cycle scope without inferring current award or eligibility',()=>{
        const historical=data.rows.find(r=>r.sourceId==='IR-A-U-0116');
        expect(historical?.cycleLabel).toContain('historical');
        expect(historical?.reviewNote).toContain('8 December 2026');
        const renewal=data.rows.find(r=>r.sourceId==='IR-A-U-0263');
        expect(renewal?.reviewNote).toContain('not fresh application availability');
        const icAR=data.rows.find(r=>r.sourceId==='IR-G-U-0554');
        expect(icAR?.reviewNote).toContain('already received an ICAR award letter');
        for(const r of data.rows){
            expect(r.reviewNote).toBeTruthy();expect(r.cycleLabel).toBeTruthy();
            expect(r).not.toHaveProperty('amount');
            expect(r).not.toHaveProperty('eligible');
            expect(r).not.toHaveProperty('applicationOpen');
        }
    });
});
