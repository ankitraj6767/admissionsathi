'use server';

import { z } from 'zod';
import { calculateEmi, type EmiResult } from '@/lib/finance/emi';
import { saveLoanCalculation } from '@/services/finance.service';
import { createLeadFromForm } from '@/services/lead.service';
import { getCurrentActor } from '@/lib/auth/session';
import { fail, runAction, succeed } from '@/lib/action-helpers';
import { rateLimit } from '@/lib/rate-limit';
import { logger } from '@/lib/logger';
import { guardPublicIntake } from '@/lib/public-intake-guard';
import type { ActionResult } from '@/types/common';

const calculatorSchema = z.object({
    courseFee: z.coerce.number().min(0).max(100_000_000).optional(),
    loanAmount: z.coerce.number().min(10_000).max(50_000_000),
    interestRate: z.coerce.number().min(0).max(30),
    tenureMonths: z.coerce.number().int().min(6).max(360),
    moratoriumMonths: z.coerce.number().int().min(0).max(120).default(0),
    processingFeePercent: z.coerce.number().min(0).max(10).default(0),
});

/** Explicit preflight sends no financial inputs. Public calculator remains
 * entirely local for guests; a live owner is rechecked on the actual save. */
export async function canSaveLoanCalculationAction(): Promise<boolean> {
    try { return Boolean(await getCurrentActor()); } catch { return false; }
}

/** Recompute and persist only an explicitly signed-in owner's estimate. */
export async function calculateLoanAction(
    input: unknown,
): Promise<ActionResult<{ result: EmiResult; calculationId?: string }>> {
    return runAction({ action: 'loan.calculate' }, async () => {
        const actor = await getCurrentActor();
        if (!actor) return fail('Sign in to save a calculation to your account.', 'UNAUTHENTICATED');
        const data = calculatorSchema.parse(input);
        const limited = await rateLimit({ key: 'loan:calculation:save', identifier: actor.id, limit: 30, windowSeconds: 60 });
        if (!limited.success) return fail('Too many save requests. Try again shortly.', 'RATE_LIMITED');

        const result = calculateEmi({
            loanAmount: data.loanAmount,
            annualRatePercent: data.interestRate,
            tenureMonths: data.tenureMonths,
            moratoriumMonths: data.moratoriumMonths,
            processingFeePercent: data.processingFeePercent,
        });

        const calculationId = await saveLoanCalculation({
            userId: actor.id,
            courseFee: data.courseFee,
            loanAmount: data.loanAmount,
            interestRate: data.interestRate,
            tenureMonths: data.tenureMonths,
            moratoriumMonths: data.moratoriumMonths,
            processingFeePercent: data.processingFeePercent,
            result,
        }).catch(() => undefined);
        if (!calculationId) {
            logger.warn('loan.calculation_save_failed');
            return fail('Calculation could not be saved. Your local estimate is still available.', 'INTERNAL');
        }
        return succeed({ result, calculationId });
    });
}

const loanEnquirySchema = z.object({
    name: z.string().trim().min(2).max(120),
    phone: z
        .string()
        .trim()
        .regex(/^(\+?91[-\s]?)?[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number'),
    email: z.string().trim().toLowerCase().email().optional().or(z.literal('')),
    loanAmount: z.coerce.number().min(10_000).max(50_000_000).optional(),
    providerSlug: z.string().max(140).optional(),
    consent: z.boolean().refine((v) => v, 'Please accept the consent to continue'),
    idempotencyKey: z.string().min(8).max(64),
});

export async function submitLoanEnquiryAction(
    input: unknown,
): Promise<ActionResult<{ reference: string }>> {
    return runAction({ action: 'loan.enquiry' }, async () => {
        const data = loanEnquirySchema.parse(input);
        const actor = await getCurrentActor();
        const limited = await guardPublicIntake('loan', data.phone, actor?.id);
        if (!limited.success) return fail('Too many loan enquiries. Please try again later.', 'RATE_LIMITED');

        const { lead } = await createLeadFromForm({
            name: data.name,
            phone: data.phone,
            email: data.email || '',
            courseInterest: '',
            preferredTime: '',
            stateId: '',
            cityId: '',
            message: data.loanAmount
                ? `Loan enquiry for ₹${data.loanAmount.toLocaleString('en-IN')}${data.providerSlug ? ` • ${data.providerSlug}` : ''}`
                : 'Education loan enquiry',
            consent: data.consent,
            source: 'loan_enquiry',
            sourceDetail: data.providerSlug,
            idempotencyKey: data.idempotencyKey,
            userId: actor?.id,
        }, { scope: 'loan' });

        return succeed({ reference: lead.reference }, 'Enquiry received. Response timing is not guaranteed.');
    });
}
