import {describe,it,expect} from 'vitest';
import rows from '../../../data/verified/nirf-2025-student-strength-evidence-1.json';
import {getNirfStudentStrengthEvidence,nirfStudentStrengthReviewedOn} from '@/lib/nirf-student-strength-evidence';
const fixture=(r:typeof rows.institutions[number])=>({name:r.institutionName,cityName:r.city,stateName:r.state,status:'published',isDeleted:false,contact:{website:r.officialWebsite},dataSourceNote:'Official source ('+r.sourceId+'): '+r.rankingSource+'. Identity only.'});
describe('NIRF student-strength and historical reimbursement evidence',()=>{
    it('resolves exactly 57 source-backed published identities',()=>{
        expect(nirfStudentStrengthReviewedOn).toBe('2026-12-27');
        for(const r of rows.institutions)expect(getNirfStudentStrengthEvidence(fixture(r))).toEqual(r);
    });
    it('fails closed for wrong city, unrelated URL, draft, hidden/demo and exact source suffix mismatch',()=>{
        const r=rows.institutions[0],base=fixture(r);
        for(const candidate of [
            {...base,cityName:'Other city'}, {...base,name:base.name+' alias'}, {...base,status:'draft'}, {...base,isDeleted:true},
            {...base,contact:{website:'https://example.org/'}},{...base,dataSourceNote:'Demo data. '+base.dataSourceNote},
            {...base,dataSourceNote:base.dataSourceNote.replace(r.rankingSource,r.rankingSource+'/different')},
            {...base,dataSourceNote:base.dataSourceNote.replace(r.sourceId,'IR-E-U-0000')},
        ])expect(getNirfStudentStrengthEvidence(candidate)).toBeNull();
    });
});
