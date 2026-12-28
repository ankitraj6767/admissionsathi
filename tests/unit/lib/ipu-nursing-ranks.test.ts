import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/ipu-nursing-2026-ranks.json';
import {ipuNursingData,parseIpuNursing,queryIpuNursing} from '@/lib/ipu-nursing-ranks';
describe('GGSIPU Code115 NEET nursing evidence',()=>{
 it('preserves all 168 pairs, 178 blanks and 430 physical cells across three exact PDF rounds',()=>{
  expect(ipuNursingData.records).toHaveLength(168);
  expect(ipuNursingData.documents.map(d=>[d.instituteRows,d.recordCount,d.emptyCells,d.reconciledCells])).toEqual([[8,50,46,120],[10,60,60,150],[10,58,72,160]]);
  expect(ipuNursingData.records.filter(r=>r.minAnnotation||r.maxAnnotation)).toHaveLength(22);
  expect(ipuNursingData.records.filter(r=>r.minRank>r.maxRank)).toEqual([expect.objectContaining({round:3,serial:4,code:'OPDFHS',minRank:566437,maxRank:359020,minAnnotation:'(p vi)',maxAnnotation:'(p viii)',legend:null})]);
 });
 it('all source pairs and blanks partition exactly by round-specific code; conflicting legends preserved',()=>{
  let rows=0,blanks=0;
  for(const d of ipuNursingData.documents)for(const c of d.codes){const q=queryIpuNursing({round:String(d.round),code:c.code})!;rows+=q.rows.length;blanks+=q.empty;expect(q.rows.every(r=>r.round===d.round&&r.code===c.code&&r.legend===c.legend)).toBe(true);}
  expect([rows,blanks]).toEqual([168,178]);expect(queryIpuNursing({round:'1',code:'EWNOOS'})?.scope.legend).toBe('Delhi EWS');expect(queryIpuNursing({round:'2',code:'EWNOOS'})?.scope.legend).toBe('OUTSIDE EWS');expect(queryIpuNursing({round:'3',code:'EWNOOS'})?.scope.legend).toBeNull();
 });
 it('withholds unverified rounds, CET, aliases, absent codes and nonscalar values',()=>{
  for(const f of [{round:'4'},{round:'CET'},{round:['1','2']},{round:'2',code:'OPPHHS'},{code:'Open'},{code:['OPNOHS','SCNOHS']}])expect(queryIpuNursing(f)).toBeNull();
 });
 it('rejects changed labels, ranks, annotations, rank metric and source urls',()=>{
  const patch=(v:Record<string,unknown>)=>({...raw,records:raw.records.map(r=>r.round===3&&r.serial===4&&r.code==='OPDFHS'?{...r,...v}:r)});
  for(const v of [{...raw,metric:'AIR'},patch({minRank:359020}),patch({minAnnotation:''}),patch({legend:'Delhi General Defence'}),{...raw,documents:raw.documents.map(d=>({...d,source:'https://example.org'}))}])expect(()=>parseIpuNursing(v)).toThrow();
 });
});
