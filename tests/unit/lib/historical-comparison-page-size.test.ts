import {describe,expect,it} from 'vitest';
import {historicalComparisonPageSize,MAX_EXACT_COMPARISON_ROWS} from '@/lib/historical-comparison-page-size';
describe('Bounded source comparison page size',()=>{
    it('preserves 24-row browsing and falls back above the exact pool cap',()=>{
        expect(MAX_EXACT_COMPARISON_ROWS).toBe(64);
        expect(historicalComparisonPageSize(false,55,24)).toBe(24);
        expect(historicalComparisonPageSize(true,64,24)).toBe(64);
        expect(historicalComparisonPageSize(true,65,24)).toBe(24);
        expect(historicalComparisonPageSize(true,19,24)).toBe(24);
    });
});
