/** Shared write/read guard for structured audit change payloads. */
const REDACTED = '[redacted]';
const CREDENTIAL_FIELDS = [
    'password', 'passphrase', 'secret', 'token', 'apikey', 'authorization', 'cookie',
    'credential', 'privatekey', 'connectionstring', 'mongodburi', 'databaseurl',
    'idempotencykey', 'accesskey', 'clientkey', 'authkey', 'meetinglink',
];

function secretKey(key: string): boolean {
    const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, '');
    return CREDENTIAL_FIELDS.some((field) => normalized.includes(field));
}

function redactText(value: string): string {
    // Do not log a credential-bearing connection URL or authorization header
    // even when a caller put it in a generic field.
    if (/\b(?:mongodb(?:\+srv)?|https?|postgres(?:ql)?|mysql|redis(?:s)?):\/\/[^\s\/]+:[^\s\/]+@/i.test(value)
        || /\bBearer\s+[A-Za-z0-9._~+\/-]{8,}/i.test(value)) return REDACTED;
    return value;
}

function sanitize(value: unknown, depth: number, ancestors: Set<object>): unknown {
    if (typeof value === 'string') return redactText(value);
    if (value === null || value === undefined || typeof value === 'boolean' || typeof value === 'number') return value;
    if (typeof value === 'bigint') return String(value);
    if (typeof value !== 'object') return undefined;
    if (depth >= 12 || ancestors.has(value)) return '[omitted]';
    if (value instanceof Date) return Number.isFinite(value.getTime()) ? value.toISOString() : null;
    if ('_bsontype' in value && value._bsontype === 'ObjectId' && 'toHexString' in value && typeof value.toHexString === 'function') {
        return String(value.toHexString());
    }

    const path = new Set(ancestors).add(value);
    if (Array.isArray(value)) return value.map((entry) => sanitize(entry, depth + 1, path));

    const source = value as Record<string, unknown>;
    const secretSetting = source.isSecret === true || (typeof source.key === 'string' && secretKey(source.key));
    const entries = Object.entries(source).filter(([key]) => !['__proto__', 'constructor', 'prototype'].includes(key));
    return Object.fromEntries(entries.map(([key, entry]) => {
        const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, '');
        return [key, secretKey(key) || (secretSetting && ['value', 'previousvalue', 'newvalue', 'previous', 'next'].includes(normalized))
            ? REDACTED : sanitize(entry, depth + 1, path)];
    }));
}

export function sanitizeAuditPayload(values?: Record<string, unknown> | null): Record<string, unknown> | undefined {
    if (!values) return undefined;
    return sanitize(values, 0, new Set()) as Record<string, unknown>;
}
