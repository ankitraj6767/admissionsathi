import { describe, expect, it, vi } from 'vitest';
import { isUnsafeProductionAuthSecret } from '@/lib/auth/secret-safety';
import { safeAuthLogger } from '@/lib/auth/safe-logging';

describe('production auth secret safety', () => {
    it.each([undefined, 'short', 'replace-with-a-32-byte-random-string', 'build-time-placeholder-secret-value', 'aaaaaaaaaaaaaaaaaaaaaaaaaaaa'])('rejects placeholder %#', (secret) => {
        expect(isUnsafeProductionAuthSecret(secret)).toBe(true);
    });
    it('allows a random-looking secret', () => {
        expect(isUnsafeProductionAuthSecret('dZM30nxc46S01/gYjH7OjRlCr+yMNT7A')).toBe(false);
    });
    it('does not emit provider exception messages or callback payloads', () => {
        const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        try {
            safeAuthLogger.error?.(new Error('private-password-in-message'));
            safeAuthLogger.debug?.('callback body', { password: 'private-password-in-body' });
            expect(spy).toHaveBeenCalledTimes(1);
            expect(String(spy.mock.calls[0][0])).toContain('auth.provider_error');
            expect(String(spy.mock.calls[0][0])).not.toContain('private-password');
        } finally {
            spy.mockRestore();
        }
    });
});
