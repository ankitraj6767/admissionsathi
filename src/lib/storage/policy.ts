/** Shared public media policy; keep client hints consistent with server checks. */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_DOC_BYTES = 15 * 1024 * 1024;
export const MAX_MULTIPART_BYTES = MAX_DOC_BYTES + 256 * 1024;

const IMAGE_FORMATS = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', avif: 'image/avif',
} as const;
const DOCUMENT_FORMATS = {
    pdf: 'application/pdf', doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    csv: 'text/csv',
} as const;
export const ALLOWED_IMAGE_TYPES = [...new Set(Object.values(IMAGE_FORMATS))];
export const ALLOWED_DOC_TYPES = Object.values(DOCUMENT_FORMATS);
export const IMAGE_ACCEPT = '.jpg,.jpeg,.png,.webp,.avif,image/jpeg,image/png,image/webp,image/avif';
export const DOCUMENT_ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.csv';

export type MediaFormat = { extension: string; mimeType: string; kind: 'image' | 'document' };

export function resolveMediaFormat(name: string, suppliedType: string): MediaFormat | null {
    if (!name.trim() || name.length > 180 || /[/\\\u0000-\u001f\u007f]/.test(name)) return null;
    const ext = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase();
    if (!ext) return null;
    const image = Object.hasOwn(IMAGE_FORMATS, ext) ? IMAGE_FORMATS[ext as keyof typeof IMAGE_FORMATS] : undefined;
    const document = Object.hasOwn(DOCUMENT_FORMATS, ext) ? DOCUMENT_FORMATS[ext as keyof typeof DOCUMENT_FORMATS] : undefined;
    const mimeType = image ?? document;
    if (!mimeType || ![mimeType, '', 'application/octet-stream',
        ...(ext === 'csv' ? ['text/plain', 'application/vnd.ms-excel'] : []),
    ].includes(suppliedType.toLowerCase())) return null;
    return { extension: ext === 'jpeg' ? 'jpg' : ext, mimeType, kind: image ? 'image' : 'document' };
}

export function normalizeMediaFolder(value: string): string | null {
    if (!value.trim() || value.trim() === '/') return '/';
    const folder = value.trim();
    if (folder.length > 120 || !/^\/?[a-z0-9_-]+(?:\/[a-z0-9_-]+)*\/?$/i.test(folder)) return null;
    const parts = folder.replace(/^\/|\/$/g, '').split('/');
    if (parts.some((part) => part.length > 40)) return null;
    return '/' + parts.join('/');
}

/** Only public URLs from the storage hosts we deliberately support. */
export function safeLibraryMediaUrl(value: unknown, mimeType?: string): string | null {
    if (typeof value !== 'string' || !value || value.length > 2000 || /[\\\u0000-\u001f\u007f]/.test(value) || mimeType?.toLowerCase() === 'image/svg+xml') return null;
    try {
        if (value.startsWith('/uploads/')) {
            if (value.includes('?') || value.includes('#')) return null;
            const parts = value.slice(1).split('/').map((part) => decodeURIComponent(part));
            if (parts.some((part) => !part || part === '.' || part === '..' || /[/\\\u0000-\u001f]/.test(part))) return null;
            if (!/\.(?:jpe?g|png|webp|avif|pdf|docx?|xlsx?|csv|mp4|webm)$/i.test(parts.at(-1) ?? '')) return null;
            return '/' + parts.map(encodeURIComponent).join('/');
        }
        const url = new URL(value);
        if (url.protocol !== 'https:' || url.username || url.password || url.port || url.search || url.hash) return null;
        if (url.hostname !== 'res.cloudinary.com' && !/^[a-z0-9.-]+\.s3\.amazonaws\.com$/i.test(url.hostname)) return null;
        if (/\.(?:svg|html?|js|mjs|xml)(?:\/|$)/i.test(decodeURIComponent(url.pathname))) return null;
        return url.href;
    } catch {
        return null;
    }
}
