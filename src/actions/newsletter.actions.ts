'use server';

import { createHmac } from 'node:crypto';
import { after } from 'next/server';
import { fail, succeed } from '@/lib/action-helpers';
import { env } from '@/lib/env';
import { rateLimit } from '@/lib/rate-limit';
import { newsletterCapabilitySchema, newsletterOptInSchema } from '@/schemas/newsletter.schema';
import { hashNewsletterCapability } from '@/lib/newsletter-capabilities';
import { confirmNewsletterHash, reserveNewsletterOptIn, unsubscribeNewsletterHash } from '@/db/repositories/newsletter.repository';
import { newsletterCollectionAvailable } from '@/services/newsletter.service';
import type { ActionResult } from '@/types/common';

const REQUEST_MESSAGE = 'If a new confirmation is needed and can be sent, check your inbox. Delivery may be delayed. A subscription is not active until you explicitly confirm.';
const LINK_MESSAGE = 'If your link was valid and still active, your email subscription preference has been updated.';

export async function requestNewsletterOptInAction(input: unknown): Promise<ActionResult<null>> {
    const parsed = newsletterOptInSchema.safeParse(input);
    if (!parsed.success) return fail('Enter a valid email and explicitly choose to request updates.', 'VALIDATION');
    try {
        if (!(await newsletterCollectionAvailable())) return fail('Guest email subscriptions are currently paused. No subscription request was saved.', 'VALIDATION');
        const identifier = createHmac('sha256', env.AUTH_SECRET).update('newsletter-rate:' + parsed.data.email).digest('hex');
        const [address, client] = await Promise.all([
            rateLimit({ key: 'newsletter:address', limit: 3, windowSeconds: 86_400, identifier }),
            rateLimit({ key: 'newsletter:client', limit: 10, windowSeconds: 3_600 }),
        ]);
        if (!address.success || !client.success) return succeed(null, REQUEST_MESSAGE);
        const id = await reserveNewsletterOptIn(parsed.data.email, env.AUTH_SECRET);
        if (id) {
            try {
                // Safe best-effort post-response send through the same atomic
                // outbox worker as daily cron. Failure leaves queued work for cron.
                after(async () => {
                    try {
                        const { dispatchNewsletterConfirmations } = await import('@/services/notification.service');
                        await dispatchNewsletterConfirmations({ id });
                    } catch { /* Cron fallback for unclaimed rows; never send again after ambiguous acceptance. */ }
                });
            } catch { /* No request after-context, e.g. tests; daily cron handles queued row. */ }
        }
        return succeed(null, REQUEST_MESSAGE);
    } catch {
        // A generic response avoids distinguishing existing addresses from new
        // ones. Do not disclose or log contact or database exception contents.
        return succeed(null, REQUEST_MESSAGE);
    }
}

export async function updateNewsletterPreferenceAction(input: unknown): Promise<ActionResult<null>> {
    const data = input as { purpose?: unknown; token?: unknown } | null | undefined;
    const parsed = newsletterCapabilitySchema.safeParse(data?.token);
    if (!parsed.success || (data?.purpose !== 'confirm' && data?.purpose !== 'unsubscribe')) return succeed(null, LINK_MESSAGE);
    try {
        const limited = await rateLimit({ key: 'newsletter:token', limit: 20, windowSeconds: 600 });
        if (!limited.success) return fail('Please wait and reopen your email link before trying again.', 'RATE_LIMITED');
        const hash = hashNewsletterCapability(parsed.data);
        if (data.purpose === 'confirm') await confirmNewsletterHash(hash);
        else await unsubscribeNewsletterHash(hash);
        return succeed(null, LINK_MESSAGE);
    } catch {
        return fail('The preference could not be saved right now. Reopen your link and try again.', 'INTERNAL');
    }
}
