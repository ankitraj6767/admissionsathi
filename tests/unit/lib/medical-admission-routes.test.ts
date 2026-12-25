import {describe,it,expect} from 'vitest';
import {medicalRouteData,parseMedicalAdmissionRoutes,filterMedicalRoutes,DEFAULT_MEDICAL_FILTERS} from '@/lib/medical-admission-routes';
describe('current official medical route references',()=>{
    it('keeps exact selected institution and scope identities separate',()=>{
        expect(medicalRouteData.entries).toHaveLength(16);
        expect(new Set(medicalRouteData.entries.map(e=>e.nirfId)).size).toBe(10);
        expect(medicalRouteData.entries.filter(e=>e.id.startsWith('jipmer-mbbs')).map(e=>e.scope)).toEqual(['Open Seat Quota','Internal -Puducherry UT Domicile']);
    });
    it('filters exam, medical/dental level and counselling authority independently',()=>{
        expect(filterMedicalRoutes(medicalRouteData.entries,{...DEFAULT_MEDICAL_FILTERS,exam:'NEET PG'}).map(e=>e.id)).toEqual(['kgmu-md']);
        expect(filterMedicalRoutes(medicalRouteData.entries,{...DEFAULT_MEDICAL_FILTERS,exam:'INI-CET',level:'PG dental'}).map(e=>e.id)).toEqual(['jipmer-ini-mds']);
        expect(filterMedicalRoutes(medicalRouteData.entries,{...DEFAULT_MEDICAL_FILTERS,authority:'State / institution',level:'UG dental'}).map(e=>e.id)).toEqual(['nair-bds','gdc-mumbai-bds']);
        expect(filterMedicalRoutes(medicalRouteData.entries,{...DEFAULT_MEDICAL_FILTERS,exam:'NEET UG',level:'PG dental'})).toEqual([]);
    });
    it('rejects mixed scope, level, exam, source, institute or cycle',()=>{
        for(const patch of [{scope:'All India'},{level:'PG dental'},{exam:'NEET PG'},{source:'https://example.com/'},{nirfId:'IR-D-N-16'},{cycle:'January 2027'}]){
            const copy=structuredClone(medicalRouteData);Object.assign(copy.entries[0],patch);expect(()=>parseMedicalAdmissionRoutes(copy)).toThrow();
        }
    });
});
