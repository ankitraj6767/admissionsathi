import { NextResponse, type NextRequest } from 'next/server';
import { registerUploadedAsset } from '@/services/media.service';
import { fileKind, uploadFile, UploadInputError } from '@/lib/storage';
import { isSameOriginMediaUpload, parseMediaUpload, readBoundedMediaMultipart } from '@/lib/storage/multipart';
import { getCurrentActor } from '@/lib/auth/session';
import { can, isStaff } from '@/lib/auth/rbac';
import { recordAudit } from '@/services/audit.service';
import { rateLimit } from '@/lib/rate-limit';
import { logger } from '@/lib/logger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Authenticated media upload.
 * A Route Handler (not a Server Action) because it streams multipart file data.
 * Validation runs before storage; the DB record is written after a successful upload.
 */
export async function POST(request: NextRequest) {
    if (!isSameOriginMediaUpload(request)) return NextResponse.json({ error: 'Cross-origin media upload is not allowed.' }, { status: 403 });
    const actor = await getCurrentActor();
    if (!actor) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
    if (!isStaff(actor) || !can(actor, 'media.manage')) {
        return NextResponse.json({ error: 'You do not have permission to upload media.' }, { status: 403 });
    }

    const limited = await rateLimit({ key: 'media:upload', limit: 40, windowSeconds: 600, identifier: actor.id });
    if (!limited.success) {
        return NextResponse.json({ error: 'Upload limit reached. Try again shortly.' }, { status: 429 });
    }

    try {
        const { file, folder, altText, tags } = parseMediaUpload(await readBoundedMediaMultipart(request));

        const stored = await uploadFile(file, folder);

        const asset = await registerUploadedAsset({
            fileName: stored.fileName,
            originalName: file.name,
            url: stored.url,
            secureUrl: stored.url,
            provider: stored.provider,
            providerPublicId: stored.providerPublicId,
            mimeType: stored.mimeType,
            kind: fileKind(stored.mimeType),
            sizeBytes: stored.sizeBytes,
            width: stored.width,
            height: stored.height,
            folder,
            tags,
            altText: altText || undefined,
            uploadedBy: actor.id,
        });

        await recordAudit({
            actor,
            action: 'media.upload',
            entity: 'MediaAsset',
            entityId: String(asset._id),
            entityLabel: file.name,
            newValues: { url: stored.url, sizeBytes: stored.sizeBytes, provider: stored.provider },
        });

        return NextResponse.json({
            asset: {
                id: String(asset._id),
                url: asset.url,
                fileName: asset.fileName,
                kind: asset.kind,
                sizeBytes: asset.sizeBytes,
            },
        });
    } catch (error) {
        if (error instanceof UploadInputError) return NextResponse.json({ error: error.message }, { status: error.status });
        // Provider errors can contain credentials or raw upload details.
        logger.error('media.upload_failed', { actorId: actor.id });
        return NextResponse.json({ error: 'Upload failed. Please try again.' }, { status: 500 });
    }
}
