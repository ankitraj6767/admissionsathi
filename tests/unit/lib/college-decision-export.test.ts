import { describe, expect, it } from 'vitest';
import { buildDecisionCsv, decisionCsvCell } from '@/lib/college-decision-export';
import { createDecisionCandidate, emptyDecisionWorksheet } from '@/lib/college-decision';
describe('private decision CSV', () => {
    it('neutralises formula prefixes and escapes quotes', () => {
        for (const value of ['=1+1', ' @SUM(A1)', '\t+123', '-1']) expect(decisionCsvCell(value)).toContain("'");
        expect(decisionCsvCell('A "quoted" name')).toBe('"A ""quoted"" name"');
    });
    it('keeps notes for inactive criteria and does not invent a score', () => {
        const state = emptyDecisionWorksheet();
        const candidate = createDecisionCandidate('A College', 'a');
        candidate.notes.career = 'Research later';
        state.weights.programme = 3;
        state.candidates.push(candidate);
        const output = buildDecisionCsv(state,{includeNotes:true});
        expect(output).toContain('Research later');
        expect(output).toContain('A College');
        expect(output.trim().split(/\r?\n/)).toHaveLength(7);
    });
    it('omits the evidence column and every note by default without pretending subjective ratings or names are public',()=>{
        const state=emptyDecisionWorksheet();
        const candidate=createDecisionCandidate('Private manual name','x');
        candidate.notes.programme='Private note one';
        candidate.notes.career='Private zero-weight note';
        candidate.ratings.programme=3;
        state.weights.programme=2;
        state.candidates.push(candidate);
        const output=buildDecisionCsv(state);
        expect(output).not.toContain('My evidence or question');
        expect(output).not.toContain('Private note one');
        expect(output).not.toContain('Private zero-weight note');
        expect(output).toContain('Private manual name');
        expect(output).toContain('"3.0"');
        expect(buildDecisionCsv(state,{includeNotes:false})).toBe(output);
        expect(buildDecisionCsv(state,{includeNotes:true})).toContain('Private zero-weight note');
    });

});
