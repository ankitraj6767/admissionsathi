import { describe,expect,it } from 'vitest';
import supplemental from '../../../data/verified/rank-neutral-admission-notices-2.json';
import manifest from '../../../data/verified/rank-neutral-admission-notices-1.json';
import { validateRankNeutralAdmissionNotices,rankNeutralAdmissionNotices,filterRankNeutralAdmissionNotices,formatRankNeutralAdmissionTiming,rankNeutralTimingLabel } from '@/lib/rank-neutral-admission-notices';
describe('regional admission reference notices',()=>{
    it('validates 12 government identities and 15 issuer milestones',()=>{
        const rows=validateRankNeutralAdmissionNotices(manifest).rows;
        expect(rows).toHaveLength(12);
        expect(rows.flatMap(r=>r.milestones)).toHaveLength(15);
        expect(new Set(rows.map(r=>r.sourceId)).size).toBe(12);
        expect(rows.every(r=>!('rankingSource' in r))).toBe(true);
        expect(rankNeutralAdmissionNotices.slice(0,12)).toEqual(rows);
    });
    it('pins the nine supplemental government identities and corrected schedules',()=>{
        const rows=validateRankNeutralAdmissionNotices(supplemental).rows;
        expect(rows).toHaveLength(9);
        expect(rows.flatMap(row=>row.milestones)).toHaveLength(15);
        expect(rankNeutralAdmissionNotices).toHaveLength(57);
        expect(new Set(rankNeutralAdmissionNotices.map(row=>row.sourceId)).size).toBe(57);
        expect(rows.find(row=>row.id==='goa-mba-round1-2027')?.milestones[0]?.timing).toEqual({precision:'day',date:'2027-03-05'});
        expect(rows.find(row=>row.id==='cuk-cuet-pg-2027')?.milestones.every(m=>m.certainty==='tentative')).toBe(true);
        expect(rows.find(row=>row.id==='cujammu-pg-2027')?.milestones).toEqual([]);
        const changed=structuredClone(supplemental);
        changed.rows[1]!.sourceUrl='https://unverified.cukashmir.in/notice.pdf';
        expect(()=>validateRankNeutralAdmissionNotices(changed)).toThrow();
    });
    it('never accepts changed identity, source, cycle or date',()=>{
        for(const field of ['sourceId','sourceUrl','city','cycle','governmentSource'] as const){
            const altered=structuredClone(manifest);
            altered.rows[0]![field]='https://evil.example/';
            expect(()=>validateRankNeutralAdmissionNotices(altered)).toThrow();
        }
        const changed=structuredClone(manifest);
        Object.assign(changed.rows[0]!.milestones[0]!.timing,{date:'2026-12-31'});
        expect(()=>validateRankNeutralAdmissionNotices(changed)).toThrow();
    });
    it('labels past dates without false live status and retains tentative month precision',()=>{
        const nit=rankNeutralAdmissionNotices.find(r=>r.id==='nitsikkim-phd-even-2026')!;
        const [deadline,admit]=nit.milestones;
        expect(rankNeutralTimingLabel(deadline!)).toContain('Historical');
        expect(formatRankNeutralAdmissionTiming(admit!.timing)).toBe('February 2027');
        expect(rankNeutralTimingLabel(admit!)).toContain('Tentative');
        const upcoming=rankNeutralAdmissionNotices.find(r=>r.id==='nitnagaland-visvesvaraya-phd')!.milestones[0]!;
        expect(rankNeutralTimingLabel(upcoming)).toContain('recheck issuer');
    });
    it('does not confuse internal administrative deadlines with applicant milestones',()=>{
        const rgu=rankNeutralAdmissionNotices.find(r=>r.id==='rgu-phd-jan-2027')!;
        expect(rgu.milestones).toEqual([]);
        expect(rgu.limitation).toContain('NOT a deadline for applicants');
        expect(rankNeutralAdmissionNotices.find(r=>r.id==='cuj-itep-2027')!.milestones).toEqual([]);
    });
    it('preserves corrected schedules and searchable region and degree scope',()=>{
        const tripura=filterRankNeutralAdmissionNotices(rankNeutralAdmissionNotices,'MCA','Tripura');
        expect(tripura).toHaveLength(1);
        expect(formatRankNeutralAdmissionTiming(tripura[0]!.milestones[0]!.timing)).toBe('27 Jun 2026');
        expect(filterRankNeutralAdmissionNotices(rankNeutralAdmissionNotices,'visvesvaraya','Nagaland')).toHaveLength(1);
    });
});
