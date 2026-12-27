import {describe,it,expect} from 'vitest';
import data from '../../../data/verified/nonranked-student-support-references-1.json';
import {getNonrankedStudentSupportReferences} from '@/lib/nonranked-student-support-references';
const profile=(r:typeof data.rows[number])=>({name:r.institutionName,cityName:r.city,stateName:r.state,ownership:r.ownership,status:'published',isDeleted:false,contact:{website:r.officialWebsite},dataSourceNote:r.sourceNote});
describe('nonranked student support references',()=>{
    it('requires exact published identity and resolves only matching section',()=>{
        expect(data.rows).toHaveLength(17);
        for(const r of data.rows){
            const p=profile(r),section=r.section==='facility'?'facility':'scholarship';
            expect(getNonrankedStudentSupportReferences(p,section)).toEqual([r]);
            expect(getNonrankedStudentSupportReferences(p,section==='facility'?'scholarship':'facility')).toEqual([]);
            expect(getNonrankedStudentSupportReferences({...p,status:'draft'},section)).toEqual([]);
            expect(getNonrankedStudentSupportReferences({...p,isDeleted:true},section)).toEqual([]);
            expect(getNonrankedStudentSupportReferences({...p,name:'Other'},section)).toEqual([]);
            expect(getNonrankedStudentSupportReferences({...p,cityName:'Other'},section)).toEqual([]);
            expect(getNonrankedStudentSupportReferences({...p,stateName:'Other'},section)).toEqual([]);
            expect(getNonrankedStudentSupportReferences({...p,ownership:'Other'},section)).toEqual([]);
            expect(getNonrankedStudentSupportReferences({...p,contact:{website:'https://evil.example/'}},section)).toEqual([]);
            expect(getNonrankedStudentSupportReferences({...p,dataSourceNote:p.dataSourceNote+' Demo data'},section)).toEqual([]);
        }
    });
    it('keeps operational references and aid separate, without inferred award or accommodation availability',()=>{
        expect(data.rows.filter(r=>r.section==='scholarship')).toHaveLength(10);
        expect(data.rows.filter(r=>r.section==='facility')).toHaveLength(7);
        expect(data.rows.find(r=>r.sourceId==='issuer-rims-imphal')?.reviewNote).toContain('tentative');
        expect(data.rows.find(r=>r.sourceId==='issuer-private-st-joseph-university-nagaland')?.sourceKind).toContain('SC/ST Welfare Cell');
        expect(data.rows.find(r=>r.sourceId==='issuer-nid-andhra-pradesh')?.reviewNote).toContain('direct automated document opening was blocked');
        for(const r of data.rows){
            expect(r).not.toHaveProperty('amount');
            expect(r).not.toHaveProperty('availableRooms');
            expect(r).not.toHaveProperty('eligible');
            expect(r).not.toHaveProperty('applicationOpen');
        }
    });
});
