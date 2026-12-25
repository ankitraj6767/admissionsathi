import { describe, expect, it } from 'vitest';
import { scholarshipWindowStatus } from '@/lib/scholarship-window';
describe('scholarship application windows',()=>{
    it('does not claim an open scholarship with unknown deadline',()=>{
        expect(scholarshipWindowStatus(null,null,new Date('2026-12-26'))).toBe('unknown');
    });
    it('does not infer an opening from a future deadline or accept an inconsistent range',()=>{
        expect(scholarshipWindowStatus(null,'2026-12-31',new Date('2026-12-26'))).toBe('unknown');
        expect(scholarshipWindowStatus('2027-01-05','2026-12-31',new Date('2026-12-26'))).toBe('unknown');
    });
    it('keeps date-only deadline inclusive through Dec 31 IST without implying a time',()=>{
        const deadline='2026-12-30T18:30:00Z';
        expect(scholarshipWindowStatus('2026-06-01',deadline,new Date('2026-12-31T18:29:59.999Z'))).toBe('within');
        expect(scholarshipWindowStatus('2026-06-01',deadline,new Date('2026-12-31T18:30:00Z'))).toBe('closed');
    });
    it('uses explicit non-midnight timestamps and respects future opening',()=>{
        expect(scholarshipWindowStatus('2026-12-29','2026-12-31',new Date('2026-12-26'))).toBe('upcoming');
        expect(scholarshipWindowStatus(null,'2026-12-31T12:00:00+05:30',new Date('2026-12-31T06:31:00Z'))).toBe('closed');
    });
});
