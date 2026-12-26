import {describe,it,expect} from 'vitest';
import data from '../../../data/verified/nonranked-admission-handbook-references-1.json';
import {getNonrankedAdmissionHandbookReference} from '@/lib/nonranked-admission-handbook-references';
const profile=(r:typeof data.rows[number])=>({name:r.institutionName,cityName:r.city,stateName:r.state,ownership:r.ownership,status:'published',isDeleted:false,contact:{website:r.officialWebsite},dataSourceNote:r.sourceNote});
describe('nonranked admission guide references',()=>{
    it('requires exact published identities, source note, ownership and website',()=>{
        expect(data.rows).toHaveLength(12);
        for(const r of data.rows){
            const p=profile(r);
            expect(getNonrankedAdmissionHandbookReference(p)).toEqual(r);
            expect(getNonrankedAdmissionHandbookReference({...p,status:'draft'})).toBeNull();
            expect(getNonrankedAdmissionHandbookReference({...p,isDeleted:true})).toBeNull();
            expect(getNonrankedAdmissionHandbookReference({...p,cityName:'Other'})).toBeNull();
            expect(getNonrankedAdmissionHandbookReference({...p,stateName:'Other'})).toBeNull();
            expect(getNonrankedAdmissionHandbookReference({...p,name:'Other'})).toBeNull();
            expect(getNonrankedAdmissionHandbookReference({...p,ownership:'Private'})).toBeNull();
            expect(getNonrankedAdmissionHandbookReference({...p,contact:{website:'https://evil.example/'}})).toBeNull();
            expect(getNonrankedAdmissionHandbookReference({...p,dataSourceNote:p.dataSourceNote+' demo data'})).toBeNull();
        }
    });
    it('does not set current status, seat availability or personal eligibility',()=>{
        expect(data.rows.filter(r=>r.cycle==='Not dated on source')).toHaveLength(1);
        for(const r of data.rows){
            expect(r.limitation).toBeTruthy();
            expect(r).not.toHaveProperty('admissionStatus');
            expect(r).not.toHaveProperty('availableSeats');
            expect(r).not.toHaveProperty('eligible');
        }
    });
});
