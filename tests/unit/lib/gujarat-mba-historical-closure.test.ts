import {describe,it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import facts from '../../../data/verified/gujarat-mba-2025-26-closure.json';
import {GUJ_MBA_FACTS_HASH,GUJ_MBA_SUMMARY,getGujMbaPage} from '@/lib/gujarat-mba-historical-closure';
import {GUJ_MBA_CATEGORIES,parseGujMbaScope,parseGujMbaDecimal,gujMbaRange,compareGujMbaCell} from '@/lib/gujarat-mba-closure-scope';
describe('Official Gujarat MBA government-seat closure aggregate',()=>{
 it('pins complete source and all logical categories, merged identity and literal blank groups',()=>{
  expect(createHash('sha256').update(JSON.stringify(facts)+'\n').digest('hex')).toBe(GUJ_MBA_FACTS_HASH);expect(GUJ_MBA_SUMMARY).toMatchObject({records:87,logicalCells:2871,physicalCells:2855,mergedNoncells:16,mergedRows:4,institutes:74,programmes:17,instituteProgrammes:83,numeric:145,blank:464,reverseScore:5});
  const groups=GUJ_MBA_CATEGORIES.flatMap(category=>[1,2,3,4].flatMap(page=>getGujMbaPage({quota:'HS',category,page})!.rows).concat(getGujMbaPage({quota:'AI',category,page:1})!.rows));expect(groups).toHaveLength(609);expect(groups.filter(r=>gujMbaRange(r.cell,'rank')!==null)).toHaveLength(145);
 });
 it('exact merged identity, fractional rank and reversed score retained with withholding',()=>{
  const open=getGujMbaPage({quota:'HS',category:'OPEN',page:1})!.rows;expect(open[0]).toMatchObject({page:1,tableRow:3,instituteCode:'801676',cell:['10594','65.447742','13175','1.1007945']});expect(open.find(r=>r.instituteCode==='801678')).toMatchObject({identity:'merged identity',tableRow:5});
  const ds=getGujMbaPage({quota:'HS',category:'DS',page:1})!.rows.find(r=>r.instituteCode==='801683')!;expect(ds.cell).toEqual(['10900','53.3806','10900','53.381']);expect(gujMbaRange(ds.cell,'score')).toBeNull();expect(compareGujMbaCell(ds.cell,'score','53.3808',true)).toBeNull();expect(compareGujMbaCell(ds.cell,'rank','10900',true)).toBe('within');
  const fractional=getGujMbaPage({quota:'HS',category:'SEBC',page:1})!.rows.find(r=>r.instituteCode==='801682')!;expect(fractional.cell[0]).toBe('12659.5');expect(compareGujMbaCell(fractional.cell,'rank','12659.4999999',true)).toBe('below');expect(compareGujMbaCell(fractional.cell,'rank','12659.5',true)).toBe('within');
 });
 it('strict decimal input, exact metric/whole scope confirmation and no malformed values',()=>{
  expect(parseGujMbaDecimal('12659.5')).toBe(BigInt('126595000000'));for(const v of ['','-1','01',' 1','1e3','1.','1.12345678','123x','1234567890'])expect(parseGujMbaDecimal(v)).toBeNull();
  const row=getGujMbaPage({quota:'HS',category:'OPEN',page:1})!.rows[0];expect(compareGujMbaCell(row.cell,'rank','10594',false)).toBeNull();expect(compareGujMbaCell(row.cell,'rank','10594',true)).toBe('within');expect(compareGujMbaCell(row.cell,'score','1.1007945',true)).toBe('within');expect(compareGujMbaCell(row.cell,'score','65.4477421',true)).toBe('above');
  expect(parseGujMbaScope({})).toEqual({quota:'HS',category:'OPEN',page:1});for(const q of [{quota:'AI',category:'OPEN',page:'2'},{quota:'HS',category:'OBC',page:'1'},{quota:'HS',category:'OPEN',page:['1','2']},{quota:'HS',category:'OPEN',page:'1',rank:'1'}])expect(parseGujMbaScope(q)).toBeNull();
 });
});
