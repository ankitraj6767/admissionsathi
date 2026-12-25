import {describe,expect,it} from 'vitest';
import manifest from '../../../data/verified/nongovernment-admission-notices-2.json';
import {nongovernmentAdmissionNotices,validateNongovernmentAdmissionNoticesCohort2} from '@/lib/nongovernment-admission-notices';

describe('additional private and deemed admission notices',()=>{
  it('adds nine distinct reviewed identities; retains original cohort',()=>{
    const rows=validateNongovernmentAdmissionNoticesCohort2(manifest).rows;
    expect(rows).toHaveLength(9);
    expect(nongovernmentAdmissionNotices).toHaveLength(19);
    expect(new Set(nongovernmentAdmissionNotices.map(r=>r.sourceId)).size).toBe(19);
    expect(rows.flatMap(r=>r.milestones)).toHaveLength(8);
    expect(rows.filter(r=>r.milestones.length===0)).toHaveLength(5);
  });
  it('preserves KL source scope, GNSU planning and Tadong course conflict',()=>{
    const rows=validateNongovernmentAdmissionNoticesCohort2(manifest).rows;
    const kl=rows.find(r=>r.id==='klef-2027-entrance')!;
    expect(kl.milestones.map(m=>m.timing)).toEqual([{precision:'day',date:'2027-01-08'},{precision:'day-range',startDate:'2027-01-09',endDate:'2027-01-10'}]);
    expect(kl.limitation).toContain('shared');
    const gnsu=rows.find(r=>r.id==='gnsu-2027-calendar')!;
    expect(gnsu.milestones.every(r=>r.certainty==='tentative')).toBe(true);
    expect(gnsu.limitation).toContain('not an application deadline');
    const smu=rows.find(r=>r.id==='smu-tadong-2027-bcom')!;
    expect(smu.campusScope).toContain('Tadong');
    expect(smu.limitation).toContain('2026');
    expect(smu.milestones[0]?.certainty).toBe('tentative');
  });
  it('rejects altered source, ownership, dates, duplicate identity and fabricated opening status',()=>{
    const examples=[(d:typeof manifest)=>{d.rows[0]!.sourceUrl='https://evil.example/';},
      (d:typeof manifest)=>{d.rows[0]!.ownership='Private';},
      (d:typeof manifest)=>{d.rows[0]!.milestones[0]!.timing={precision:'day',date:'2027-01-07'};},
      (d:typeof manifest)=>{d.rows[1]=structuredClone(d.rows[0]!);},
      (d:typeof manifest)=>{Object.assign(d.rows[0]!,{applicationOpen:true});}];
    for(const edit of examples){ const altered=structuredClone(manifest);edit(altered);expect(()=>validateNongovernmentAdmissionNoticesCohort2(altered)).toThrow(); }
  });
});
