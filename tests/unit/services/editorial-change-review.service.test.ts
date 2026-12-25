import { describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ connect: vi.fn(), audit: vi.fn(), model: vi.fn() }));
vi.mock('@/db/connect', () => ({
    connectToDatabase: mocks.connect,
    mongoose: { models: { College: { aggregate: mocks.model } } },
}));
vi.mock('@/db/models', () => ({}));
vi.mock('@/db/models/system.model', () => ({ AuditLog: { aggregate: mocks.audit } }));
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { editorialAuditPipeline, editorialCurrentPipeline, getEditorialChangeReview } from '@/services/admin/editorial-change-review.service';

const resource = ADMIN_RESOURCES.colleges;
const actor = { roles: ['super_admin'], permissions: ['audit.view', 'college.read'] };
const now = new Date('2026-12-25T10:00:00Z');
const id = '507f1f77bcf86cd799439011';
const query = { family: 'colleges', days: 7 as const };

function aggregateResult(rows: unknown) { return { option: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(rows) }) }; }

describe('bounded editorial audit service', () => {
    it('projects only exact enum status fields and selected count, not raw audit or actor details', () => {
        const pipeline = editorialAuditPipeline(resource, 7, now);
        expect(pipeline[0]).toMatchObject({ $match: { entity: 'College', createdAt: { $gte: new Date('2026-12-18T10:00:00Z'), $lte: now } } });
        expect(pipeline[2]).toEqual({ $limit: 51 });
        expect(Object.keys((pipeline[3] as { $project: Record<string, unknown> }).$project)).toEqual(['_id', 'action', 'createdAt', 'outcome', 'entityId', 'before', 'after', 'selectedCount']);
        const text = JSON.stringify(pipeline);
        expect(text).not.toContain('actor');
        expect(text).not.toContain('entityLabel');
        expect(text).not.toContain('ipHash');
        expect(text).not.toContain('userAgent');
        expect(text).not.toContain('requestId');
        expect(text).toContain('$previousValues.status');
        expect(text).toContain('$newValues.status');
    });
    it('current record query projects only title, status and archive for validated bounded ids', () => {
        const pipeline = editorialCurrentPipeline(resource, [id, '../users/private']);
        expect(JSON.stringify(pipeline)).not.toContain('private');
        expect(Object.keys((pipeline[1] as { $project: Record<string, unknown> }).$project)).toEqual(['_id', 'title', 'status', 'archived']);
    });
    it('rejects unauthorized families before any DB call', async () => {
        await expect(getEditorialChangeReview(actor, { family: 'articles', days: 7 }, now)).rejects.toThrow();
        await expect(getEditorialChangeReview({ ...actor, permissions: ['college.read'] }, query, now)).rejects.toThrow();
        expect(mocks.connect).not.toHaveBeenCalled();
        expect(mocks.audit).not.toHaveBeenCalled();
    });
    it('marks a failed record lookup distinctly without discarding recorded events', async () => {
        mocks.connect.mockResolvedValue(undefined);
        mocks.audit.mockReturnValue(aggregateResult([{ _id: id, entityId: id, action: 'College.update', outcome: 'success' }]));
        mocks.model.mockImplementation(() => { throw new Error('fixture outage'); });
        const result = await getEditorialChangeReview(actor, query, now);
        expect(result).toMatchObject({ currentUnavailable: true, truncated: false, rows: [{ action: 'update', outcome: 'success' }] });
    });
    it('returns unavailable rather than an empty count on audit outage', async () => {
        mocks.connect.mockRejectedValueOnce(new Error('fixture outage'));
        expect(await getEditorialChangeReview(actor, query, now)).toBeNull();
        expect(mocks.audit).not.toHaveBeenCalled();
    });
});
