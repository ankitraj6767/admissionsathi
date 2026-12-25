import 'server-only';
import { createHmac } from 'node:crypto';
import { env } from '@/lib/env';

function digest(parts: string[]): string {
    return createHmac('sha256', env.AUTH_SECRET).update(JSON.stringify(['review-integrity-v1', ...parts])).digest('hex');
}

export const REVIEW_DUPLICATE_WINDOW_MS = 30 * 86_400_000;
export const REVIEW_WRITE_LEASE_MS = 15 * 60_000;

export function reviewIdentityKeys(collegeId: string, email: string, userId?: string): string[] {
    const keys = [digest(['college-email', collegeId, email.trim().toLowerCase()])];
    if (userId) keys.push(digest(['college-account', collegeId, userId]));
    return keys.sort();
}

export function reviewRateIdentity(kind: 'email' | 'account', value: string): string {
    return digest(['rate', kind, kind === 'email' ? value.trim().toLowerCase() : value]);
}

export function reviewModerationKey(collegeId: string): string {
    return digest(['college-moderation', collegeId]);
}
