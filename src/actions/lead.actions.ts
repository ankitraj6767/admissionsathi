'use server';

import { leadFormSchema } from '@/schemas/lead.schema';
import { createLeadFromForm } from '@/services/lead.service';
import { getCurrentActor } from '@/lib/auth/session';
import { RATE_LIMITS, rateLimit } from '@/lib/rate-limit';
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

        const limited = await rateLimit({ ...RATE_LIMITS.leadCreate, identifier: data.phone });
        if (!limited.success) {
            return fail(
                `Too many requests from this number. Please try again in ${Math.ceil(limited.retryAfterSeconds / 60)} minute(s).`,
                'RATE_LIMITED',
            );
        }

        const actor = await getCurrentActor();
        const result = await createLeadFromForm({ ...data, userId: actor?.id });

        return succeed(
            {
                reference: result.lead.reference,
                counsellorName: result.assignedCounsellorName,
                message: result.assignedCounsellorName
                    ? `Request confirmed. ${result.assignedCounsellorName} will call you shortly.`
                    : 'Request confirmed. A counsellor will call you shortly.',
            },
            'Counselling request submitted',
        );
    });
}

export async function subscribeNewsletterAction(
    input: unknown,
): Promise<ActionResult<{ email: string }>> {
    // Legacy guest signups were only CRM records. Pause collection until a
    // verified subscription, delivery and unsubscribe workflow is implemented.
    // Old cached forms or direct calls cannot bypass the pause.
    void input;
    return fail('Guest email subscriptions are paused. Manage account alerts in your profile, or contact support about previous email signups.', 'VALIDATION');
}
