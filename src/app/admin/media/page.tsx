import type { Metadata } from 'next';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { MediaLibrary, type MediaRow } from '@/components/admin/media-library';
import { getMediaLibrary } from '@/services/media.service';
import { requirePermissionPage } from '@/lib/auth/session';
import { can } from '@/lib/auth/rbac';
import { safeLibraryMediaUrl } from '@/lib/storage/policy';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Media library' };

export default async function AdminMediaPage() {
    const actor = await requirePermissionPage('media.read');

    const { result } = await getMediaLibrary({ pageSize: 120 });

    const rows: MediaRow[] = result.items.map((asset) => ({
        id: String(asset._id),
        url: safeLibraryMediaUrl(asset.url, asset.mimeType) ?? '',
        fileName: asset.fileName,
        originalName: asset.originalName,
        kind: asset.kind,
        mimeType: asset.mimeType,
        sizeBytes: asset.sizeBytes,
        folder: asset.folder,
        altText: asset.altText,
        tags: asset.tags ?? [],
        usageCount: asset.usageCount ?? 0,
        createdAt: String(asset.createdAt),
    }));

    return (
        <>
            <AdminPageHeader
                title="Media library"
                description="Upload images and documents, organise them into folders, add alt text and tags. Public uploads can be archived without breaking existing links. Never upload confidential records."
                icon="Palette"
                breadcrumbs={[{ label: 'Media library' }]}
            />

            <MediaLibrary assets={rows} canManage={can(actor, 'media.manage')} />
        </>
    );
}
