import {describe,it,expect} from 'vitest';
import {teacherPharmacyData,parseTeacherPharmacyRoutes,filterTeacherPharmacyRoutes,DEFAULT_TEACHER_PHARMACY_FILTERS} from '@/lib/teacher-pharmacy-admission-routes';
describe('Teacher education and pharmacy official routes',()=>{
    it('retains 15 exact route records and 10 existing institution identities',()=>{
        expect(teacherPharmacyData.entries).toHaveLength(15);
        expect(new Set(teacherPharmacyData.entries.map(e=>e.nirfId)).size).toBe(10);
        expect(teacherPharmacyData.entries.filter(e=>e.cycle==='2027–28').map(e=>e.id)).toEqual(['du-bed','du-med']);
    });
    it('keeps ITEP, B.Ed, M.Ed, first-year pharmacy and lateral entry distinct',()=>{
        expect(filterTeacherPharmacyRoutes(teacherPharmacyData.entries,{...DEFAULT_TEACHER_PHARMACY_FILTERS,route:'NCET'})).toHaveLength(6);
        expect(filterTeacherPharmacyRoutes(teacherPharmacyData.entries,{...DEFAULT_TEACHER_PHARMACY_FILTERS,route:'NCET',level:'Standalone B.Ed.'})).toEqual([]);
        expect(filterTeacherPharmacyRoutes(teacherPharmacyData.entries,{...DEFAULT_TEACHER_PHARMACY_FILTERS,sector:'Pharmacy',route:'MET'}).map(e=>e.id)).toEqual(['mahe-bpharm','mahe-pharmd']);
        expect(filterTeacherPharmacyRoutes(teacherPharmacyData.entries,{...DEFAULT_TEACHER_PHARMACY_FILTERS,level:'Lateral-entry pharmacy'}).map(e=>e.id)).toEqual(['goa-bpharm-lateral']);
    });
    it('rejects stale cycle, incorrect programme or route and changed source identity',()=>{
        for(const patch of [{cycle:'2027–28'},{route:'CUET PG'},{programme:'B.Ed.'},{source:'https://example.com/'},{nirfId:'IR-O-U-0120'}]){
            const copy=structuredClone(teacherPharmacyData);Object.assign(copy.entries[0],patch);expect(()=>parseTeacherPharmacyRoutes(copy)).toThrow();
        }
    });
});
