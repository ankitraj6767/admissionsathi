import 'server-only';
import { randomInt } from 'node:crypto';

/** Preserve the established AS/BK + YYMM + five decimal digits. The suffix
 * is not an authorization secret; the unique index and bounded insert retry
 * resolve collisions without a count-based race. */
export function mintIntakeReference(kind: 'AS' | 'BK', now = new Date()): string {
    const month = `${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, '0')}`;
    return kind + month + String(randomInt(1, 100_000)).padStart(5, '0');
}
export const INTAKE_REFERENCE_ATTEMPTS = 6;
export function isIntakeDuplicateKey(error: unknown): boolean {
    return Boolean(error && typeof error === 'object' && 'code' in error && error.code === 11000);
}
