import {describe,it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import facts from '../../../data/verified/nata-2025-2026-qualification-policy.json';
import {NATA_EVIDENCE_HASH,NATA_EVIDENCE,NATA_2025_THRESHOLDS} from '@/lib/nata-qualification-evidence';
import {compareNata2025,parseNataMark} from '@/lib/nata-qualification-scope';
describe('NATA exact separate historical rules',()=>{
 it('pins 2025 minima and latest 2026 V2 policy without raw threshold',()=>{
  expect(createHash('sha256').update(JSON.stringify(facts)+'\n').digest('hex')).toBe(NATA_EVIDENCE_HASH);
  expect(NATA_2025_THRESHOLDS).toEqual({partAMax:80,partBMax:120,totalMax:200,partAMin:20,partBMin:30,totalMin:70});
  expect(NATA_EVIDENCE.source2026).toMatchObject({version:'V2.0',releasedOn:'2026-04-10',rawMinimum:null,phase1MaxAttempts:2,phase2MaxAttempts:1,phase1Percentile:true,phase2Percentile:false});
  expect(NATA_EVIDENCE.source2026.carryoverTable).toEqual([['Status in NATA 2025','Attempts in NATA 2026','Final Raw Score considered in NATA 2026'],['Obtained a valid 2025 score','1st Attempt (Phase-I)','Better of both scores of NATA 2025 & 2026'],[null,'1st & 2nd Attempt (Phase-I)','Best of two scores of NATA 2026 (NATA 2025 score shall be rendered invalid)'],[null,'1st Attempt (Phase-2) (if not appeared during Phase-1)','NATA 2026 score (NATA 2025 score shall be rendered invalid)']]);
 });
 it('all three 2025 numeric minima independent and inclusive, precise decimals',()=>{
  const t=NATA_2025_THRESHOLDS;expect(compareNata2025(t,'20','50',true)).toEqual({partA:true,partB:true,total:true});expect(compareNata2025(t,'40','30',true)).toEqual({partA:true,partB:true,total:true});
  expect(compareNata2025(t,'19.999999','80',true)).toEqual({partA:false,partB:true,total:true});expect(compareNata2025(t,'50','29.999999',true)).toEqual({partA:true,partB:false,total:true});expect(compareNata2025(t,'20','49.999999',true)).toEqual({partA:true,partB:true,total:false});expect(compareNata2025(t,'80','120',true)).toEqual({partA:true,partB:true,total:true});
  expect(compareNata2025(t,'20','50',false)).toBeNull();expect(compareNata2025(t,'80.000001','60',true)).toBeNull();expect(compareNata2025(t,'20','120.000001',true)).toBeNull();
 });
 it('whole decimal parser, no partial values or oversized score',()=>{
  expect(parseNataMark('0',80)).toBe(0);expect(parseNataMark('80.000000',80)).toBe(80000000);expect(parseNataMark('120',120)).toBe(120000000);
  for(const v of ['',' 20','20 ','-1','020','20.','20.0000001','20x','2e1','81','800'])expect(parseNataMark(v,80)).toBeNull();
 });
});
