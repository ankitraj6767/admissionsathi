'use server';

import { requestNewsletterOptInAction } from '@/actions/newsletter.actions';
import { leadFormSchema } from '@/schemas/lead.schema';
import { createLeadFromForm } from '@/services/lead.service';
import { getCurrentActor } from '@/lib/auth/session';
import { guardPublicIntake } from '@/lib/public-intake-guard';
import { safeLeadAttribution } from '@/lib/intake-attribution';
import { fail, runAction, succeed } from '@/lib/action-helpers';
import { logger } from '@/lib/logger';
import type { ActionResult } from '@/types/common';

export interface LeadSubmitData {
    reference: string;
    counsellorName?: string;
    message: string;
}

/**
 * Public counselling / enquiry form submission.
 * Validation, spam checks, rate limiting and duplicate protection all run here —
 * the client form is never trusted.
 */
export async function submitLeadAction(input: unknown): Promise<ActionResult<LeadSubmitData>> {
    return runAction({ action: 'lead.submit' }, async () => {
        const data = leadFormSchema.parse(input);

        // Honeypot + time-trap: silent success so bots do not learn the rule.
        if (data.website) {
            logger.warn('lead.honeypot_triggered', { source: data.source });
            return succeed({
                reference: 'AS000000',
                message: 'Thanks! Our team will contact you shortly.',
            });
        }
        if (data.elapsedMs !== undefined && data.elapsedMs < 1200) {
            return fail('Please take a moment to review the form and submit again.', 'VALIDATION');
        }

        if (['admin_manual', 'newsletter', 'predictor_submission'].includes(data.source)) {
            return fail('This enquiry source is not available through the public form.', 'VALIDATION');
        }
        const actor = await getCurrentActor();
        const limited = await guardPublicIntake('lead', data.phone, actor?.id);
        if (!limited.success) {
            return fail(
                `Too many enquiry requests. Please try again in ${Math.ceil(limited.retryAfterSeconds / 60)} minute(s).`,
                'RATE_LIMITED',
            );
        }

        const result = await createLeadFromForm({ ...data, utm: safeLeadAttribution(data.utm), userId: actor?.id });

        return succeed(
            {
                reference: result.lead.reference,
                counsellorName: result.assignedCounsellorName,
                message: result.assignedCounsellorName
                    ? `Request received. Assigned counsellor: ${result.assignedCounsellorName}. A response time is not guaranteed.`
                    : 'Request received. A response or appointment is not guaranteed.',
            },
            'Counselling request submitted',
        );
    });
}

export async function subscribeNewsletterAction(input: unknown): Promise<ActionResult<null>> {
    return requestNewsletterOptInAction(input);
}
