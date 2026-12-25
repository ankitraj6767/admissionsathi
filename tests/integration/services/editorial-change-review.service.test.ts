import { describe, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { AuditLog } from '@/db/models/system.model';
import { College } from '@/db/models/college.model';
import { getEditorialChangeReview } from '@/services/admin/editorial-change-review.service';

describe('editorial review Mongo projection', () => {
    it('loads only the authorized family and sanitized operation metadata despite legacy raw fields', async () => {
        const id = new Types.ObjectId();
        const now = new Date('2026-12-25T10:00:00Z');
        const createdAt = new Date('2026-12-24T08:00:00Z');
        await College.collection.insertOne({ _id: id, name: 'Fixture campus', status: 'archived', isDeleted: true });
        await AuditLog.collection.insertMany([
            { entity: 'College', action: 'College.update', entityId: id.toHexString(), actorName: 'fixture-private-actor', outcome: 'success',
                previousValues: { status: 'draft', irrelevant: 'fixture-private-value' }, newValues: { status: 'published', token: 'fixture-private-token' }, createdAt },
            { entity: 'College', action: 'College.bulk_status', outcome: 'success', newValues: { status: 'archived', ids: 8 }, createdAt },
            { entity: 'College', action: 'College.update', entityId: 'invalid-private-id', outcome: 'success',
                previousValues: { status: { private: 'fixture-private-value' } }, newValues: { status: 'fixture-private-status' }, createdAt },
            { entity: 'User', action: 'User.update', entityId: id.toHexString(), outcome: 'success', createdAt },
            { entity: 'College', action: 'College.update', entityId: id.toHexString(), outcome: 'success', createdAt: new Date('2026-11-01T00:00:00Z') },
        ]);
        const actor = { roles: ['super_admin'], permissions: ['audit.view', 'college.read'] };
        const report = await getEditorialChangeReview(actor, { family: 'colleges', days: 7 }, now);
        expect(report).toMatchObject({ truncated: false, currentUnavailable: false });
        expect(report?.rows).toHaveLength(3);
        expect(report?.rows).toEqual(expect.arrayContaining([
            expect.objectContaining({ action: 'update', before: 'draft', after: 'published', current: expect.objectContaining({ title: 'Fixture campus', status: 'archived', archived: true }) }),
            expect.objectContaining({ action: 'bulk_status', selectedCount: 8, after: 'archived' }),
        ]));
        expect(JSON.stringify(report)).not.toContain('fixture-private');
    });
});
