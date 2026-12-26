import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Types } from 'mongoose';
const m = vi.hoisted(() => ({
    connect:vi.fn(), calcFind:vi.fn(), leadFind:vi.fn(), leadSelect:vi.fn(), calcSelect:vi.fn(), slice:vi.fn(), leadSort:vi.fn(), calcSort:vi.fn(),
    leadSkip:vi.fn(), calcSkip:vi.fn(), leadLimit:vi.fn(), calcLimit:vi.fn(), leadTime:vi.fn(), calcTime:vi.fn(), leadLean:vi.fn(), calcLean:vi.fn(),
    leadExec:vi.fn(), calcExec:vi.fn(), distinct:vi.fn(), distinctTime:vi.fn(), distinctExec:vi.fn(),
}));
vi.mock('@/db/connect', () => ({ connectToDatabase: m.connect }));
vi.mock('@/db/models/lead.model', () => ({ Lead: { find: m.leadFind } }));
vi.mock('@/db/models/system.model', () => ({ LoanCalculation: { find: m.calcFind } }));
vi.mock('@/db/models/counselling.model', () => ({ CounsellingBooking: { distinct: m.distinct } }));
import { readOwnerLoanCalculationPage } from '@/db/repositories/owner-loan-calculation-page.repository';
import { readOwnerLoanEnquiryPage } from '@/db/repositories/loan-enquiry.repository';
import { loanWithdrawalRevision } from '@/lib/finance/loan-withdrawal-revision';
const owner = '507f1f77bcf86cd799439011';

beforeEach(() => {
    vi.resetAllMocks();
    const lead = {select:m.leadSelect,slice:m.slice,sort:m.leadSort,skip:m.leadSkip,limit:m.leadLimit,maxTimeMS:m.leadTime,lean:m.leadLean,exec:m.leadExec};
    for(const fn of [m.leadFind,m.leadSelect,m.slice,m.leadSort,m.leadSkip,m.leadLimit,m.leadTime,m.leadLean])fn.mockReturnValue(lead);
    const calc = {select:m.calcSelect,sort:m.calcSort,skip:m.calcSkip,limit:m.calcLimit,maxTimeMS:m.calcTime,lean:m.calcLean,exec:m.calcExec};
    for(const fn of [m.calcFind,m.calcSelect,m.calcSort,m.calcSkip,m.calcLimit,m.calcTime,m.calcLean])fn.mockReturnValue(calc);
    m.distinct.mockReturnValue({maxTimeMS:m.distinctTime});m.distinctTime.mockReturnValue({exec:m.distinctExec});
    m.leadExec.mockResolvedValue([]);m.calcExec.mockResolvedValue([]);m.distinctExec.mockResolvedValue([]);
});

describe('exact positive private loan page reads', () => {
    it('scenarios are exact owner positive projection with stable strict bounded lookahead', async () => {
        const rows = Array.from({ length:41 }, (_,i)=>({ _id:String(i),loanAmount:10000+i }));
        m.calcExec.mockResolvedValue(rows);
        expect(await readOwnerLoanCalculationPage(owner,2)).toEqual({ items:rows.slice(0,40),hasNext:true });
        expect(m.calcFind).toHaveBeenCalledExactlyOnceWith({ user:owner });
        expect(m.calcSelect).toHaveBeenCalledExactlyOnceWith('_id courseFee loanAmount interestRate tenureMonths moratoriumMonths processingFeePercent emi totalInterest totalRepayment createdAt');
        expect(m.calcSort).toHaveBeenCalledExactlyOnceWith({ createdAt:-1,_id:-1 });
        expect(m.calcSkip).toHaveBeenCalledExactlyOnceWith(40);
        expect(m.calcLimit).toHaveBeenCalledExactlyOnceWith(41);
        expect(m.calcTime).toHaveBeenCalledExactlyOnceWith(8000);
    });
    it('enquiry page is exact owner/source and only displayed candidates get booking guard evidence', async () => {
        const rows = Array.from({ length:31 },()=>({ _id:new Types.ObjectId(),status:'new',updatedAt:new Date('2026-12-26'),bookings:[] }));
        m.leadExec.mockResolvedValue(rows);
        m.distinctExec.mockResolvedValue([rows[0]._id]);
        const result = await readOwnerLoanEnquiryPage(owner,3);
        expect(result.items).toHaveLength(30);
        expect(result.hasNext).toBe(true);
        expect(m.leadFind).toHaveBeenCalledExactlyOnceWith({ user:owner,source:'loan_enquiry',isDeleted:{$ne:true} });
        expect(m.leadSelect).toHaveBeenCalledExactlyOnceWith('_id reference status createdAt updatedAt ownerWithdrawnAt followUpAt bookings convertedAt predictionSession');
        expect(m.slice).toHaveBeenCalledExactlyOnceWith('bookings',1);
        expect(m.leadSort).toHaveBeenCalledExactlyOnceWith({ createdAt:-1,_id:-1 });
        expect(m.leadSkip).toHaveBeenCalledExactlyOnceWith(60);
        expect(m.leadLimit).toHaveBeenCalledExactlyOnceWith(31);
        expect(m.distinct).toHaveBeenCalledExactlyOnceWith('lead',{lead:{$in:rows.slice(0,30).map(row=>row._id)}});
        expect(loanWithdrawalRevision(result.items[0])).toBeUndefined();
        expect(loanWithdrawalRevision(result.items[1])).toMatch(/^[a-f0-9]{64}$/);
    });
    it('rejects malformed account/page before database and propagates read/reverse-link failures', async () => {
        await expect(readOwnerLoanCalculationPage('bad',1)).rejects.toThrow();
        await expect(readOwnerLoanCalculationPage(owner,201)).rejects.toThrow();
        await expect(readOwnerLoanEnquiryPage('bad',1)).rejects.toThrow();
        await expect(readOwnerLoanEnquiryPage(owner,0)).rejects.toThrow();
        expect(m.connect).not.toHaveBeenCalled();
        m.calcExec.mockRejectedValueOnce(new Error('unavailable'));
        await expect(readOwnerLoanCalculationPage(owner,1)).rejects.toThrow('unavailable');
        m.leadExec.mockResolvedValueOnce([{_id:new Types.ObjectId(),status:'new',updatedAt:new Date()}]);
        m.distinctExec.mockRejectedValueOnce(new Error('unavailable'));
        await expect(readOwnerLoanEnquiryPage(owner,1)).rejects.toThrow('unavailable');
    });
});
