import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ list: vi.fn(), find: vi.fn(), select: vi.fn(), slice: vi.fn(), exec: vi.fn(), sort: vi.fn(), limit: vi.fn(), maxTime: vi.fn(), lean: vi.fn() }));
vi.mock('@/db/repositories/base.repository', () => ({ findLean: mock.list }));
vi.mock('@/db/models/counselling.model', () => ({ CounsellingBooking: {} }));
vi.mock('@/db/models/lead.model', () => ({ Lead: { modelName: 'Lead', find: mock.find } }));
vi.mock('@/db/models/system.model', () => ({ LoanCalculation: { modelName: 'LoanCalculation' } }));
vi.mock('@/db/models/finance.model', () => ({ LoanProvider: {}, LoanProduct: {}, Scholarship: {} }));
vi.mock('@/db/models/course.model', () => ({ Course: {} }));
vi.mock('@/db/connect', () => ({ connectToDatabase: vi.fn() }));
import { LoanCalculation } from '@/db/models/system.model';
import { listOwnerLoanEnquiries } from '@/db/repositories/loan-enquiry.repository';
import { listLoanCalculationsForUser } from '@/db/repositories/finance.repository';
import { getOwnerLoanEnquiryHistory } from '@/services/loan-enquiry-history.service';

const owner = '507f1f77bcf86cd799439011';

beforeEach(() => {
    vi.resetAllMocks();
    mock.list.mockResolvedValue([]);
    mock.find.mockReturnValue({ select: mock.select });
    mock.select.mockReturnValue({ slice: mock.slice });
    mock.slice.mockReturnValue({ sort: mock.sort });
    mock.sort.mockReturnValue({ limit: mock.limit });
    mock.limit.mockReturnValue({ maxTimeMS: mock.maxTime });
    mock.maxTime.mockReturnValue({ lean: mock.lean });
    mock.lean.mockReturnValue({ exec: mock.exec });
    mock.exec.mockResolvedValue([]);
});

describe('owner education finance history', () => {
    it('enquiries are exact owner/source, bounded, and never project raw PII or CRM details', async () => {
        await listOwnerLoanEnquiries(owner, 999);
        expect(mock.find).toHaveBeenCalledExactlyOnceWith({ user: owner, source: 'loan_enquiry', isDeleted: { $ne: true } });
        expect(mock.select).toHaveBeenCalledExactlyOnceWith('_id reference status createdAt updatedAt ownerWithdrawnAt followUpAt bookings convertedAt predictionSession');
        expect(mock.slice).toHaveBeenCalledExactlyOnceWith('bookings', 1);
        expect(mock.limit).toHaveBeenCalledWith(50);
    });

    it('calculation history projects only recorded estimate data, no guest or owner identifiers', async () => {
        await listLoanCalculationsForUser(owner, 999);
        expect(mock.list).toHaveBeenCalledExactlyOnceWith(LoanCalculation, { user: owner }, {
            sort: { createdAt: -1, _id: -1 }, limit: 100,
            projection: { _id: 1, courseFee: 1, loanAmount: 1, interestRate: 1, tenureMonths: 1, moratoriumMonths: 1,
                processingFeePercent: 1, emi: 1, totalInterest: 1, totalRepayment: 1, createdAt: 1 },
        });
        await expect(listLoanCalculationsForUser('not-owner')).rejects.toThrow(/unavailable/);
        await expect(listOwnerLoanEnquiries('not-owner')).rejects.toThrow(/unavailable/);
        expect(mock.list).toHaveBeenCalledTimes(1);
    });

    it('maps only recorded enquiry workflow stages and excludes malformed references or private fields', async () => {
        mock.exec.mockResolvedValue([{ _id: 'id', reference: 'AS261234567', status: 'converted', createdAt: new Date('2030-01-01T00:00:00Z'),
            message: 'Private message', email: 'private@example.test', score: 100, assignedTo: 'staff' },
            { _id: 'legacy', reference: 'private@example.test', status: 'fake-approved', createdAt: null }]);
        const rows = await getOwnerLoanEnquiryHistory(owner);
        expect(rows).toEqual([
            { id: 'id', reference: 'AS261234567', stage: { label: 'Team outcome recorded', detail: expect.stringContaining('No lender approval') }, createdAt: '2030-01-01T00:00:00.000Z', updatedAt: null },
            { id: 'legacy', reference: null, stage: { label: 'Status not recorded', detail: expect.any(String) }, createdAt: null, updatedAt: null },
        ]);
        expect(JSON.stringify(rows)).not.toContain('private@example.test');
        expect(JSON.stringify(rows)).not.toContain('Private message');
    });
});
