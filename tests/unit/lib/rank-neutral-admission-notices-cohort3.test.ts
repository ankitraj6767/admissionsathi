import {describe,it,expect} from 'vitest';
import source from '../../../data/verified/rank-neutral-admission-notices-3.json';
import { validateRankNeutralAdmissionNotices,rankNeutralAdmissionNotices,rankNeutralTimingLabel,filterRankNeutralAdmissionNotices } from '@/lib/rank-neutral-admission-notices';
describe('specialist national test schedule references',()=>{
 it('pins 12 government issuer identities and 32 explicit milestones',()=>{
  const rows=validateRankNeutralAdmissionNotices(source).rows;
  expect(rows).toHaveLength(12);expect(rows.flatMap(r=>r.milestones)).toHaveLength(32);
  const nid=rows.filter(r=>r.sourceId.startsWith('issuer-nid-'));
  const iiser=rows.filter(r=>r.sourceId.startsWith('issuer-iiser-'));
  expect(nid).toHaveLength(5);expect(iiser).toHaveLength(7);
  for(const r of nid){expect(r.milestones[0]?.timing).toEqual({precision:'day',date:'2026-11-30'});expect(rankNeutralTimingLabel(r.milestones[1]!)).toContain('Historical');expect(r.limitation).toContain('subject to revision');}
  for(const r of iiser){expect(r.milestones).toEqual([{label:'IISER Aptitude Test (national)',certainty:'published',timing:{precision:'day',date:'2027-06-06'}}]);expect(r.limitation).toContain('not a local college application deadline');}
  expect(rankNeutralAdmissionNotices).toHaveLength(57);expect(filterRankNeutralAdmissionNotices(rankNeutralAdmissionNotices,'IISER','')).toHaveLength(7);
 });
 it('fails closed on unsupported dates, shared portal spoof, or changed institutional ownership marker',()=>{
  for(const change of [{sourceUrl:'https://unverified.iiseradmission.in/'},{city:'Unreviewed city'},{cycle:'2028'},{ownership:'Private'}]){
   const altered=structuredClone(source);Object.assign(altered.rows[0]!,change);expect(()=>validateRankNeutralAdmissionNotices(altered)).toThrow();
  }
  const altered=structuredClone(source);Object.assign(altered.rows[0]!.milestones[0]!.timing,{date:'2027-01-01'});expect(()=>validateRankNeutralAdmissionNotices(altered)).toThrow();
 });
});
