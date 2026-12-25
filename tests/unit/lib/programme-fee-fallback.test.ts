import { describe, expect, it } from 'vitest';
import first from '../../../data/verified/programme-fee-evidence-1.json';
import { resolveProgrammeFeeSchedules } from '@/lib/programme-fee-fallback';

const row = first.rows[0];
const college = {
    name:row.institutionName,slug:'exact-college',cityName:row.city,stateName:row.state,
    dataSourceNote:'Identity and website reviewed; NIRF 2025 Engineering rank #1 ('+row.sourceId+'), https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html. Other profile metrics not verified.',
    contact:{website:'https://www.iitm.ac.in/'},
};
const relation={courseName:row.programmeName,collegeSlug:college.slug,collegeName:college.name,status:'active',provenance:{sourceId:row.sourceId,programmeSourceUrl:row.programmeSourceUrl}};

describe('public exact fee-snapshot fallback',()=>{
    it('matches the exact source-linked relation and institution, preserving amount/category/basis',()=>{
        const result=resolveProgrammeFeeSchedules(college,relation);
        expect(result.snapshot).toBe(true);
        expect(result.schedules).toHaveLength(1);
        expect(result.schedules[0].fees).toEqual(row.fees);
        expect(result.schedules[0].academicCycle).toBe(row.academicCycle);
        expect(result.schedules[0].sourceUrl).toBe(row.sourceUrl);
    });
    it('never fills another programme, changed campus, unpublished relation or forged identity',()=>{
        const cases=[
            resolveProgrammeFeeSchedules({...college,name:'Different college'},relation),
            resolveProgrammeFeeSchedules({...college,contact:{website:'https://example.invalid/'}},relation),
            resolveProgrammeFeeSchedules({...college,dataSourceNote:'No provenance'},relation),
            resolveProgrammeFeeSchedules(college,{...relation,courseName:'Different programme'}),
            resolveProgrammeFeeSchedules(college,{...relation,status:'archived'}),
            resolveProgrammeFeeSchedules(college,{...relation,provenance:{...relation.provenance,programmeSourceUrl:'https://iitm.ac.in/other'}}),
        ];
        expect(cases.every(x=>x.schedules.length===0 && !x.snapshot)).toBe(true);
    });
    it('preserves explicit admin removal, malformed records and existing valid evidence rather than overriding',()=>{
        const snapshot=resolveProgrammeFeeSchedules(college,relation).schedules;
        expect(resolveProgrammeFeeSchedules(college,{...relation,feeEvidence:[]})).toEqual({schedules:[],snapshot:false});
        expect(resolveProgrammeFeeSchedules(college,{...relation,feeEvidence:'malformed'})).toEqual({schedules:[],snapshot:false});
        expect(resolveProgrammeFeeSchedules(college,{...relation,feeEvidence:snapshot})).toEqual({schedules:snapshot,snapshot:false});
    });
});
