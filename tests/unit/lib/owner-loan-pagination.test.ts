import { describe, expect, it } from 'vitest';
import { isLoanHistoryPage, loanHistoryHref, loanHistoryPages } from '@/lib/owner-loan-pagination';
describe('independent bounded loan history pages', () => {
    it.each([null,undefined,0,'0','-1','1.5','3e2',['2'],'100000'])('normalizes malformed query %j', input => expect(loanHistoryPages({ scenarios:input, enquiries:input })).toEqual({ scenarios:1,enquiries:1 }));
    it('bounds query pages separately and retains only both safe page parameters', () => {
        expect(loanHistoryPages({ scenarios:'999',enquiries:'3' })).toEqual({ scenarios:200,enquiries:3 });
        expect(isLoanHistoryPage(201)).toBe(false);
        expect(isLoanHistoryPage('2')).toBe(false);
        expect(loanHistoryHref({ scenarios:3,enquiries:4 },'scenarios',2)).toBe('/dashboard/loans?scenarios=2&enquiries=4#loan-scenarios');
        expect(loanHistoryHref({ scenarios:3,enquiries:4 },'enquiries',1)).toBe('/dashboard/loans?scenarios=3#loan-enquiries');
    });
});
