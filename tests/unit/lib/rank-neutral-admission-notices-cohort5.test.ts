import {describe,it,expect} from 'vitest';
import source from '../../../data/verified/rank-neutral-admission-notices-5.json';
import {validateRankNeutralAdmissionNotices,rankNeutralAdmissionNotices,rankNeutralTimingLabel} from '@/lib/rank-neutral-admission-notices';
describe('additional exact government admission source notices',()=>{
    it('pins twelve new institution identities and thirty exact scoped milestones',()=>{
        const d=validateRankNeutralAdmissionNotices(source);
        expect(d.rows).toHaveLength(12);expect(d.rows.flatMap(r=>r.milestones)).toHaveLength(30);
        expect(rankNeutralAdmissionNotices).toHaveLength(57);expect(new Set(rankNeutralAdmissionNotices.map(r=>r.sourceId)).size).toBe(57);
    });
    it('keeps nationally mirrored tentative CUET-PG dates separate from institution admissions',()=>{
        const d=validateRankNeutralAdmissionNotices(source).rows.find(r=>r.id==='dhsgsu-cuet-pg-2027')!;
        expect(d.milestones.every(m=>m.certainty==='tentative')).toBe(true);
        expect(d.milestones[0]!.timing).toEqual({precision:'day-range',startDate:'2026-12-21',endDate:'2027-01-11'});
        expect(d.milestones.at(-1)!.timing).toEqual({precision:'day',date:'2027-03-02'});
        expect(d.milestones.at(-1)!.label).toContain('no end stated');expect(d.limitation).toContain('not a separate university application');
    });
    it('retains Mangalagiri applicant deadline, conditional result, Nagaland different campus and unknown nursing day',()=>{
        const d=validateRankNeutralAdmissionNotices(source).rows;
        const aiims=d.find(r=>r.id==='aiims-mangalagiri-phd-jan-2027')!;
        expect(aiims.milestones[0]!.timing).toEqual({precision:'day',date:'2027-01-15'});
        expect(rankNeutralTimingLabel(aiims.milestones.at(-1)!)).toContain('Tentative');
        const nagaland=d.find(r=>r.id==='nagaland-university-biotech-phd-winter-2027')!;
        expect(nagaland.campusScope).toContain('Kohima campus');expect(nagaland.limitation).toContain('not fresh application');
        expect(d.find(r=>r.id==='igntu-bsc-nursing-jan-2027')!.milestones).toEqual([]);
    });
    it('preserves historical extensions, issuer conflicts and no unsupported dates',()=>{
        const d=validateRankNeutralAdmissionNotices(source).rows;
        expect(d.find(r=>r.id==='nit-goa-phd-jan-2027')?.limitation).toContain('brochure says July');
        expect(d.find(r=>r.id==='eflu-ug-pg-phd-2026-closure')?.limitation).toContain('does not establish closure');
        expect(rankNeutralTimingLabel(d.find(r=>r.id==='central-university-kerala-pg-2026')!.milestones[0]!)).toContain('Historical');
        for(const change of [{city:'Other campus'},{sourceUrl:'https://unreviewed.example/'},{cycle:'2029'},{ownership:'Private'}]){
            const x=structuredClone(source);Object.assign(x.rows[0]!,change);expect(()=>validateRankNeutralAdmissionNotices(x)).toThrow();
        }
        const changed=structuredClone(source);changed.rows[0]!.milestones[0]!.certainty='published';
        expect(()=>validateRankNeutralAdmissionNotices(changed)).toThrow();
    });
});
