import {describe,it,expect} from 'vitest';
import data from '../../../data/verified/rank-neutral-admission-notices-4.json';
import {rankNeutralAdmissionNotices,validateRankNeutralAdmissionNotices,rankNeutralTimingLabel} from '@/lib/rank-neutral-admission-notices';
describe('medical and agricultural official admission references',()=>{
 it('matches 12 new campuses and six dated milestones, maintaining source-only scope',()=>{
   const rows=validateRankNeutralAdmissionNotices(data).rows;
   expect(rows).toHaveLength(12);expect(rows.flatMap(r=>r.milestones)).toHaveLength(6);expect(rankNeutralAdmissionNotices).toHaveLength(45);
   const find=(id:string)=>rows.find(row=>row.sourceId===id)!;
   expect(find('issuer-aiims-nagpur').milestones).toEqual([]);
   expect(find('issuer-aiims-bathinda').milestones).toEqual([]);
   expect(find('issuer-aiims-gorakhpur').milestones[0]?.label).toContain('academic session commencement');
   expect(find('issuer-aiims-gorakhpur').limitation).toContain('not an application');
   expect(find('issuer-rani-lakshmi-bai-central-agricultural-university').limitation).toContain('Datia');
   expect(rankNeutralTimingLabel(find('issuer-jawaharlal-nehru-krishi-vishwa-vidyalaya').milestones[1]!)).toContain('Historical');
   expect(find('issuer-jawaharlal-nehru-krishi-vishwa-vidyalaya').milestones[1]?.timing).toEqual({precision:'day',date:'2026-07-09'});
 });
 it('rejects changed issuer scope, date or eligibility claims',()=>{
    for(const change of [{sourceUrl:'https://example.com/'},{limitation:'Applications now open'},{programme:'Unreviewed programme'}]){
      const changed=structuredClone(data);Object.assign(changed.rows[0]!,change);expect(()=>validateRankNeutralAdmissionNotices(changed)).toThrow();
    }
    const changed=structuredClone(data);changed.rows[0]!.milestones=[structuredClone(changed.rows[1]!.milestones[0]!)];expect(()=>validateRankNeutralAdmissionNotices(changed)).toThrow();
 });
});
