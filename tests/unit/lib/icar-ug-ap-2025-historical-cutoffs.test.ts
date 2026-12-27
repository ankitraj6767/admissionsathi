import {describe,it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import facts from '../../../data/verified/icar-ug-2025-ap-first-round-cutoffs.json';
import {ICAR_AP_FACTS_HASH,ICAR_AP_SUMMARY,getIcarApPage} from '@/lib/icar-ug-ap-2025-historical-cutoffs';
import {ICAR_AP_COURSES,ICAR_AP_COUNTS,parseIcarApScope} from '@/lib/icar-ug-ap-2025-scope';
describe('ICAR 2025 exact Andhra Pradesh First Round cohort',()=>{
 it('pins full target and source denominators',()=>{
  expect(createHash('sha256').update(JSON.stringify(facts)+'\n').digest('hex')).toBe(ICAR_AP_FACTS_HASH);
  expect(ICAR_AP_SUMMARY).toMatchObject({records:70,cells:630,sourcePages:886,targetPages:6,universityLabels:28,courses:12,categories:6,round:'First Round',domicile:'Andhra Pradesh',categoryCounts:{SC:21,OBC:18,UR:16,ST:10,EWS:4,PwD:1}});
  expect(Array.from({length:6},(_,i)=>facts.rows.filter(r=>r[0]===i+1).length)).toEqual([12,15,12,11,11,9]);
 });
 it('all exact scopes with literal decimal and rank strings, bounded pages',()=>{
  const pages=[1,2,3].map(page=>getIcarApPage({course:'all',page})!);expect(pages.map(p=>p.rows.length)).toEqual([24,24,22]);const rows=pages.flatMap(p=>p.rows);expect(rows).toHaveLength(70);expect(new Set(rows.map(r=>JSON.stringify(r.slice(2,7)))).size).toBe(70);
  expect(rows[0]).toEqual([1,2,'First Round','Andhra Pradesh','B.Sc. (Hons.) Agriculture','Acharya N G Ranga Agricultural University, Administrative Office, Lam, Guntur, Andhra Pradesh - 522 034 (AP)','UR','477.1761013','477.1761013','3127','3127']);
  expect(rows.every(r=>r[2]==='First Round'&&r[3]==='Andhra Pradesh')).toBe(true);
  for(const course of ICAR_AP_COURSES)expect(getIcarApPage({course,page:1})?.count).toBe(ICAR_AP_COUNTS[course]);
 });
 it('strict public query and literal spelling, no other-domicile substitution',()=>{
  expect(parseIcarApScope({})).toEqual({course:'all',page:1});expect(parseIcarApScope({course:'B.Sc. (Hons.) Nutural Farming',page:'1'})).not.toBeNull();
  for(const q of [{course:'B.Sc. (Hons.) Natural Farming',page:'1'},{course:'all',page:'4'},{course:'B.Tech. Food Technology',page:'2'},{course:'all',page:['1','2']},{course:'all',page:'1',rank:'100'},{course:'all',page:'1',domicile:'Bihar'}])expect(parseIcarApScope(q)).toBeNull();
 });
});
