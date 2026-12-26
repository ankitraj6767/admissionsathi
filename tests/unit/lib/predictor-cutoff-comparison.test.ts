import { describe, expect, it } from 'vitest';
import { compareRecordedClosing } from '@/lib/predictor-cutoff-comparison';

describe('comparison to an exact historic cutoff, not an admission probability', () => {
    it('uses the correct direction for ranks and scores/percentiles', () => {
        expect(compareRecordedClosing('rank', 500, 1000)).toBe('Within recorded closing threshold');
        expect(compareRecordedClosing('rank', 1500, 1000)).toBe('Outside recorded closing threshold');
        expect(compareRecordedClosing('score', 180, 160)).toBe('Within recorded closing threshold');
        expect(compareRecordedClosing('percentile', 89, 90)).toBe('Outside recorded closing threshold');
        expect(compareRecordedClosing('rank', 1000, 1000)).toBe('Equal to recorded closing');
    });
    it('never treats missing, invalid or impossible metrics as a match', () => {
        for (const [input, closing] of [[undefined, 1000], [1000, undefined], [0, 1000], [500.5, 1000], [NaN, 1000], [100, 0]]) {
            expect(compareRecordedClosing('rank', input, closing)).toBe('Not comparable');
        }
        expect(compareRecordedClosing('percentile', 101, 90)).toBe('Not comparable');
    });
});
