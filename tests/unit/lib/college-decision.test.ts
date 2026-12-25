import { describe, expect, it } from 'vitest';
import { assessDecisionCandidate, createDecisionCandidate, emptyDecisionWorksheet, encodeDecisionWorksheet, decodeDecisionWorksheet, validateDecisionCandidate } from '@/lib/college-decision';
describe('private college choice worksheet', () => {
    it('starts with unknown scores and no presumed priorities', () => {
        const state = emptyDecisionWorksheet();
        const candidate = createDecisionCandidate('A College', 'one');
        expect(assessDecisionCandidate(candidate, state.weights).score).toBeNull();
        expect(Object.values(state.weights)).toEqual([0, 0, 0, 0, 0, 0]);
        expect(Object.values(candidate.ratings)).toEqual([null, null, null, null, null, null]);
    });
    it('does not renormalise incomplete scores and sorts outstanding priorities', () => {
        const state = emptyDecisionWorksheet();
        state.weights.programme = 3;
        state.weights.affordability = 2;
        state.weights.location = 1;
        const candidate = createDecisionCandidate('A', 'one');
        candidate.ratings.location = 5;
        expect(assessDecisionCandidate(candidate, state.weights)).toMatchObject({ score: null, ratedCount: 1, missing: ['programme', 'affordability'] });
        candidate.ratings.programme = 4;
        candidate.ratings.affordability = 2;
        expect(assessDecisionCandidate(candidate, state.weights)).toMatchObject({ score: 3.5, tradeOffs: ['affordability'] });
    });
    it('rejects duplicate public identity and manual names', () => {
        const candidates = [createDecisionCandidate('A College', 'one', 'a-college')];
        expect(validateDecisionCandidate(candidates, ' a college ')).toMatch(/already/);
        expect(validateDecisionCandidate(candidates, 'Different name', 'a-college')).toMatch(/already/);
    });
    it('round-trips notes and strictly rejects corrupt or unsupported versions', () => {
        const state = emptyDecisionWorksheet();
        state.candidates.push(createDecisionCandidate('B', 'b', 'b-college'));
        state.candidates[0].notes.programme = 'Verify curriculum';
        expect(decodeDecisionWorksheet(encodeDecisionWorksheet(state))).toEqual(state);
        expect(decodeDecisionWorksheet('{"version":2}')).toBeNull();
        expect(decodeDecisionWorksheet(encodeDecisionWorksheet(state).replace('"programme":0', '"programme":9'))).toBeNull();
    });
});
