'use server';

import { createContactSubmission } from '@/db/repositories/contact.repository';
import { contactFormSchema, contactSubjectLabel } from '@/schemas/contact.schema';
import { getCurrentActor } from '@/lib/auth/session';
import { clientFingerprint } from '@/lib/rate-limit';
import { guardPublicIntake } from '@/lib/public-intake-guard';
import { fail, runAction, succeed } from '@/lib/action-helpers';
import { logger } from '@/lib/logger';
import { recordAudit } from '@/services/audit.service';
import { queueNotification } from '@/services/notification.service';
import { getSettings, readString } from '@/services/settings.service';
import type { ActionResult } from '@/types/common';

/**
 * Public contact form submission.
 * Everything that protects the support inbox — Zod validation, honeypot,
 * time-trap and rate limiting — runs here; the client form is never trusted.
 */
export async function submitContactAction(input: unknown): Promise<ActionResult<{ id: string }>> {
    return runAction({ action: 'contact.submit' }, async () => {
        const data = contactFormSchema.parse(input);

        // Honeypot: silent success so bots do not learn the rule.
        if (data.website) {
            logger.warn('contact.honeypot_triggered', { subject: data.subject });
            return succeed({ id: 'ignored' }, 'Thanks! Our team will reply shortly.');
        }
        if (data.elapsedMs !== undefined && data.elapsedMs < 1200) {
            return fail('Please take a moment to review the form and submit again.', 'VALIDATION');
        }

        const actor = await getCurrentActor();
        const limited = await guardPublicIntake('contact', data.email, actor?.id);
        if (!limited.success) {
            return fail(
                `Too many contact messages. Please try again in ${Math.ceil(limited.retryAfterSeconds / 60)} minute(s).`,
                'RATE_LIMITED',
            );
        }

        const [settings, fingerprint] = await Promise.all([getSettings(), clientFingerprint()]);

        const subjectLabel = contactSubjectLabel(data.subject);

        const id = await createContactSubmission({
            name: data.name,
            email: data.email,
            phone: data.phone || undefined,
            subject: subjectLabel,
            message: data.message,
            handled: false,
        }).catch(() => { throw new Error('Contact receipt could not be confirmed. Retry the same details.'); });

        const supportPhone = readString(settings, 'contact.phone', '');

        // Acknowledgement to the submitter — queued, never blocking the response.
        await queueNotification({
            event: 'contact.acknowledgement',
            channel: 'email',
            to: data.email,
            title: 'We received your message',
            body: `Hi ${data.name}, thanks for writing to Admission Sathi about "${subjectLabel}". Your message was recorded; response timing may vary.${supportPhone ? ` Need help sooner? Call ${supportPhone}.` : ''}`,
            actionUrl: '/contact',
            dedupeKey: `contact-ack-${id}`,
        });

        await queueNotification({
            event: 'contact.new_internal',
            channel: 'in_app',
            audience: 'staff',
            title: `New contact message: ${subjectLabel}`,
            body: `${data.name} • ${data.email}${data.phone ? ` • ${data.phone}` : ''}`,
            actionUrl: `/admin/contact-submissions/${id}`,
            dedupeKey: `contact-internal-${id}`,
        });

        await recordAudit({
            actor,
            action: 'contact.create',
            entity: 'ContactSubmission',
            entityId: id,
            entityLabel: subjectLabel,
            newValues: { subject: subjectLabel, hasPhone: Boolean(data.phone), ipHash: fingerprint.ipHash },
        });

        return succeed({ id }, 'Message received. Response timing is not guaranteed.');
    });
}
