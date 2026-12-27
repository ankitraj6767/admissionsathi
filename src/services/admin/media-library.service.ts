import 'server-only';
import type { FilterQuery } from 'mongoose';
import { connectToDatabase } from '@/db/connect';
import { MediaAsset, type MediaAssetDoc } from '@/db/models/site.model';
import { AuthorizationError, can, isStaff, type SessionActor } from '@/lib/auth/rbac';
import { safeLibraryMediaUrl } from '@/lib/storage/policy';
import { escapeRegex } from '@/lib/utils';
import { ADMIN_MEDIA_PAGE_SIZE, parseAdminMediaQuery, type AdminMediaQuery, type AdminMediaPage, type MediaRow } from '@/lib/admin/media-library-query';

// Only fields consumed by the library, never provider keys, uploader identity,
// entire usedIn reference arrays, audit fields, or large blur/secure metadata.
export const ADMIN_MEDIA_PROJECTION = {
    _id: 1, url: 1, originalName: 1, kind: 1, mimeType: 1, sizeBytes: 1,
    altText: 1, usageCount: 1, createdAt: 1,
} as const;
export function adminMediaFilter(query: AdminMediaQuery): FilterQuery<MediaAssetDoc> {
    const filter: FilterQuery<MediaAssetDoc> = { isDeleted: { $ne: true } };
    if (query.kind) filter.kind = query.kind;
    if (query.folder) filter.folder = query.folder;
    if (query.q) {
        const literal = new RegExp(escapeRegex(query.q), 'i');
        filter.$or = [{ originalName: literal }, { fileName: literal }, { altText: literal }, { caption: literal }, { tags: literal }];
    }
    return filter;
}

function visibleRow(asset: Partial<MediaAssetDoc>): MediaRow {
    const mimeType = typeof asset.mimeType === 'string' && asset.mimeType.length <= 128 ? asset.mimeType : 'application/octet-stream';
    // A legacy string/object ID must not route an archive action to a
    // different BSON ObjectId row with the same textual representation.
    const id = asset._id && typeof asset._id === 'object' && asset._id._bsontype === 'ObjectId' ? String(asset._id) : '';
    const name = typeof asset.originalName === 'string' ? asset.originalName : 'Untitled media';
    return {
        id: /^[a-f0-9]{24}$/i.test(id) ? id : null, url: safeLibraryMediaUrl(asset.url, mimeType) ?? '',
        originalName: name.length > 500 ? name.slice(0,500) + '…' : name,
        kind: typeof asset.kind === 'string' ? asset.kind : 'other', mimeType,
        sizeBytes: typeof asset.sizeBytes === 'number' && Number.isFinite(asset.sizeBytes) && asset.sizeBytes >= 0 ? asset.sizeBytes : null,
        ...(typeof asset.altText === 'string' ? { altText: asset.altText.slice(0,300) } : {}),
        usageCount: typeof asset.usageCount === 'number' && Number.isSafeInteger(asset.usageCount) && asset.usageCount >= 0 ? asset.usageCount : 0,
        createdAt: String(asset.createdAt ?? ''),
    };
}

/** Strict, permission-scoped admin page only. The picker continues to use its
 * existing endpoint and folder list. Outage never becomes a false zero count. */
export async function getAdminMediaPage(actor: Pick<SessionActor, 'roles' | 'permissions'>, rawQuery: AdminMediaQuery): Promise<AdminMediaPage | null> {
    if (!isStaff(actor) || !can(actor, 'media.read')) throw new AuthorizationError();
    const query = parseAdminMediaQuery({ ...rawQuery, page: String(rawQuery.page) });
    const filter = adminMediaFilter(query);
    try {
        await connectToDatabase();
        const [items,total] = await Promise.all([
            MediaAsset.find(filter).select(ADMIN_MEDIA_PROJECTION).sort({ createdAt: -1, _id: -1 })
                .skip((query.page-1)*ADMIN_MEDIA_PAGE_SIZE).limit(ADMIN_MEDIA_PAGE_SIZE).maxTimeMS(8_000).lean<MediaAssetDoc[]>().exec(),
            MediaAsset.countDocuments(filter).maxTimeMS(8_000).exec(),
        ]);
        // Two independently completed reads may race an upload/archive. Do
        // not show contradictory count/range as if it were a stable page.
        const expected = Math.min(ADMIN_MEDIA_PAGE_SIZE, Math.max(0, total-(query.page-1)*ADMIN_MEDIA_PAGE_SIZE));
        if (items.length !== expected) return null;
        return { rows: items.map(visibleRow), total, page: query.page, totalPages: Math.max(1,Math.ceil(total/ADMIN_MEDIA_PAGE_SIZE)), pageSize: ADMIN_MEDIA_PAGE_SIZE };
    } catch { return null; }
}
