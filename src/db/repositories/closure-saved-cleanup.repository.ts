import 'server-only';
import { Types, type FilterQuery } from 'mongoose';
import { connectToDatabase } from '@/db/connect';
import { User, type UserDoc } from '@/db/models/user.model';
import { SavedItem } from '@/db/models/system.model';

export type ClosureCleanupTicket = { ownerId: string; closedAt: Date };
export const CLOSURE_CLEANUP_BATCH = 40;
export const CLOSURE_CLEANUP_OWNERS = 3;

/** Exact newly self-closed records only. Legacy tombstones without the marker
 * are never enrolled. No admin archived or active owner may qualify. */
export function pendingClosureCleanupFilter(): FilterQuery<UserDoc> {
    return {
        status: 'suspended', isDeleted: true, roles: { $size: 0 },
        selfClosedAt: { $type: 'date' }, selfClosureSavedCleanupAt: { $type: 'date' },
        $expr: { $and: [
            { $eq: ['$selfClosedAt', '$selfClosureSavedCleanupAt'] },
            { $eq: ['$deletedAt', '$selfClosedAt'] },
            { $eq: [{ $toLower: { $convert: { input: '$email', to: 'string', onError: '', onNull: '' } } }, { $concat: ['deleted-', { $toLower: { $toString: '$_id' } }, '@deleted.invalid'] }] },
        ] },
    };
}

/** Same marker/timestamp and exact immutable owner. A changed or removed
 * marker cannot authorize a later attempt or acknowledge a different closure. */
export function exactClosureCleanupFilter(ticket: ClosureCleanupTicket): FilterQuery<UserDoc> {
    return { ...pendingClosureCleanupFilter(), _id: new Types.ObjectId(ticket.ownerId),
        selfClosedAt: ticket.closedAt, selfClosureSavedCleanupAt: ticket.closedAt, deletedAt: ticket.closedAt };
}

export async function listPendingClosureCleanup(): Promise<ClosureCleanupTicket[]> {
    await connectToDatabase();
    const rows = await User.find(pendingClosureCleanupFilter()).select('_id selfClosedAt +selfClosureSavedCleanupAt')
        .sort({ selfClosureSavedCleanupAt: 1, _id: 1 }).limit(CLOSURE_CLEANUP_OWNERS)
        .maxTimeMS(3000).lean<{ _id: Types.ObjectId; selfClosedAt: Date; selfClosureSavedCleanupAt: Date }[]>().exec();
    return rows.flatMap(row => row.selfClosedAt instanceof Date && Number.isFinite(row.selfClosedAt.getTime())
        && row.selfClosureSavedCleanupAt instanceof Date && row.selfClosureSavedCleanupAt.getTime() === row.selfClosedAt.getTime()
        ? [{ ownerId: String(row._id), closedAt: row.selfClosedAt }] : []);
}

export async function currentClosureCleanup(ticket: ClosureCleanupTicket): Promise<boolean> {
    await connectToDatabase();
    return Boolean(await User.exists(exactClosureCleanupFilter(ticket)).maxTimeMS(3000).exec());
}

/** Read only the exact owner row IDs, with no saved notes, entity titles or
 * unrelated content. Strict read errors remain pending instead of empty. */
export async function listClosureSavedBatch(ticket: ClosureCleanupTicket): Promise<string[]> {
    await connectToDatabase();
    const rows = await SavedItem.find({ user: ticket.ownerId }, { _id: 1 })
        .sort({ _id: 1 }).limit(CLOSURE_CLEANUP_BATCH).maxTimeMS(3000).lean<{ _id: Types.ObjectId }[]>().exec();
    return rows.map(row => String(row._id));
}

export async function closureSavedItemsRemain(ticket: ClosureCleanupTicket): Promise<boolean> {
    await connectToDatabase();
    return Boolean(await SavedItem.exists({ user: ticket.ownerId }).maxTimeMS(3000).exec());
}

export async function finishClosureSavedCleanup(ticket: ClosureCleanupTicket): Promise<boolean> {
    await connectToDatabase();
    const result = await User.updateOne(exactClosureCleanupFilter(ticket), {
        $unset: { selfClosureSavedCleanupAt: 1 },
    }, { timestamps: false }).maxTimeMS(3000).exec();
    return result.matchedCount === 1;
}
