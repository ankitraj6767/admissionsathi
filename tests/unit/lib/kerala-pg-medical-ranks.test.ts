import {describe,it,expect} from 'vitest';
import {keralaPgMedicalData,parseKeralaPgMedicalRanks} from '@/lib/kerala-pg-medical-ranks';
import {filterKeralaPgMedicalRows,DEFAULT_KERALA_PG_MEDICAL_FILTERS,packKeralaPgMedicalRows,unpackKeralaPgMedicalRows} from '@/lib/kerala-pg-medical-filters';
describe('Kerala CEE PG medical official aggregate',()=>{
 it('preserves all 649 exact named category ranks, 28 printed programmes, 30 colleges and G/S type',()=>{
 const rows=keralaPgMedicalData.records; expect(rows).toHaveLength(649); expect(new Set(rows.map(r=>r.course)).size).toBe(28);expect(new Set(rows.map(r=>r.collegeCode)).size).toBe(30);expect(rows.filter(r=>r.typeCode==='G')).toHaveLength(307);expect(rows.filter(r=>r.typeCode==='S')).toHaveLength(342);
 const packed=packKeralaPgMedicalRows(rows);expect(unpackKeralaPgMedicalRows(packed)).toEqual(rows);expect(JSON.stringify(packed).length).toBeLessThan(JSON.stringify(rows).length/3);
 });
 it('preserves exact programme and category filters and source coordinates',()=>{
 const f={...DEFAULT_KERALA_PG_MEDICAL_FILTERS,college:'KKM',typeCode:'G' as const};
 expect(filterKeralaPgMedicalRows(keralaPgMedicalData.records,f)[0]).toMatchObject({id:'6:19:4',rankRaw:'251',course:'M D General Medicine',category:'SM'});
 expect(filterKeralaPgMedicalRows(keralaPgMedicalData.records,{...f,typeCode:'S'})).toEqual([]);
 expect(filterKeralaPgMedicalRows(keralaPgMedicalData.records,{...f,course:'M S Otorhinolaryngology'})[0]).toMatchObject({rankRaw:'6388',page:5});
 });
 it('rejects replacement, altered rank/type/printed programme/category or source checksum',()=>{
 for(const change of [(d:typeof keralaPgMedicalData)=>{d.records[0].rankRaw='1';},(d:typeof keralaPgMedicalData)=>{d.records[0].category='SC';},(d:typeof keralaPgMedicalData)=>{d.records[0].typeCode='S';},(d:typeof keralaPgMedicalData)=>{d.records[0].course='M D General Medicine';},(d:typeof keralaPgMedicalData)=>{d.records[0]=d.records[1];},(d:typeof keralaPgMedicalData)=>Object.assign(d,{sourceSha256:'a'.repeat(64)})]){const d=structuredClone(keralaPgMedicalData);change(d);expect(()=>parseKeralaPgMedicalRanks(d)).toThrow();}
 });
});
