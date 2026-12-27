import { normalizeMediaFolder } from '@/lib/storage/policy';

export const ADMIN_MEDIA_ROUTE = '/admin/media';
export const ADMIN_MEDIA_PAGE_SIZE = 24;
export const ADMIN_MEDIA_MAX_PAGE = 10000;
export const ADMIN_MEDIA_KINDS = ['image','document','video','other'] as const;
type Kind = typeof ADMIN_MEDIA_KINDS[number];
export type AdminMediaQuery = { q: string; folder: string; kind: Kind | ''; page: number };
export type MediaRow = {
    id: string | null;
    url: string;
    originalName: string;
    kind: string;
    mimeType: string;
    sizeBytes: number | null;
    altText?: string;
    usageCount: number;
    createdAt: string;
};
export type AdminMediaPage = { rows: MediaRow[]; total: number; page: number; totalPages: number; pageSize: number };

export function parseAdminMediaQuery(params: Record<string, unknown>): AdminMediaQuery {
    const q = typeof params.q === 'string' && !/[\u0000-\u001f\u007f]/.test(params.q) ? params.q.trim().slice(0,80) : '';
    const folder = typeof params.folder === 'string' && params.folder.trim() ? normalizeMediaFolder(params.folder) ?? '' : '';
    const kind = ADMIN_MEDIA_KINDS.find(value => params.kind === value) ?? '';
    const requested = typeof params.page === 'string' && /^[1-9][0-9]{0,4}$/.test(params.page) ? Number(params.page) : 1;
    return { q, folder, kind, page: Math.min(requested, ADMIN_MEDIA_MAX_PAGE) };
}
export function adminMediaHref(query: AdminMediaQuery, page = query.page): string {
    const params = new URLSearchParams();
    if (query.q) params.set('q',query.q);
    if (query.folder) params.set('folder',query.folder);
    if (query.kind) params.set('kind',query.kind);
    if (page > 1) params.set('page',String(Math.min(page,ADMIN_MEDIA_MAX_PAGE)));
    return ADMIN_MEDIA_ROUTE + (params.size ? '?' + params.toString() : '');
}
