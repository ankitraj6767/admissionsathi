import {describe,it,expect} from 'vitest';
import {keralaPgNursingData,parseKeralaPgNursingRanks} from '@/lib/kerala-pg-nursing-ranks';
import {filterKeralaPgNursingRows,DEFAULT_KERALA_PG_NURSING_FILTERS,packKeralaPgNursingRows,unpackKeralaPgNursingRows,KERALA_PG_NURSING_COURSES} from '@/lib/kerala-pg-nursing-filters';
describe('Kerala CEE postgraduate nursing official aggregate',()=>{
 it('preserves all 135 exact named category ranks, five printed programmes, 30 college codes and G/S type',()=>{
 const rows=keralaPgNursingData.records; expect(rows).toHaveLength(135);expect(new Set(rows.map(r=>r.course)).size).toBe(5);expect(new Set(rows.map(r=>r.collegeCode)).size).toBe(30);expect(rows.filter(r=>r.typeCode==='G')).toHaveLength(88);expect(rows.filter(r=>r.typeCode==='S')).toHaveLength(47);expect(KERALA_PG_NURSING_COURSES).toContain('Obstetrics & Gynaaecology Nursing');
 const packed=packKeralaPgNursingRows(rows);expect(unpackKeralaPgNursingRows(packed)).toEqual(rows);expect(JSON.stringify(packed).length).toBeLessThan(JSON.stringify(rows).length/3);
 });
 it('preserves programme/category filters and continuation source coordinates',()=>{
 expect(filterKeralaPgNursingRows(keralaPgNursingData.records,{...DEFAULT_KERALA_PG_NURSING_FILTERS,college:'KKN',typeCode:'G'})[0]).toMatchObject({id:'3:10:4',rankRaw:'35',course:'Medical Surgical Nursing',category:'SM'});
 expect(filterKeralaPgNursingRows(keralaPgNursingData.records,{...DEFAULT_KERALA_PG_NURSING_FILTERS,college:'KKN',typeCode:'S'})).toEqual([]);
 expect(filterKeralaPgNursingRows(keralaPgNursingData.records,{...DEFAULT_KERALA_PG_NURSING_FILTERS,college:'GMN',typeCode:'S'})[0]).toMatchObject({rankRaw:'219',page:4});
 });
 it('rejects altered rank/type/printed programme/category, duplicate or source checksum',()=>{
 for(const change of [(d:typeof keralaPgNursingData)=>{d.records[0].rankRaw='1';},(d:typeof keralaPgNursingData)=>{d.records[0].category='SC';},(d:typeof keralaPgNursingData)=>{d.records[0].typeCode='S';},(d:typeof keralaPgNursingData)=>{d.records[0].course='Medical Surgical Nursing';},(d:typeof keralaPgNursingData)=>{d.records[0]=d.records[1];},(d:typeof keralaPgNursingData)=>Object.assign(d,{sourceSha256:'a'.repeat(64)})]){const d=structuredClone(keralaPgNursingData);change(d);expect(()=>parseKeralaPgNursingRanks(d)).toThrow();}
 });
});
