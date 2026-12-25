import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({
    connect: vi.fn(), collection: vi.fn(), next: vi.fn(), close: vi.fn(),
    env: { NODE_ENV: 'production', EMAIL_PROVIDER: 'resend', EMAIL_FROM: 'fixture@example.invalid', RESEND_API_KEY: 'private-key', AUTH_SECRET: 'private-random-secret-of-sufficient-length-abcdefg123', CAPABILITY_EMAIL_ORIGIN: 'https://private-config.example.org' },
}));
vi.mock('@/lib/env', () => ({ env: mock.env }));
vi.mock('@/db/models', () => ({}));
vi.mock('@/db/connect', () => ({
    connectToDatabase: mock.connect, mongoose: { connection: { db: { collection: mock.collection } },
        models: { College: { collection: { name: 'colleges' }, schema: { indexes: () => [[{ slug: 1 }, { unique: true }]] } } } },
}));
import { getReadinessConfiguration, inspectReadinessIndexes, readinessConfiguration } from '@/services/admin/production-readiness.service';

const actor = { roles: ['super_admin'], permissions: ['integration.manage', 'settings.manage'] };

describe('production readiness read service', () => {
    afterEach(() => vi.unstubAllEnvs());
    beforeEach(() => {
        mock.collection.mockReturnValue({ listIndexes: vi.fn().mockReturnValue({ next: mock.next, close: mock.close }) });
        mock.close.mockResolvedValue(undefined);
        mock.connect.mockResolvedValue(undefined);
        mock.next.mockResolvedValue(null);
        vi.stubEnv('MONGOOSE_AUTO_INDEX', '');
    });
    it('local configuration uses real adapter prerequisites without exposing configured values', () => {
        const status = getReadinessConfiguration(actor);
        expect(status).toMatchObject({ autoIndexDisabled: true, resendConfigured: true, capabilityOriginConfigured: true, authSecretConfigured: true, capabilityEmailPrerequisites: true });
        expect(JSON.stringify(status)).not.toContain('private');
        expect(readinessConfiguration({ ...mock.env, EMAIL_PROVIDER: 'smtp' } as Parameters<typeof readinessConfiguration>[0], false).capabilityEmailPrerequisites).toBe(false);
        expect(readinessConfiguration({ ...mock.env, CAPABILITY_EMAIL_ORIGIN: 'http://unsafe.example.org' } as Parameters<typeof readinessConfiguration>[0], false).capabilityOriginConfigured).toBe(false);
    });
    it('unauthorized request and unknown group fail before metadata calls', async () => {
        await expect(inspectReadinessIndexes({ ...actor, permissions: ['integration.manage'] }, 'catalogue')).rejects.toThrow();
        await expect(inspectReadinessIndexes(actor, 'users' as never)).rejects.toThrow();
        expect(mock.connect).not.toHaveBeenCalled();
        expect(mock.collection).not.toHaveBeenCalled();
    });
    it('skips index inventory when automatic index builds are enabled', async () => {
        vi.stubEnv('MONGOOSE_AUTO_INDEX', 'true');
        const rows = await inspectReadinessIndexes(actor, 'catalogue');
        expect(rows.every(row => row.status === 'unknown')).toBe(true);
        expect(mock.connect).not.toHaveBeenCalled();
    });
    it('uses only declared known collection, closes the bounded cursor and discards unrelated index metadata', async () => {
        mock.next.mockResolvedValueOnce({ name: 'slug_1', key: { slug: 1 }, unique: true }).mockResolvedValueOnce({ name: 'private-unrelated-index', key: { privateField: 1 } }).mockResolvedValue(null);
        const rows = await inspectReadinessIndexes(actor, 'catalogue');
        expect(mock.collection).toHaveBeenCalledExactlyOnceWith('colleges');
        expect(mock.collection.mock.results[0].value.listIndexes).toHaveBeenCalledWith({ batchSize: 65, maxTimeMS: 2000, timeoutMS: 3000, timeoutMode: 'cursorLifetime' });
        expect(mock.close).toHaveBeenCalled();
        expect(rows.find(row => row.expected.name === 'slug_1' && row.expected.model === 'College')?.status).toBe('present');
        expect(JSON.stringify(rows)).not.toContain('private-unrelated-index');
    });
    it('limits cursor reads and never declares missing on truncation', async () => {
        mock.next.mockResolvedValue({ name: 'not-reviewed', key: { x: 1 } });
        const rows = await inspectReadinessIndexes(actor, 'catalogue');
        expect(mock.next).toHaveBeenCalledTimes(65);
        expect(rows.find(row => row.expected.name === 'slug_1')?.status).toBe('unknown');
        expect(mock.close).toHaveBeenCalled();
    });
    it(' distinguishes collection not found from permission failure', async () => {
        mock.next.mockRejectedValueOnce({ code: 26 });
        expect((await inspectReadinessIndexes(actor, 'catalogue'))[0].status).toBe('missing');
        mock.next.mockRejectedValueOnce({ code: 13 });
        expect((await inspectReadinessIndexes(actor, 'catalogue'))[0].status).toBe('unknown');
    });
});
