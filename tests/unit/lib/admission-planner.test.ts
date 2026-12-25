import { describe, expect, it } from 'vitest';
import {
    createPlan, decodePlans, encodePlans, isDuplicatePlan, isPastTarget,
    isPlanDate, sortPlans, togglePlanStep, validatePlanInput,
} from '@/lib/admission-planner';

const sample = createPlan({ college: '  Example College  ', programme: ' B.Tech ', targetDate: '2028-02-29' }, 'plan-1');

describe('personal admission planner', () => {
    it('round trips browser state without inventing application status or completed steps', () => {
        expect(sample).toMatchObject({ college: 'Example College', programme: 'B.Tech', status: 'planning', completed: [] });
        expect(decodePlans(encodePlans([sample]))).toEqual([sample]);
        expect(decodePlans(null)).toEqual([]);
    });

    it('rejects corrupted, duplicate, future-version or malformed stored data', () => {
        expect(decodePlans('{bad JSON')).toBeNull();
        expect(decodePlans('{"version":2,"items":[]}')).toBeNull();
        expect(decodePlans(encodePlans([sample, sample]))).toBeNull();
        expect(decodePlans(encodePlans([{ ...sample, targetDate: '2027-02-29' }]))).toBeNull();
        expect(decodePlans(encodePlans([{ ...sample, college: '' }]))).toBeNull();
        expect(decodePlans('{"version":1,"items":[{"id":"x","college":"C"}]}')).toBeNull();
    });

    it('recognises valid calendar dates and ignores time zones', () => {
        expect(isPlanDate('2028-02-29')).toBe(true);
        expect(isPlanDate('2027-02-29')).toBe(false);
        expect(isPlanDate('2027-04-31')).toBe(false);
        expect(isPlanDate('2027-00-01')).toBe(false);
        expect(isPlanDate('2027-04-01T00:00:00')).toBe(false);
    });

    it('disallows a blank college name and duplicate college + programme', () => {
        expect(validatePlanInput({ college: ' ', programme: '', targetDate: '' })).not.toBeNull();
        expect(isDuplicatePlan([sample], { ...sample, college: ' example  college ', programme: 'b.tech' })).toBe(true);
        expect(isDuplicatePlan([sample], { ...sample, programme: 'MBA' })).toBe(false);
        expect(isDuplicatePlan([sample], sample, sample.id)).toBe(false);
    });

    it('toggles tasks without mutating earlier state and can undo checkmarks', () => {
        const checked = togglePlanStep(sample, 'documents');
        expect(sample.completed).toEqual([]);
        expect(checked.completed).toEqual(['documents']);
        expect(togglePlanStep(checked, 'documents')).toEqual(sample);
    });

    it('only flags passed targets on plans that have not been marked applied or closed', () => {
        expect(isPastTarget(sample, '2028-02-29')).toBe(false);
        expect(isPastTarget(sample, '2028-03-01')).toBe(true);
        expect(isPastTarget({ ...sample, status: 'applied' }, '2028-03-01')).toBe(false);
        expect(isPastTarget({ ...sample, status: 'closed' }, '2028-03-01')).toBe(false);
    });

    it('sorts active planning dates first, then undated active plans, then closed plans', () => {
        const soon = { ...sample, id: 'soon', targetDate: '2028-01-01' };
        const undated = { ...sample, id: 'undated', targetDate: '' };
        const closed = { ...sample, id: 'closed', status: 'closed' as const, targetDate: '2027-01-01' };
        expect(sortPlans([closed, undated, sample, soon]).map((item) => item.id)).toEqual(['soon', 'plan-1', 'undated', 'closed']);
    });

    it('keeps version-one manual plans compatible and preserves optional public catalogue identity', () => {
        const linked = createPlan({ ...sample, catalogueSlug: 'example-college' }, 'linked');
        expect(decodePlans(encodePlans([linked]))).toEqual([linked]);
        expect(decodePlans(encodePlans([{ ...linked, catalogueSlug: '../private' }]))).toBeNull();
        expect(isDuplicatePlan([linked], { ...linked, college: 'Updated display name' })).toBe(true);
        expect(isDuplicatePlan([linked], { ...linked, catalogueSlug: 'other-college' })).toBe(false);
        expect(isDuplicatePlan([sample], linked)).toBe(true);
    });
});
