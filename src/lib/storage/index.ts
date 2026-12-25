import 'server-only';
import { randomBytes } from 'node:crypto';
import { mkdir, realpath, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { env } from '@/lib/env';
import { slugify } from '@/lib/utils';
import {
    ALLOWED_DOC_TYPES, ALLOWED_IMAGE_TYPES, MAX_DOC_BYTES, MAX_IMAGE_BYTES,
    normalizeMediaFolder, resolveMediaFormat, safeLibraryMediaUrl, type MediaFormat,
} from './policy';
import { matchesMediaSignature } from './signatures';

export { ALLOWED_DOC_TYPES, ALLOWED_IMAGE_TYPES, MAX_DOC_BYTES, MAX_IMAGE_BYTES };

export interface StoredFile {
    url: string;
    provider: 'local' | 'cloudinary' | 's3';
    providerPublicId?: string;
    fileName: string;
    sizeBytes: number;
    mimeType: string;
    width?: number;
    height?: number;
}

export class UploadInputError extends Error {
    constructor(message: string, readonly status = 400) { super(message); }
}

export function fileKind(mimeType: string): 'image' | 'document' | 'video' | 'other' {
    if (mimeType.startsWith('image/')) return 'image';
    if (mimeType.startsWith('video/')) return 'video';
    if ((ALLOWED_DOC_TYPES as readonly string[]).includes(mimeType)) return 'document';
    return 'other';
}

/** Metadata check is cheap; uploadFile independently validates actual bytes. */
export function validateUpload(file: { type: string; size: number; name: string }): string | null {
    const format = resolveMediaFormat(file.name, file.type);
    if (!format) return 'Unsupported filename or mismatched file type. SVG and web-page uploads are not allowed.';
    if (!Number.isSafeInteger(file.size) || file.size <= 0) return 'Choose a non-empty file.';
    if (file.size > (format.kind === 'image' ? MAX_IMAGE_BYTES : MAX_DOC_BYTES)) {
        return format.kind === 'image' ? 'Images must be 5 MB or smaller.' : 'Documents must be 15 MB or smaller.';
    }
    return null;
}

function safeName(original: string, format: MediaFormat): string {
    const base = slugify(path.basename(original, path.extname(original))).slice(0, 50) || 'file';
    return `${base}-${randomBytes(12).toString('hex')}.${format.extension}`;
}

async function uploadLocal(bytes: Buffer, folder: string, fileName: string, format: MediaFormat): Promise<StoredFile> {
    if (Boolean(process.env.VERCEL) || env.NODE_ENV === 'production') {
        throw new UploadInputError('Local storage is disabled on deployed servers. Configure STORAGE_PROVIDER=cloudinary and the Cloudinary environment variables.', 503);
    }
    const publicDir = path.resolve(process.cwd(), 'public');
    const root = path.join(publicDir, 'uploads');
    const segments = folder === '/' ? [] : folder.slice(1).split('/');
    const absoluteDir = path.resolve(root, ...segments);
    const relative = path.relative(root, absoluteDir);
    if (relative.startsWith('..') || path.isAbsolute(relative)) throw new UploadInputError('Invalid upload folder.');
    await mkdir(root, { recursive: true });
    const realRoot = await realpath(root);
    const realPublic = await realpath(publicDir);
    if (realRoot !== path.join(realPublic, 'uploads')) throw new UploadInputError('Upload directory cannot be a symbolic link.');
    let realDir = realRoot;
    for (const segment of segments) {
        const candidate = path.join(realDir, segment);
        await mkdir(candidate, { recursive: true });
        realDir = await realpath(candidate);
        // Check each parent before creating anything beneath it.
        if (realDir !== candidate) throw new UploadInputError('Upload folders cannot be symbolic links.');
    }
    await writeFile(path.join(realDir, fileName), bytes, { flag: 'wx' });
    return {
        url: '/uploads/' + [...segments, fileName].map(encodeURIComponent).join('/'),
        provider: 'local',
        fileName,
        sizeBytes: bytes.length,
        mimeType: format.mimeType,
    };
}

async function uploadCloudinary(bytes: Buffer, folder: string, fileName: string, format: MediaFormat): Promise<StoredFile> {
    if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
        throw new UploadInputError('Cloudinary storage is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET in the deployment environment.', 503);
    }
    const { v2: cloudinary } = await import('cloudinary');
    cloudinary.config({
        cloud_name: env.CLOUDINARY_CLOUD_NAME,
        api_key: env.CLOUDINARY_API_KEY,
        api_secret: env.CLOUDINARY_API_SECRET,
        secure: true,
    });
    const dataUri = `data:${format.mimeType};base64,${bytes.toString('base64')}`;
    const uploaded = await cloudinary.uploader.upload(dataUri, {
        folder: 'admission-sathi' + (folder === '/' ? '' : folder),
        resource_type: format.kind === 'image' ? 'image' : 'raw',
        public_id: format.kind === 'image' ? fileName.slice(0, -(format.extension.length + 1)) : fileName,
        overwrite: false,
        unique_filename: false,
    });
    const url = safeLibraryMediaUrl(uploaded.secure_url, format.mimeType);
    if (!url || !url.startsWith('https://res.cloudinary.com/')) throw new Error('Storage provider returned an invalid media URL.');
    return {
        url,
        provider: 'cloudinary',
        providerPublicId: uploaded.public_id,
        fileName,
        sizeBytes: uploaded.bytes ?? bytes.length,
        mimeType: format.mimeType,
        width: format.kind === 'image' ? uploaded.width : undefined,
        height: format.kind === 'image' ? uploaded.height : undefined,
    };
}

export async function uploadFile(file: File, folder = '/'): Promise<StoredFile> {
    const format = resolveMediaFormat(file.name, file.type);
    const metadataError = validateUpload(file);
    if (metadataError || !format) throw new UploadInputError(metadataError ?? 'Unsupported file type.',
        file.size > (format?.kind === 'image' ? MAX_IMAGE_BYTES : MAX_DOC_BYTES) ? 413 : 400);
    const normalizedFolder = normalizeMediaFolder(folder);
    if (!normalizedFolder) throw new UploadInputError('Choose a folder using letters, numbers, hyphens or underscores.');
    const bytes = Buffer.from(await file.arrayBuffer());
    if (bytes.length !== file.size || !matchesMediaSignature(bytes, format)) {
        throw new UploadInputError('File content does not match the supported file format.');
    }
    const name = safeName(file.name, format);
    if (env.STORAGE_PROVIDER === 'cloudinary') return uploadCloudinary(bytes, normalizedFolder, name, format);
    if (env.STORAGE_PROVIDER === 's3') throw new UploadInputError('S3 storage is not implemented. Configure Cloudinary for deployed media uploads.', 503);
    return uploadLocal(bytes, normalizedFolder, name, format);
}

// Library archival is intentionally metadata-only. Physical deletion requires
// an independently verified retention/reference workflow, not a usage counter.
