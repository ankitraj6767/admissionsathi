import {describe,it,expect} from 'vitest';
import {keralaPgDentalData,parseKeralaPgDentalRanks} from '@/lib/kerala-pg-dental-ranks';
import {filterKeralaPgDentalRows,DEFAULT_KERALA_PG_DENTAL_FILTERS,packKeralaPgDentalRows,unpackKeralaPgDentalRows} from '@/lib/kerala-pg-dental-filters';
describe('Kerala CEE PG dental official aggregate',()=>{
 it('preserves all 202 exact named category ranks, 9 printed programmes, 20 colleges and G/S type',()=>{
 const rows=keralaPgDentalData.records; expect(rows).toHaveLength(202); expect(new Set(rows.map(r=>r.course)).size).toBe(9);expect(new Set(rows.map(r=>r.collegeCode)).size).toBe(20);expect(rows.filter(r=>r.typeCode==='G')).toHaveLength(27);expect(rows.filter(r=>r.typeCode==='S')).toHaveLength(175);
 const packed=packKeralaPgDentalRows(rows);expect(unpackKeralaPgDentalRows(packed)).toEqual(rows);expect(JSON.stringify(packed).length).toBeLessThan(JSON.stringify(rows).length/3);
 });
 it('preserves exact programme and category filters and source coordinates',()=>{
 const f={...DEFAULT_KERALA_PG_DENTAL_FILTERS,college:'KKD',typeCode:'G' as const};
 expect(filterKeralaPgDentalRows(keralaPgDentalData.records,f)[0]).toMatchObject({id:'1:3:4',rankRaw:'36',course:'Conservative Dentistry and Endodontics',category:'SM'});
 expect(filterKeralaPgDentalRows(keralaPgDentalData.records,{...f,typeCode:'S'})).toEqual([]);
 expect(filterKeralaPgDentalRows(keralaPgDentalData.records,{...f,course:'Orthodontics and Dentofacial Orthopaedics'})[0]).toMatchObject({rankRaw:'38',page:3});
 });
 it('rejects replacement, altered rank/type/printed programme/category or source checksum',()=>{
 for(const change of [(d:typeof keralaPgDentalData)=>{d.records[0].rankRaw='1';},(d:typeof keralaPgDentalData)=>{d.records[0].category='SC';},(d:typeof keralaPgDentalData)=>{d.records[0].typeCode='S';},(d:typeof keralaPgDentalData)=>{d.records[0].course='Orthodontics and Dentofacial Orthopaedics';},(d:typeof keralaPgDentalData)=>{d.records[0]=d.records[1];},(d:typeof keralaPgDentalData)=>Object.assign(d,{sourceSha256:'a'.repeat(64)})]){const d=structuredClone(keralaPgDentalData);change(d);expect(()=>parseKeralaPgDentalRanks(d)).toThrow();}
 });
});
