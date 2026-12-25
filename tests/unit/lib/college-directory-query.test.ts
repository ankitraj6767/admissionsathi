import { describe, expect, it } from 'vitest';
import { normalizeCollegeSearchParams, invalidCollegeFilterKeys, collegeNumericFilter, COLLEGE_MAX_PAGE } from '@/lib/college-directory-query';

describe('college query normalization', () => {
    it('safely normalizes repeated inputs into one canonical set and bounds page/query', () => {
        expect(normalizeCollegeSearchParams({q:['  engineering  ','other'], ownership:['Government','Private,Government'], page:'99999999', sort:'fee-low', token:'private'})).toEqual({
            q:'engineering', ownership:'Government,Private', sort:'fee-low', page:String(COLLEGE_MAX_PAGE),
        });
        expect(normalizeCollegeSearchParams(new URLSearchParams('state=delhi&state=mumbai&hostel=1&ownership=Government&ownership=Private'))).toEqual({
            state:'delhi', ownership:'Government,Private', hostel:'true',
        });
        expect(normalizeCollegeSearchParams({hostel:'false',sort:'unknown'})).toEqual({});
    });
    it('keeps unsupported selections visible and does not conflate zero and absence', () => {
        const params = normalizeCollegeSearchParams({ feeMax:'0', placement:'101', ranking:'0', rating:'6', category:'bad/slug', ownership:'Government,Fake', mode:'Full Time,Online', hostel:'maybe' });
        expect(collegeNumericFilter(params.feeMax)).toBe(0);
        expect(invalidCollegeFilterKeys(params)).toEqual(expect.arrayContaining(['placement','ranking','rating','category','ownership','mode','hostel']));
        expect(invalidCollegeFilterKeys(params)).not.toContain('feeMax');
        expect(collegeNumericFilter('')).toBeUndefined();
        expect(collegeNumericFilter('NaN')).toBeUndefined();
    });
});
