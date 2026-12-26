import 'server-only';
import { connectToDatabase } from '@/db/connect';
import { LoanCalculation } from '@/db/models/system.model';
import type { OwnerLoanCalculation } from '@/db/repositories/finance.repository';
import { isLoanHistoryPage, LOAN_SCENARIO_PAGE_SIZE } from '@/lib/owner-loan-pagination';

/** Only exact signed-in owner saved estimates, no guest claims or private
 * account identifiers. A strict read failure is not a healthy empty list. */
export async function readOwnerLoanCalculationPage(ownerId: string, page: number): Promise<{ items: OwnerLoanCalculation[]; hasNext: boolean }> {
    if (typeof ownerId !== 'string' || !/^[a-f0-9]{24}$/i.test(ownerId) || !isLoanHistoryPage(page)) throw new Error('Invalid loan history scope');
    await connectToDatabase();
    const rows = await LoanCalculation.find({ user: ownerId })
        .select('_id courseFee loanAmount interestRate tenureMonths moratoriumMonths processingFeePercent emi totalInterest totalRepayment createdAt')
        .sort({ createdAt: -1, _id: -1 }).skip((page - 1) * LOAN_SCENARIO_PAGE_SIZE).limit(LOAN_SCENARIO_PAGE_SIZE + 1)
        .maxTimeMS(8_000).lean<OwnerLoanCalculation[]>().exec();
    return { items: rows.slice(0, LOAN_SCENARIO_PAGE_SIZE), hasNext: rows.length > LOAN_SCENARIO_PAGE_SIZE };
}
