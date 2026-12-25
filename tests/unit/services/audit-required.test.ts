import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getAuditLogScreenData, getEntityAuditTrail, recordAudit, recordRequiredAudit } from '@/services/audit.service';

const mock = vi.hoisted(() => ({ create: vi.fn(), list: vi.fn(), paginate: vi.fn(), fingerprint: vi.fn() }));
vi.mock('@/db/repositories/system.repository', () => ({
    createAuditLog: mock.create, listAuditLogsForEntity: mock.list,
    paginateAuditLogs: mock.paginate,
}));
vi.mock('@/lib/rate-limit', () => ({ clientFingerprint: mock.fingerprint }));
const input = { action: 'lead.export', entity: 'Lead', newValues: { nested: { 'api_key': 'private-token' }, count: 1 } };

beforeEach(() => {
    mock.create.mockResolvedValue(undefined);
    mock.fingerprint.mockResolvedValue({ ipHash: 'hash', userAgent: 'test' });
});

describe('audit persistence and legacy reads', () => {
    it('redacts nested credential data before mandatory persistence', async () => {
        await recordRequiredAudit(input);
        expect(mock.create).toHaveBeenCalledOnce();
        expect(JSON.stringify(mock.create.mock.calls)).not.toContain('private-token');
    });
    it('blocks required audit but preserves best-effort semantics for completed mutations', async () => {
        mock.create.mockRejectedValue(new Error('private-db-value'));
        await expect(recordRequiredAudit(input)).rejects.toThrow('Required audit write failed');
        await expect(recordAudit(input)).resolves.toBeUndefined();
    });
    it('redacts legacy secrets on both audit views without rewriting records', async () => {
        const id='507f1f77bcf86cd799439011';
        const actor={id,roles:['admin'],permissions:['audit.view','lead.read'],name:'Staff',email:'staff@example.invalid'};
        const log = { _id: id, entityId:id, entity:'Lead', action: 'lead.update', newValues: { nested: { secret: 'private-old' } } };
        mock.list.mockResolvedValue([log]);
        mock.paginate.mockResolvedValue({ items: [log], page: 1, pageSize: 30, totalPages: 1, total: 1, hasPrev: false, hasNext: false });
        expect(JSON.stringify(await getEntityAuditTrail('Lead', id, actor))).not.toContain('private-old');
        expect(JSON.stringify(await getAuditLogScreenData({}, actor))).not.toContain('private-old');
        expect(log.newValues.nested.secret).toBe('private-old');
        expect(mock.create).not.toHaveBeenCalled();
    });
});
