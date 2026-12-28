import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/maharashtra-pt-2025-26.json';
import {mahaPtData,parseMahaPt,queryMahaPt,MAHA_PT_QUOTAS} from '@/lib/maharashtra-pt-ranks';
describe('Maharashtra P.T. retrospective source',()=>{
 it('reconciles all 112 literal institution codes, paired and last-only source records',()=>{
  const d=mahaPtData;
  expect(d.records).toHaveLength(921);expect(d.collegeCodes).toBe(112);expect(d.reconciledNumericSlots).toBe(5824);
  expect([d.pairedRows,d.lastOnlyRows,d.pairedBlank,d.lastBlank]).toEqual([916,5,204,667]);
  expect(d.records[0]).toEqual({page:16,sr:1,code:'6101',name:'LTMC PT, MUMBAI',course:'P.T.',instituteType:'GOVERNMENT/AIDED',quota:'SC',firstAir:533857,lastAir:533857,firstMarks:270,lastMarks:270});
  expect(d.records.find(r=>r.code==='6102'&&r.quota==='D1')).toMatchObject({firstAir:null,lastAir:196012,firstMarks:null,lastMarks:407});
  expect(d.records.filter(r=>r.lastMarks<0).map(r=>r.lastMarks).sort((a,b)=>a-b)).toEqual([-12,-10,-6,-5,-5,-4]);
 });
 it('all exact type and quota pages partition 921 aggregate records without duplication',()=>{
  let total=0,blanks=0;
  for(const instituteType of ['PRIVATE','GOVERNMENT/AIDED'])for(const quota of MAHA_PT_QUOTAS){
   const q=queryMahaPt({instituteType,quota})!;total+=q.total;blanks+=q.blankRows;
   const keys=new Set<string>();
   for(let page=1;page<=q.totalPages;page++){
    const p=queryMahaPt({instituteType,quota,page:String(page)})!;
    expect(p.rows.length).toBeLessThanOrEqual(24);
    expect(p.rows.every(r=>r.course==='P.T.'&&r.instituteType===instituteType&&r.quota===quota&&(r.firstAir===null)===p.lastOnly)).toBe(true);
    for(const r of p.rows){expect(keys.has(r.code)).toBe(false);keys.add(r.code);}
   }
   expect(keys.size).toBe(q.total);
  }
  expect(total).toBe(921);expect(blanks).toBe(871);
  expect(queryMahaPt({})?.totalPages).toBe(5);expect(queryMahaPt({page:'5'})?.rows).toHaveLength(12);
  expect(queryMahaPt({instituteType:'PRIVATE',quota:'NRI'})?.total).toBe(0);
  expect(queryMahaPt({instituteType:'GOVERNMENT/AIDED',quota:'D1'})?.total).toBe(2);
 });
 it('rejects inferred course and type aliases, repeated fields and invalid pages',()=>{
  for(const f of [{course:'BPT'},{course:'Physiotherapy'},{instituteType:'Government'},{quota:'OBC-NCL'},{quota:['OPEN','SC']},{page:'0'},{page:'01'},{page:'6'},{page:['1','2']}])expect(queryMahaPt(f)).toBeNull();
 });
 it('fails closed on tampered marks, literal source or inferred classification',()=>{
  const patch=(v:Record<string,unknown>)=>({...raw,records:raw.records.map((r,i)=>i===0?{...r,...v}:r)});
  const changeNegative={...raw,records:raw.records.map(r=>r.code==='6163'&&r.quota==='EWS'?{...r,lastMarks:0}:r)};
  for(const v of [{...raw,metric:'NEET rank'},patch({firstAir:533858}),patch({lastMarks:269}),patch({firstAir:null}),patch({course:'BPT'}),patch({instituteType:'PRIVATE'}),changeNegative])expect(()=>parseMahaPt(v)).toThrow();
 });
});
