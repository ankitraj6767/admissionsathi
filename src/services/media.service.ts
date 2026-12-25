import 'server-only';
import {
    createMediaAsset,
    findMediaAsset,
    mediaFolders,
    paginateMedia,
    softDeleteMediaAsset,
    updateMediaAsset,
    type MediaListArgs,
} from '@/db/repositories/site.repository';
import { toPlain } from '@/db/repositories/base.repository';
import { ConflictError, NotFoundError } from '@/lib/action-helpers';
import { normalizeMediaFolder, safeLibraryMediaUrl } from '@/lib/storage/policy';
import type { MediaAssetDoc } from '@/db/models/site.model';
import type { Paginated } from '@/types/common';

export interface MediaLibraryData {
    result: Paginated<MediaAssetDoc>;
    folders: string[];
}

export async function getMediaLibrary(args: MediaListArgs): Promise<MediaLibraryData> {
    const [result, folders] = await Promise.all([paginateMedia(args), mediaFolders()]);
    return { result: toPlain(result), folders };
}

export async function getMediaAsset(id: string): Promise<MediaAssetDoc | null> {
    const asset = await findMediaAsset(id);
    return asset ? toPlain(asset) : null;
}

export async function registerUploadedAsset(values: {
    fileName: string;
    originalName: string;
    url: string;
    secureUrl?: string;
    provider: 'local' | 'cloudinary' | 's3';
    providerPublicId?: string;
    mimeType: string;
    kind: 'image' | 'document' | 'video' | 'other';
    sizeBytes: number;
    width?: number;
    height?: number;
    folder?: string;
    tags?: string[];
    altText?: string;
    uploadedBy?: string;
}): Promise<MediaAssetDoc> {
    const folder = normalizeMediaFolder(values.folder ?? '/');
    const url = safeLibraryMediaUrl(values.url, values.mimeType);
    if (!folder || !url) throw new ConflictError('Invalid stored media metadata.');
    const created = await createMediaAsset({ ...values, folder, url, secureUrl: url });
    return toPlain(created);
}

export async function updateAssetMetadata(
    id: string,
    values: { altText?: string; caption?: string; folder?: string; tags?: string[] },
): Promise<void> {
    const patch = { ...values };
    if (values.folder !== undefined) {
        const folder = normalizeMediaFolder(values.folder);
        if (!folder) throw new ConflictError('Use letters, numbers, hyphens or underscores in media folders.');
        patch.folder = folder;
    }
    if (!(await updateMediaAsset(id, patch))) throw new NotFoundError('Media asset not found.');
}

export type RemoveAssetResult =
    | { ok: true; originalName: string }
    | { ok: false; code: 'NOT_FOUND' | 'IN_USE'; reason: string; usageCount: number };

/**
 * Archive only. Usage metadata is incomplete because content may also embed raw
 * URLs in HTML, page settings or images. Physical deletion could break live
 * records. Existing public URLs therefore deliberately remain accessible.
 */
export async function removeAsset(id: string, actorId?: string): Promise<RemoveAssetResult> {
    const asset = await findMediaAsset(id);
    if (!asset) return { ok: false, code: 'NOT_FOUND', reason: 'Media asset not found.', usageCount: 0 };

    const knownUses = Math.max(asset.usageCount ?? 0, asset.usedIn?.length ?? 0);
    if (knownUses > 0) return {
        ok: false, code: 'IN_USE',
        reason: `This asset has ${knownUses} recorded reference(s). Review those references before archiving.`,
        usageCount: knownUses,
    };

    if (!(await softDeleteMediaAsset(id, actorId))) return {
        ok: false, code: 'IN_USE', reason: 'The asset changed or was already archived. Reload the library and try again.', usageCount: 0,
    };
    return { ok: true, originalName: asset.originalName };
}
