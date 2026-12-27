import { Types, mongo } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { Notification } from '@/db/models/system.model';
import { getAdminNotificationQueue } from '@/services/admin/notification-queue.service';
import type { SessionActor } from '@/lib/auth/rbac';

const actor: SessionActor = { id: String(new Types.ObjectId()), name: 'Staff', email: 'staff@example.invalid', roles: ['admin'], permissions: ['notification.manage'] };
const now = new Date();
function item(index: number, overrides: Record<string, unknown> = {}) {
    return { _id: new Types.ObjectId(), user: new Types.ObjectId(), state: 'sent', channel: 'email', event: 'fixture',
        title: 'Notice ' + index, body: 'Safe displayed body', attempts: 1, audience: 'user', createdAt: now, sentAt: now,
        providerReceiptId: 'PRIVATE_RECEIPT_' + index, actionUrl: '/private-action?token=PRIVATE_ACTION',
        payload: { to: 'private@example.invalid', details: 'x'.repeat(12_000) },
        dedupeKey: 'PRIVATE_DEDUPE_' + index, lastError: 'Meaningful safe failure detail', ...overrides };
}
describe('admin notification queue exact projection on disposable Mongo', () => {
    it('counts all states independent of filters, exact known scalar states/channels and stable equal-time pagination', async () => {
        const documents = [
            ...Array.from({ length: 27 }, (_, i) => item(i)),
            item(30, { channel: 'in_app', providerReceiptId: '' }),
            item(31, { state: 'failed', providerReceiptId: undefined }),
            item(32, { state: ['sent'] }), item(33, { channel: ['email'] }),
            item(34, { state: 'PRIVATE_STATE_CODE' }),
        ];
        await Notification.collection.insertMany(documents);
        const report = await getAdminNotificationQueue(actor, { state: 'sent', channel: 'email' });
        expect(report).toMatchObject({ status: 'ready', allTotal: 32, unknownCount: 2, counts: [{ _id: 'sent', count: 29 }, { _id: 'failed', count: 1 }], result: { total: 27, totalPages: 2 } });
        if (report.status !== 'ready') throw new Error('Fixture queue unavailable');
        const base = await Notification.collection.find({ $expr: { $and: [{ $eq: ['$state', 'sent'] }, { $eq: ['$channel', 'email'] }] } }).sort({ createdAt: -1, _id: -1 }).toArray();
        expect(report.result.items.map(row => row._id)).toEqual(base.slice(0, 25).map(row => row._id));
        const next = await getAdminNotificationQueue(actor, { state: 'sent', channel: 'email', page: '2' });
        expect(next.status).toBe('ready');
        if (next.status !== 'ready') throw new Error('Fixture queue unavailable');
        expect(next.result.items.map(row => row._id)).toEqual(base.slice(25).map(row => row._id));
        expect(report.result.items.every(row => row.hasProviderReceipt && row.lastError === 'Meaningful safe failure detail')).toBe(true);
        expect(JSON.stringify(report)).not.toMatch(/PRIVATE_RECEIPT|PRIVATE_ACTION|PRIVATE_DEDUPE|PRIVATE_STATE_CODE|private@example.invalid|details/);
        const bytes = (rows: object[]) => rows.reduce((sum, row) => sum + mongo.BSON.calculateObjectSize(row), 0);
        const full = bytes(base.slice(0, 25)), projected = bytes(report.result.items);
        console.log(JSON.stringify({ fixture: '25 synthetic notification records', fullBsonBytes: full, projectedBsonBytes: projected }));
        expect(projected).toBeLessThan(full / 10);
        const all = await getAdminNotificationQueue(actor, {});
        expect(all).toMatchObject({ status: 'ready', allTotal: 32, result: { total: 32 } });
        expect(await Notification.countDocuments()).toBe(32);
    });
    it('handles receipt presence without raw receipt and distinguishes empty/invalid/unauthorized', async () => {
        expect(await getAdminNotificationQueue(actor, {})).toMatchObject({ status: 'ready', allTotal: 0, result: { items: [], total: 0 } });
        expect(await getAdminNotificationQueue(actor, { state: ['sent'] })).toEqual({ status: 'invalid' });
        await expect(getAdminNotificationQueue({ ...actor, permissions: [] }, {})).rejects.toThrow('permission');
        await Notification.collection.insertMany([
            item(1, { providerReceiptId: ' ' }), item(2, { providerReceiptId: ['PRIVATE_ARRAY'] }),
            item(3, { providerReceiptId: undefined }), item(4),
        ]);
        const report = await getAdminNotificationQueue(actor, {});
        if (report.status !== 'ready') throw new Error('Fixture queue unavailable');
        expect(report.result.items.map(row => [row.title, row.hasProviderReceipt])).toEqual([
            ['Notice 4', true], ['Notice 3', false], ['Notice 2', false], ['Notice 1', false],
        ]);
        expect(JSON.stringify(report)).not.toMatch(/PRIVATE_ARRAY|PRIVATE_RECEIPT/);
    });
});
