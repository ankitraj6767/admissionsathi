import { describe, expect, it } from 'vitest';
import { createPlan, type PlanItem } from '@/lib/admission-planner';
import { buildPlannerChecklistSummary } from '@/lib/planner-checklist-summary';

const a: PlanItem = { ...createPlan({ college: 'College A', programme: 'B.Tech', targetDate: '2031-01-02', catalogueSlug: 'internal-slug' }, 'private-id-a'), status: 'offered', completed: ['documents'] };
const b = createPlan({ college: 'College B', programme: '', targetDate: '' }, 'private-id-b');
const none = { includeDates: false, includeStatus: false };

describe('printable planner text', () => {
    it('includes only explicit selected names and current checklist, not internal identifiers or optional details', () => {
        const summary = buildPlannerChecklistSummary([a, b], new Set([a.id]), none)!;
        expect(summary).toContain('College A');
        expect(summary).toContain('Programme: B.Tech');
        expect(summary).toContain('[x] Prepare required documents');
        expect(summary).toContain('[ ] Check official application dates');
        expect(summary).toContain('1/7 complete');
        expect(summary).toContain('not an official application status');
        for (const text of ['College B', 'private-id-a', 'private-id-b', 'internal-slug', '2031-01-02', 'Offer received']) expect(summary).not.toContain(text);
    });
    it('includes only explicitly enabled date or status fields, with explicit unknown', () => {
        const date = buildPlannerChecklistSummary([a, b], new Set([a.id,b.id]), { ...none, includeDates: true })!;
        expect(date).toContain('Personal target date: 2031-01-02');
        expect(date).toContain('Personal target date: Not set');
        expect(date).not.toContain('Offer received');
        const status = buildPlannerChecklistSummary([a], new Set([a.id]), { ...none, includeStatus: true })!;
        expect(status).toContain('Self-recorded status: Offer received');
        expect(status).not.toContain('2031-01-02');
    });
    it('fails closed on missing, duplicate and empty selections', () => {
        expect(buildPlannerChecklistSummary([a], new Set([a.id,b.id]), none)).toBeNull();
        expect(buildPlannerChecklistSummary([a,a], new Set([a.id]), none)).toBeNull();
        expect(buildPlannerChecklistSummary([a], new Set(), none)).toBeNull();
    });
    it('cannot insert fake checklist lines through user-entered control characters', () => {
        const text = buildPlannerChecklistSummary([{ ...a, college: 'Name\n[x] fake\u202E', programme: 'Programme\u2028line' }], new Set([a.id]), none)!;
        expect(text).toContain('Name [x] fake');
        expect(text).toContain('Programme: Programme line');
        expect(text).not.toContain('\n[x] fake');
        expect(text).not.toContain('\u202E');
    });
});
