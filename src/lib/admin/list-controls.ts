import type { AdminResource } from '@/config/admin-resources';

export function adminStatusField(resource: AdminResource): { field: 'status' | 'moderationStatus'; options: string[] } | undefined {
    const field = resource.fields.find((item) => (item.name === 'status' || item.name === 'moderationStatus') && item.type === 'select' && item.options?.length);
    return field ? { field: field.name as 'status' | 'moderationStatus', options: [...field.options!] } : undefined;
}

export function adminBulkOptions(resource: AdminResource): string[] {
    const status = adminStatusField(resource);
    // Reviews have their own moderation semantics; user/booking changes
    // should be individual operations, not an easy accidental bulk action.
    return status?.field === 'status' && !['User', 'CounsellingBooking', 'ContactSubmission', 'Lead'].includes(resource.model) ? status.options : [];
}

export function normalizeAdminListQuery(resource: AdminResource, query: { q?: unknown; status?: unknown; sort?: unknown; order?: unknown; page?: unknown }) {
    const status = adminStatusField(resource);
    const q = typeof query.q === 'string' ? query.q.trim().slice(0, 120) || undefined : undefined;
    const filterStatus = typeof query.status === 'string' && status?.options.includes(query.status) ? query.status : undefined;
    const sort = typeof query.sort === 'string' && resource.columns.some((column) => column.name === query.sort) ? query.sort : undefined;
    const order: 'asc' | 'desc' = query.order === 'desc' ? 'desc' : 'asc';
    const parsedPage = Number(query.page);
    const page = Number.isFinite(parsedPage) ? Math.min(10_000, Math.max(1, Math.floor(parsedPage))) : 1;
    return { q, status: filterStatus, sort, order, page };
}

export function adminServerSort(resource: AdminResource, query: ReturnType<typeof normalizeAdminListQuery>): Record<string, 1 | -1> {
    const sort: Record<string, 1 | -1> = query.sort ? { [query.sort]: query.order === 'desc' ? -1 : 1 } : { ...resource.defaultSort };
    if (!Object.hasOwn(sort, '_id')) sort._id = 1;
    return sort;
}
