import 'server-only';
import { createHmac } from 'node:crypto';
import { env } from '@/lib/env';
import { rateLimit, type RateLimitResult } from '@/lib/rate-limit';

type IntakeKind = 'lead' | 'booking' | 'loan' | 'contact';
const limits = {
    lead: { contact: 5, device: 30, account: 15, seconds: 600 },
    booking: { contact: 5, device: 20, account: 12, seconds: 600 },
    loan: { contact: 5, device: 20, account: 12, seconds: 600 },
    contact: { contact: 3, device: 15, account: 10, seconds: 900 },
} as const;

const digest = (parts: string[]) => createHmac('sha256', env.AUTH_SECRET)
    .update(JSON.stringify(['public-intake-v1', ...parts])).digest('hex');

/** Never put raw phone/email in Redis or in-memory rate-limit keys. */
export function intakeRateIdentity(kind: 'phone' | 'email' | 'account', value: string): string {
    const normalized = kind === 'phone' ? value.replace(/\D/g, '').slice(-10) : value.trim().toLowerCase();
    return digest(['rate', kind, normalized]);
}

export async function guardPublicIntake(kind: IntakeKind, contact: string, userId?: string): Promise<RateLimitResult> {
    const config = limits[kind];
    const device = await rateLimit({ key: `intake:${kind}:device`, limit: config.device, windowSeconds: config.seconds });
    if (!device.success) return device;
    const target = await rateLimit({ key: `intake:${kind}:contact`, limit: config.contact,
        windowSeconds: config.seconds, identifier: intakeRateIdentity(kind === 'contact' ? 'email' : 'phone', contact) });
    if (!target.success || !userId) return target;
    return rateLimit({ key: `intake:${kind}:account`, limit: config.account, windowSeconds: config.seconds, identifier: intakeRateIdentity('account', userId) });
}

/** Hash the raw browser key in a purpose-specific namespace. Replays still
 * require the exact owner and contacts, preserving cross-owner conflict. */
export function scopedIntakeRetryKey(scope: string, raw: string): string {
    return 'int1_' + digest(['retry', scope, raw]).slice(0, 56);
}

export function isLegacyIntakeRetryKey(value: string): boolean {
    return !/^(?:int1_|pred1_)/.test(value);
}
