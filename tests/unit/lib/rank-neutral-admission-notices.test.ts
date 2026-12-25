import { describe,expect,it } from 'vitest';
import manifest from '../../../data/verified/rank-neutral-admission-notices-1.json';
import { validateRankNeutralAdmissionNotices,rankNeutralAdmissionNotices,filterRankNeutralAdmissionNotices,formatRankNeutralAdmissionTiming,rankNeutralTimingLabel } from '@/lib/rank-neutral-admission-notices';
describe('regional admission reference notices',()=>{
    it('validates 12 government identities and 15 issuer milestones',()=>{
        const rows=validateRankNeutralAdmissionNotices(manifest).rows;
        expect(rows).toHaveLength(12);
        expect(rows.flatMap(r=>r.milestones)).toHaveLength(15);
        expect(new Set(rows.map(r=>r.sourceId)).size).toBe(12);
        expect(rows.every(r=>!('rankingSource' in r))).toBe(true);
        expect(rankNeutralAdmissionNotices).toEqual(rows);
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
