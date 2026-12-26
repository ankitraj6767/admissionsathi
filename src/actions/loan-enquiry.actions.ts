'use server';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { getCurrentActor } from '@/lib/auth/session';
import { rateLimit } from '@/lib/rate-limit';
import { fail, runAction, succeed } from '@/lib/action-helpers';
import { withdrawOwnerLoanEnquiry } from '@/services/loan-enquiry-history.service';
import type { ActionResult } from '@/types/common';

const withdrawalInput = z.object({
    enquiryId: z.string().regex(/^[a-f0-9]{24}$/i),
    expectedRevision: z.string().regex(/^[a-f0-9]{64}$/),
}).strict();

export async function withdrawLoanEnquiryAction(input: unknown): Promise<ActionResult<{ withdrawnAt: string }>> {
    return runAction({ action: 'loan.withdraw' }, async () => {
        const actor = await getCurrentActor();
        if (!actor) return fail('Sign in to manage your loan guidance enquiries.', 'UNAUTHENTICATED');
        const data = withdrawalInput.parse(input);
        const limited = await rateLimit({ key: 'loan:enquiry:withdraw', identifier: actor.id, limit: 20, windowSeconds: 60 });
        if (!limited.success) return fail('Too many requests. Refresh your enquiries before retrying.', 'RATE_LIMITED');
        const result = await withdrawOwnerLoanEnquiry(actor.id, data.enquiryId, data.expectedRevision);
        if (!result) return fail('This enquiry is unavailable or has changed. Refresh your enquiry status.', 'CONFLICT');
        revalidatePath('/dashboard/loans');
        revalidatePath('/admin/leads');
        revalidatePath('/admin/leads/' + data.enquiryId);
        return succeed(result, 'Internal loan guidance enquiry withdrawn.');
    });
}
