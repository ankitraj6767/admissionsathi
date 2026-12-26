import 'server-only';
import { Types } from 'mongoose';
import { connectToDatabase } from '@/db/connect';
import { Comparison } from '@/db/models/system.model';
import { publicComparisonShareSlugs } from '@/lib/comparison-share-access';
import { exactShareExpiry, isComparisonSharePage, LEGACY_SHARE_ID_PATTERN, objectIdPattern, OWNED_SHARE_DIGEST_PATTERN, ownerShareStatus, recordedShareDate, SHARE_HISTORY_PAGE_SIZE, type ManagedShareFacts, type ShareRecordStatus } from '@/lib/owner-comparison-share';

type ProjectedRow = ManagedShareFacts & { _id?: unknown; collegeSlugs?: unknown; createdAt?: unknown };
export type OwnerComparisonShare = {
    id: string;
    collegeSlugs: string[];
    status: ShareRecordStatus;
    createdAt?: string;
    expiresAt?: string;
    revokedAt?: string;
};

const shareIdIs = (regex: RegExp) => ({
    $cond: [{ $eq: [{ $type: '$shareId' }, 'string'] }, { $regexMatch: { input: '$shareId', regex: regex.source } }, false],
});
const missing = (field: string) => ({ $eq: [{ $type: field }, 'missing'] });
const scalarOwner = { $eq: [{ $type: '$user' }, 'objectId'] };

/** Exact live actor scope. The digest/prefix check stays entirely within the
 * database projection. No raw legacy ID, hash, guest proof, title, owner ID,
 * anonymous identifier, raw college object IDs or analytics counters return. */
export async function readOwnerComparisonSharePage(ownerId: string, page: number, now: Date = new Date()): Promise<{ items: OwnerComparisonShare[]; hasNext: boolean }> {
    if (typeof ownerId !== 'string' || !objectIdPattern.test(ownerId) || !isComparisonSharePage(page)) throw new Error('Invalid comparison share history scope.');
    await connectToDatabase();
    const rows = await Comparison.aggregate<ProjectedRow>([
        { $match: { user: new Types.ObjectId(ownerId), $expr: scalarOwner } },
        { $sort: { createdAt: -1, _id: -1 } },
        { $skip: (page - 1) * SHARE_HISTORY_PAGE_SIZE },
        { $limit: SHARE_HISTORY_PAGE_SIZE + 1 },
        { $project: {
            _id: 1, createdAt: 1, shareExpiresAt: 1, shareRevokedAt: 1,
            collegeSlugs: { $slice: [{ $cond: [{ $isArray: '$collegeSlugs' }, '$collegeSlugs', []] }, 4] },
            managed: { $and: [shareIdIs(OWNED_SHARE_DIGEST_PATTERN), missing('$guestRevocationHash')] },
            legacy: { $and: [shareIdIs(LEGACY_SHARE_ID_PATTERN), missing('$guestRevocationHash')] },
            expiryPresent: { $ne: [{ $type: '$shareExpiresAt' }, 'missing'] },
            revokedPresent: { $ne: [{ $type: '$shareRevokedAt' }, 'missing'] },
        } },
    ]).option({ maxTimeMS: 8_000 }).exec();
    const items = rows.slice(0, SHARE_HISTORY_PAGE_SIZE).map(row => {
        const id = row._id instanceof Types.ObjectId ? row._id.toHexString() : '';
        return {
            id,
            collegeSlugs: publicComparisonShareSlugs(row.collegeSlugs),
            status: id ? ownerShareStatus(row, now) : 'unconfirmed' as const,
            createdAt: recordedShareDate(row.createdAt),
            expiresAt: recordedShareDate(row.shareExpiresAt),
            revokedAt: recordedShareDate(row.shareRevokedAt),
        };
    });
    return { items, hasNext: rows.length > SHARE_HISTORY_PAGE_SIZE };
}

/** A lost raw share URL is not needed to revoke one's own active v1 record.
 * Match the displayed expiry, exact owner/record, hash shape and absent guest
 * proof/revocation; never mutate a legacy, guest, expired or foreign record. */
export async function revokeOwnerComparisonRecord(ownerId: string, recordId: string, expectedExpiry: string, now = new Date()): Promise<boolean> {
    if (typeof ownerId !== 'string' || typeof recordId !== 'string' || !objectIdPattern.test(ownerId) || !objectIdPattern.test(recordId)) return false;
    const expiresAt = exactShareExpiry(expectedExpiry);
    if (!expiresAt || !Number.isFinite(now.getTime()) || expiresAt <= now) return false;
    await connectToDatabase();
    const updated = await Comparison.updateOne({
        _id: recordId, user: ownerId, shareId: OWNED_SHARE_DIGEST_PATTERN,
        guestRevocationHash: { $exists: false }, shareRevokedAt: { $exists: false },
        shareExpiresAt: { $eq: expiresAt, $gt: now, $type: 'date' },
        $expr: { $and: [scalarOwner, { $eq: [{ $type: '$shareId' }, 'string'] }, { $eq: [{ $type: '$shareExpiresAt' }, 'date'] }] },
    }, { $set: { shareRevokedAt: now } }).maxTimeMS(4_000).exec();
    return updated.acknowledged && updated.modifiedCount === 1;
}
