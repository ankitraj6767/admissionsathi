import { describe, expect, it } from 'vitest';
import { sanitizeAuditPayload } from '@/lib/audit-redaction';

describe('audit payload redaction', () => {
    it('removes credentials recursively from nested objects, arrays and dotted keys', () => {
        const result = sanitizeAuditPayload({
            ordinary: 'visible',
            'provider.api_key': 'private-a',
            config: { SMTP_PASSWORD: 'private-b', rows: [{ authorization: 'private-c', name: 'retained' }] },
            records: [{ key: 'internal.client_secret', value: 'private-d' }, { isSecret: true, value: 'private-e' }],
        });
        const json = JSON.stringify(result);
        expect(json).not.toContain('private-');
        expect(result?.ordinary).toBe('visible');
        expect(json).toContain('retained');
    });
    it('redacts credential-bearing strings in generic keys', () => {
        expect(sanitizeAuditPayload({ url: 'mongodb://person:private@localhost/db', header: 'Bearer abcdefghijklmnop' }))
            .toEqual({ url: '[redacted]', header: '[redacted]' });
    });
    it('is bounded for cycles and preserves ordinary date values', () => {
        const value: Record<string, unknown> = { date: new Date('2026-12-25T00:00:00Z') };
        value.circular = value;
        expect(sanitizeAuditPayload(value)).toEqual({ date: '2026-12-25T00:00:00.000Z', circular: '[omitted]' });
    });
});
