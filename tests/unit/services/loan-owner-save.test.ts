import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ actor: vi.fn(), save: vi.fn(), limit: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ getCurrentActor: mock.actor }));
vi.mock('@/services/finance.service', () => ({ saveLoanCalculation: mock.save }));
vi.mock('@/services/lead.service', () => ({ createLeadFromForm: vi.fn() }));
vi.mock('@/lib/public-intake-guard', () => ({ guardPublicIntake: vi.fn() }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: mock.limit }));
import { canSaveLoanCalculationAction, calculateLoanAction } from '@/actions/finance.actions';

const owner = '507f1f77bcf86cd799439011';
const scenario = { courseFee: 12000, loanAmount: 12000, interestRate: 0, tenureMonths: 12, moratoriumMonths: 0, processingFeePercent: 0 };

beforeEach(() => {
    vi.resetAllMocks();
    mock.actor.mockResolvedValue(null);
    mock.save.mockResolvedValue('actual-saved-id');
    mock.limit.mockResolvedValue({ success: true });
});

describe('private owner loan calculation save', () => {
    it('guest preflight and direct save never write or store finance inputs, owner or tracking IDs', async () => {
        expect(await canSaveLoanCalculationAction()).toBe(false);
        expect(await calculateLoanAction({ ...scenario, userId: owner, anonymousId: 'private-tracker', providerId: 'arbitrary-id' })).toMatchObject({ ok: false, code: 'UNAUTHENTICATED' });
        expect(mock.save).not.toHaveBeenCalled();
        expect(mock.limit).not.toHaveBeenCalled();
    });

    it('recomputes on server, uses only current live actor and no visitor/provider identity', async () => {
        mock.actor.mockResolvedValue({ id: owner });
        expect(await canSaveLoanCalculationAction()).toBe(true);
        expect(await calculateLoanAction({ ...scenario, userId: 'foreign', anonymousId: 'private-tracker', providerId: 'arbitrary-id' })).toMatchObject({
            ok: true, data: { calculationId: 'actual-saved-id', result: { emi: 1000, totalRepayment: 12000 } },
        });
        expect(mock.limit).toHaveBeenCalledWith({ key: 'loan:calculation:save', identifier: owner, limit: 30, windowSeconds: 60 });
        expect(mock.save).toHaveBeenCalledExactlyOnceWith({ ...scenario, userId: owner, result: expect.objectContaining({ emi: 1000, totalRepayment: 12000 }) });
    });

    it('rechecks actor on actual save, rejects rate limit and failed persistence without claiming saved', async () => {
        mock.actor.mockResolvedValueOnce({ id: owner }).mockResolvedValueOnce(null);
        expect(await canSaveLoanCalculationAction()).toBe(true);
        expect(await calculateLoanAction(scenario)).toMatchObject({ ok: false, code: 'UNAUTHENTICATED' });
        mock.actor.mockResolvedValue({ id: owner });
        mock.limit.mockResolvedValueOnce({ success: false });
        expect(await calculateLoanAction(scenario)).toMatchObject({ ok: false, code: 'RATE_LIMITED' });
        expect(mock.save).not.toHaveBeenCalled();
        mock.save.mockRejectedValueOnce(new Error('private finance data'));
        expect(await calculateLoanAction(scenario)).toMatchObject({ ok: false, error: expect.stringContaining('Calculation could not be saved') });
    });
});
