import 'server-only';
import { createHmac } from 'node:crypto';
import { env } from '@/lib/env';

function digest(parts: string[]): string {
    return createHmac('sha256', env.AUTH_SECRET).update(JSON.stringify(['review-integrity-v1', ...parts])).digest('hex');
}

export const REVIEW_DUPLICATE_WINDOW_MS = 30 * 86_400_000;
export const REVIEW_WRITE_LEASE_MS = 15 * 60_000;

export function reviewIdentityKeys(collegeId: string, email: string, userId?: string): string[] {
    // A claimed guest email is not account ownership. Keep the existing
    // signed account lease namespace and use a distinct guest-only namespace.
    // Persisted guest review rows still enforce the rolling window.
    return userId
        ? [digest(['college-account', collegeId, userId])]
        : [digest(['college-guest-email-v2', collegeId, email.trim().toLowerCase()])];
}

export function reviewRateIdentity(kind: 'email' | 'account', value: string): string {
    return digest(['rate', kind === 'email' ? 'guest-email-v2' : 'account', kind === 'email' ? value.trim().toLowerCase() : value]);
}

export function reviewModerationKey(collegeId: string): string {
    return digest(['college-moderation', collegeId]);
}
