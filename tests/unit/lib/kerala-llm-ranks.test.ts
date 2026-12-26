import {describe,it,expect} from 'vitest';
import {keralaLlmData,parseKeralaLlmRanks} from '@/lib/kerala-llm-ranks';
import {filterKeralaLlmRows,DEFAULT_KERALA_LLM_FILTERS,packKeralaLlmRows,unpackKeralaLlmRows} from '@/lib/kerala-llm-filters';
describe('Kerala CEE LL.M official aggregate',()=>{
 it('preserves all 82 exact named category ranks, nine printed programmes, sixteen college codes and G/S type',()=>{
 const rows=keralaLlmData.records; expect(rows).toHaveLength(82);expect(new Set(rows.map(r=>r.course)).size).toBe(9);expect(new Set(rows.map(r=>r.collegeCode)).size).toBe(16);expect(rows.filter(r=>r.typeCode==='G')).toHaveLength(28);expect(rows.filter(r=>r.typeCode==='S')).toHaveLength(54);
 const packed=packKeralaLlmRows(rows);expect(unpackKeralaLlmRows(packed)).toEqual(rows);expect(JSON.stringify(packed).length).toBeLessThan(JSON.stringify(rows).length/3);
 });
 it('preserves programme/category filters and continuation source coordinates',()=>{
 expect(filterKeralaLlmRows(keralaLlmData.records,{...DEFAULT_KERALA_LLM_FILTERS,college:'KKL',typeCode:'G'})[0]).toMatchObject({id:'1:4:4',rankRaw:'39',course:'LL.M',category:'SM'});
 expect(filterKeralaLlmRows(keralaLlmData.records,{...DEFAULT_KERALA_LLM_FILTERS,college:'KKL',typeCode:'S'})).toEqual([]);
 expect(filterKeralaLlmRows(keralaLlmData.records,{...DEFAULT_KERALA_LLM_FILTERS,course:'Commercial Law',college:'MKL',typeCode:'S'})[0]).toMatchObject({rankRaw:'412',page:2});
 });
 it('rejects altered rank/type/printed programme/category, duplicate or source checksum',()=>{
 for(const change of [(d:typeof keralaLlmData)=>{d.records[0].rankRaw='1';},(d:typeof keralaLlmData)=>{d.records[0].category='SC';},(d:typeof keralaLlmData)=>{d.records[0].typeCode='S';},(d:typeof keralaLlmData)=>{d.records[0].course='Commercial Law';},(d:typeof keralaLlmData)=>{d.records[0]=d.records[1];},(d:typeof keralaLlmData)=>Object.assign(d,{sourceSha256:'a'.repeat(64)})]){const d=structuredClone(keralaLlmData);change(d);expect(()=>parseKeralaLlmRanks(d)).toThrow();}
 });
});
