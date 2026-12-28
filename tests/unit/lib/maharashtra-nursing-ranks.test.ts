import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/maharashtra-nursing-2025-26.json';
import {mahaNursingData,parseMahaNursing,queryMahaNursing,MAHA_NURSING_PAIRED,MAHA_NURSING_LAST} from '@/lib/maharashtra-nursing-ranks';
describe('Maharashtra Nursing exact SML retrospective source',()=>{
 it('reconciles all institutions, named scopes, original decimal strings and missing marks',()=>{
  const d=mahaNursingData;
  expect(d.institutions).toHaveLength(294);expect(d.records).toHaveLength(1837);expect(d.reconciledSlots).toBe(11896);
  expect([d.pairedRows,d.lastOnlyRows,d.pairedBlank,d.lastBlank,d.partialRows,d.decimalSmlCells,d.fullyBlankInstitutions]).toEqual([1779,58,1161,10,1,50,7]);
  expect(d.records.find(r=>r.code==='9111'&&r.quota==='VJ')).toMatchObject({firstSml:'791.10',lastSml:'791.10',firstMarks:'96',lastMarks:'96'});
  expect(d.records.find(r=>r.code==='9373'&&r.quota==='OPEN')).toMatchObject({firstSml:'5281',lastSml:'15189',firstMarks:'81',lastMarks:null});
  expect(d.institutions.find(r=>r.code==='9472')).toMatchObject({allBlank:true,page:36,sr:276});
  expect(d.records.some(r=>r.code==='9472')).toBe(false);
 });
 it('exact type/quotas and bounded pages partition all source records once',()=>{
  let total=0,blank=0;
  for(const instituteType of ['PRIVATE','GOVERNMENT/AIDED'])for(const quota of instituteType==='PRIVATE'?MAHA_NURSING_PAIRED:[...MAHA_NURSING_PAIRED,...MAHA_NURSING_LAST]){
   const q=queryMahaNursing({instituteType,quota})!;total+=q.total;blank+=q.blankRows;
   const seen=new Set<string>();
   for(let page=1;page<=q.totalPages;page++){
    const p=queryMahaNursing({instituteType,quota,page:String(page)})!;
    expect(p.rows.length).toBeLessThanOrEqual(24);
    expect(p.rows.every(r=>r.instituteType===instituteType&&r.quota===quota)).toBe(true);
    for(const r of p.rows){expect(seen.has(r.code)).toBe(false);seen.add(r.code);}
   }
   expect(seen.size).toBe(q.total);
  }
  expect(total).toBe(1837);expect(blank).toBe(1171);
  expect(queryMahaNursing({})?.total).toBe(270);expect(queryMahaNursing({page:'12'})?.rows).toHaveLength(6);
  expect(queryMahaNursing({instituteType:'GOVERNMENT/AIDED',quota:'D3'})?.total).toBe(7);
 });
 it('rejects unavailable private last-only quota and inferred course/type aliases',()=>{
  for(const f of [{instituteType:'PRIVATE',quota:'D1'},{instituteType:'GOVERNMENT/AIDED',quota:'NRI'},{course:'BSc Nursing'},{instituteType:'Government'},{quota:['OPEN','SC']},{page:'0'},{page:'13'},{page:['1','2']}])expect(queryMahaNursing(f)).toBeNull();
 });
 it('fails closed on normalized SML, invented marks or reclassified blank institutions',()=>{
  const patch=(v:Record<string,unknown>)=>({...raw,records:raw.records.map(r=>r.code==='9111'&&r.quota==='VJ'?{...r,...v}:r)});
  const missing={...raw,records:raw.records.map(r=>r.code==='9373'&&r.quota==='OPEN'?{...r,lastMarks:'0'}:r)};
  const blank={...raw,institutions:raw.institutions.map(r=>r.code==='9472'?{...r,allBlank:false}:r)};
  for(const v of [{...raw,metric:'AIR'},patch({firstSml:'791.1'}),patch({firstSml:791.10}),patch({lastMarks:'97'}),missing,blank])expect(()=>parseMahaNursing(v)).toThrow();
 });
});
