import {describe,it,expect} from 'vitest';
import data from '../../../data/verified/rank-neutral-institution-scholarship-sources-4.json';
import {getRankNeutralInstitutionScholarshipSourcesCohort4} from '@/lib/rank-neutral-institution-scholarship-sources-cohort4';
const profile=(r:typeof data.rows[number])=>({name:r.institutionName,cityName:r.city,stateName:r.state,ownership:r.ownership,status:'published',isDeleted:false,contact:{website:r.officialWebsite},dataSourceNote:r.sourceNote});
describe('nonranked scholarship references cohort 4',()=>{
    it('requires exact published nonranked identity, ownership and full original source note',()=>{
        expect(data.rows).toHaveLength(20);
        for(const r of data.rows){
            const p=profile(r);
            expect(getRankNeutralInstitutionScholarshipSourcesCohort4(p)).toEqual([r]);
            expect(getRankNeutralInstitutionScholarshipSourcesCohort4({...p,status:'draft'})).toEqual([]);
            expect(getRankNeutralInstitutionScholarshipSourcesCohort4({...p,isDeleted:true})).toEqual([]);
            expect(getRankNeutralInstitutionScholarshipSourcesCohort4({...p,name:'Other'})).toEqual([]);
            expect(getRankNeutralInstitutionScholarshipSourcesCohort4({...p,cityName:'Other'})).toEqual([]);
            expect(getRankNeutralInstitutionScholarshipSourcesCohort4({...p,stateName:'Other'})).toEqual([]);
            expect(getRankNeutralInstitutionScholarshipSourcesCohort4({...p,ownership:'Other'})).toEqual([]);
            expect(getRankNeutralInstitutionScholarshipSourcesCohort4({...p,contact:{website:'https://evil.example/'}})).toEqual([]);
            expect(getRankNeutralInstitutionScholarshipSourcesCohort4({...p,dataSourceNote:p.dataSourceNote+' Demo data'})).toEqual([]);
            expect(getRankNeutralInstitutionScholarshipSourcesCohort4({...p,dataSourceNote:p.dataSourceNote.replace(r.sourceId,'issuer-other')})).toEqual([]);
        }
    });
    it('keeps historic and discontinued funding categories distinct from current availability',()=>{
        const historical=data.rows.find(r=>r.sourceId==='issuer-hnb-garhwal-university');
        expect(historical?.reviewNote).toContain('30 November 2026');
        expect(historical?.reviewNote).toContain('already registered');
        const agartala=data.rows.find(r=>r.sourceId==='issuer-nit-agartala');
        expect(agartala?.reviewNote).toContain('self-financed PhD category with GATE qualification within one year');
        expect(agartala?.reviewNote).toContain('discontinued for entrants from 2026–27');
        for(const r of data.rows){
            expect(r.reviewNote).toBeTruthy();expect(r.cycleLabel).toBeTruthy();
            expect(r).not.toHaveProperty('amount');
            expect(r).not.toHaveProperty('eligible');
            expect(r).not.toHaveProperty('applicationOpen');
        }
    });
});
