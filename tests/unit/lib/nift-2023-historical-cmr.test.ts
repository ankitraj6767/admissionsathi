import {describe,it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import facts from '../../../data/verified/nift-2023-historical-cmr.json';
import {NIFT_2023_FACTS_HASH,NIFT_2023_SUMMARY,getNift2023Page} from '@/lib/nift-2023-historical-cmr';
import {NIFT_2023_COUNTS,NIFT_2023_COURSES,NIFT_2023_PAGE_SIZE,parseNift2023Scope} from '@/lib/nift-2023-cmr-scope';
describe('NIFT 2023 archival CMR source',()=>{
 it('pins exact source facts and all literal denominators',()=>{
  expect(createHash('sha256').update(JSON.stringify(facts)+'\n').digest('hex')).toBe(NIFT_2023_FACTS_HASH);
  expect(NIFT_2023_SUMMARY).toMatchObject({rows:684,cells:3420,courses:10,campusLabels:32,nriCampusLabels:14,categories:12,nri:56,domicile:94,pwd:33,pages:25,round:null});
 });
 it('all source rows across exact bounded course pages; no aliases or duplicate scopes',()=>{
  const rows=NIFT_2023_COURSES.flatMap(course=>Array.from({length:Math.ceil(NIFT_2023_COUNTS[course]/NIFT_2023_PAGE_SIZE)},(_,i)=>getNift2023Page({course,page:i+1})).flat());
  expect(rows).toHaveLength(684);expect(new Set(rows.map(r=>JSON.stringify(r.slice(2,5)))).size).toBe(684);expect(rows.every(r=>r[5]>0&&r[5]<=r[6])).toBe(true);
  expect(getNift2023Page({course:'Accessory Design',page:1})[0]).toEqual([1,1,'Accessory Design','Bangalore','EWS',1099,2179]);
  expect(getNift2023Page({course:'Accessory Design',page:1})[5]).toEqual([1,6,'Accessory Design','Bangalore - (NRI Sponsored Seat)','NRI',4849,7244]);
 });
 it('rejects unsupported/malformed public courses and query scope',()=>{
  expect(parseNift2023Scope({})).toEqual({course:'Fashion Design',page:1});expect(parseNift2023Scope({course:'Fashion Design',page:'6'})).toEqual({course:'Fashion Design',page:6});
  for(const q of [{course:'Fashion Design',page:'7'},{course:'B.Des',page:'1'},{course:'fashion design',page:'1'},{course:['Fashion Design','Accessory Design'],page:'1'},{course:'Fashion Design',page:'01'},{course:'Fashion Design',page:'1',rank:'2'}])expect(parseNift2023Scope(q)).toBeNull();
 });
});
