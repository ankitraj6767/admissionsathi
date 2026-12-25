import 'server-only';
import { MAX_MULTIPART_BYTES, normalizeMediaFolder, resolveMediaFormat } from './policy';
import { UploadInputError } from './index';

/** Reject oversized or malformed bodies before multipart parsing, even without Content-Length. */
export async function readBoundedMediaMultipart(request: Request, maxBytes = MAX_MULTIPART_BYTES): Promise<FormData> {
    const type = request.headers.get('content-type') ?? '';
    if (type.length > 300 || !/^multipart\/form-data\s*;\s*boundary=/i.test(type)) {
        throw new UploadInputError('Expected a multipart upload.');
    }
    const declared = request.headers.get('content-length');
    if (declared !== null) {
        if (!/^\d+$/.test(declared)) throw new UploadInputError('Invalid upload length.');
        if (Number(declared) > maxBytes) throw new UploadInputError('Upload request is too large.', 413);
    }
    if (!request.body) throw new UploadInputError('Upload body is missing.');
    const reader = request.body.getReader();
    const parts: Uint8Array[] = [];
    let total = 0;
    try {
        while (true) {
            const next = await reader.read();
            if (next.done) break;
            total += next.value.byteLength;
            if (total > maxBytes) {
                await reader.cancel().catch(() => undefined);
                throw new UploadInputError('Upload request is too large.', 413);
            }
            parts.push(next.value);
        }
    } finally {
        reader.releaseLock();
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const part of parts) { bytes.set(part, offset); offset += part.byteLength; }
    try {
        return await new Response(bytes, { headers: { 'content-type': type } }).formData();
    } catch {
        throw new UploadInputError('Invalid multipart upload.');
    }
}

export function isSameOriginMediaUpload(request: Request): boolean {
    const origin = request.headers.get('origin');
    if (origin) return origin === new URL(request.url).origin;
    return request.headers.get('sec-fetch-site') === 'same-origin';
}

export function parseMediaUpload(formData: FormData): { file: File; folder: string; altText?: string; tags: string[] } {
    const allowed = new Set(['file', 'folder', 'altText', 'tags', 'visibility', 'expectedKind']);
    for (const key of formData.keys()) {
        if (!allowed.has(key) || formData.getAll(key).length !== 1) throw new UploadInputError('Invalid upload fields.');
    }
    const file = formData.get('file');
    if (!(file instanceof File)) throw new UploadInputError('No file received.');
    if (formData.get('visibility') !== 'public') throw new UploadInputError('Confirm this file may be publicly accessible.');
    const expected = formData.get('expectedKind');
    if (expected !== null && (expected !== 'image' && expected !== 'document' || resolveMediaFormat(file.name, file.type)?.kind !== expected)) {
        throw new UploadInputError('This media picker requires a matching image or document format.');
    }
    const text = (key: string, limit: number) => {
        const raw = formData.get(key);
        if (raw === null) return '';
        if (typeof raw !== 'string' || raw.length > limit || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(raw)) throw new UploadInputError('Invalid upload metadata.');
        return raw.trim();
    };
    const folder = normalizeMediaFolder(text('folder', 120) || '/');
    if (!folder) throw new UploadInputError('Invalid media folder.');
    const altText = text('altText', 300) || undefined;
    const tags = [...new Set(text('tags', 840).split(',').map((tag) => tag.trim()).filter(Boolean))];
    if (tags.length > 20 || tags.some((tag) => tag.length > 40)) throw new UploadInputError('Use at most 20 tags of 40 characters each.');
    return { file, folder, altText, tags };
}
