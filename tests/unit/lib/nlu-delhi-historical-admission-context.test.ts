import {describe,it,expect} from 'vitest';
import {nluDelhiHistoricalContext} from '@/lib/nlu-delhi-historical-admission-context';
describe('NLU Delhi historical admission context',()=>{
    it('holds four distinct report cohorts and nine exact scoped rows',()=>{
        expect(nluDelhiHistoricalContext.map(r=>r.cohort)).toEqual(['Academic Year 2020–2021','Admissions (2023)','Admissions (2024)','Admissions (2025)']);
        const rows=nluDelhiHistoricalContext.flatMap(r=>r.records);
        expect(rows).toHaveLength(9);
        expect(rows.flatMap(r=>r.capacity)).toHaveLength(10);
        expect(rows.every(r=>r.applied>=r.appeared&&r.sourceHref.endsWith('#page='+r.page))).toBe(true);
    });
    it('preserves separate 2024 and combined 2025 postgraduate counts without inferred split',()=>{
        const historical=nluDelhiHistoricalContext[2].records;
        expect(historical.slice(1).map(r=>[r.applied,r.appeared,r.capacity[0].value])).toEqual([[1867,1457,81],[372,104,80]]);
        const grouped=nluDelhiHistoricalContext[3].records;
        expect(grouped).toHaveLength(2);
        expect(grouped[1]).toMatchObject({applied:2639,appeared:2437,capacity:[{value:81},{value:80}]});
        expect(grouped[0].capacity[0].value).toBe(120);
    });
});
