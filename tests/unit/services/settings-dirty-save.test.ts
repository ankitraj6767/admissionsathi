import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ definitions: vi.fn(), upsert: vi.fn(), public: vi.fn() }));
vi.mock('@/db/repositories/settings.repository', () => ({ listEditableSettings: mocks.definitions, upsertSetting: mocks.upsert, getPublicSettings: mocks.public }));
import { saveSettings } from '@/services/settings.service';
import { ConflictError } from '@/lib/action-helpers';
const definition = (key: string, value: unknown, valueType = 'string', isSecret: unknown = false) => ({ key, value, valueType, label: key, isSecret });
beforeEach(() => {
    vi.resetAllMocks();
    mocks.definitions.mockResolvedValue([
        definition('site.name', 'Updated by other admin'),
        definition('contact.email', 'help@college.edu'),
        definition('features.leadAutoAssign', false, 'boolean'),
        definition('same.number', 1, 'number'),
        definition('same.json', { a: 1, b: [2, 3] }, 'json'),
        definition('secret.token', 'PRIVATE', 'string', true),
        definition('malformed.token', 'PRIVATE_ARRAY', 'string', [false, true]),
    ]);
    mocks.upsert.mockResolvedValue(undefined);
});
describe('semantic settings change tracking', () => {
    it('writes and audits exactly dirty submitted changes; never unrelated, secret, or semantically unchanged fields', async () => {
        const result = await saveSettings({
            'contact.email': 'new@college.edu',
            'features.leadAutoAssign': 'false',
            'same.number': '1.0',
            'same.json': '{"b":[2,3],"a":1}',
            'secret.token': 'overwrite',
            'malformed.token': 'overwrite',
        }, 'actor');
        expect(result).toEqual({ ok: true, updated: 1, previous: { 'contact.email': 'help@college.edu' }, next: { 'contact.email': 'new@college.edu' } });
        expect(mocks.upsert).toHaveBeenCalledExactlyOnceWith('contact.email', 'new@college.edu', 'actor');
    });
    it('preserves the existing legacy nested/dotted payload and skips all semantically unchanged values', async () => {
        expect(await saveSettings({
            'site.name': 'Updated by other admin', 'features.leadAutoAssign': false, 'same.number': 1, 'same.json': '{ "a": 1, "b": [2,3] }',
        })).toEqual({ ok: true, updated: 0, previous: {}, next: {} });
        expect(mocks.upsert).not.toHaveBeenCalled();
        expect(await saveSettings({ 'contact.email': 'stale@college.edu', contact: { email: 'fresh@college.edu' } })).toMatchObject({ ok: true, updated: 1, next: { 'contact.email': 'fresh@college.edu' } });
    });
    it.each([new ConflictError(), new Error('PRIVATE_INTERNAL_ERROR')])('stops at first failed write and records only confirmed earlier writes', async error => {
        mocks.upsert.mockResolvedValueOnce(undefined).mockRejectedValueOnce(error);
        const result = await saveSettings({ 'site.name': 'New', 'contact.email': 'new@college.edu', 'features.leadAutoAssign': true });
        expect(result).toEqual({
            ok: false, code: error instanceof ConflictError ? 'WRITE_CONFLICT' : 'WRITE_UNCONFIRMED', updated: 1,
            previous: { 'site.name': 'Updated by other admin' }, next: { 'site.name': 'New' },
        });
        expect(mocks.upsert).toHaveBeenCalledTimes(2);
        expect(JSON.stringify(result)).not.toContain('PRIVATE_INTERNAL_ERROR');
    });
});
