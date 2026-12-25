import { ADMIN_RESOURCES, type AdminResource } from '@/config/admin-resources';
import { CONTENT_STATUS, ENTITY_STATUS } from '@/config/constants';
import { AuthorizationError, can, isStaff, type SessionActor } from '@/lib/auth/rbac';

const FAMILIES = ['colleges', 'courses', 'exams', 'exam-dates', 'articles', 'news', 'pages', 'rankings', 'scholarships', 'loan-providers'] as const;
export const EDITORIAL_REVIEW_LIMIT = 50;
export const EDITORIAL_ACTIONS = ['create', 'update', 'soft_delete', 'delete', 'restore', 'bulk_status'] as const;
export type EditorialAction = typeof EDITORIAL_ACTIONS[number];
export const EDITORIAL_STATUSES = Array.from(new Set([...CONTENT_STATUS, ...ENTITY_STATUS]));
export type EditorialQuery = { family: string; days: 7 | 30 };
export type ReviewActor = Pick<SessionActor, 'permissions' | 'roles'>;

export function permittedEditorialFamilies(actor: ReviewActor): AdminResource[] {
    if (!isStaff(actor) || !can(actor, 'audit.view')) throw new AuthorizationError();
    return FAMILIES.map(key => ADMIN_RESOURCES[key]).filter(resource => resource && can(actor, resource.permissions.read));
}

/** Explicit inaccessible/invalid family does not silently query a different family. */
export function parseEditorialQuery(params: Record<string, unknown>, families: AdminResource[]): EditorialQuery | null {
    const family = params.family === undefined ? families[0]?.key : typeof params.family === 'string' ? params.family : undefined;
    if (!family || !families.some(resource => resource.key === family)) return null;
    return { family, days: params.days === '30' ? 30 : 7 };
}

export function editorialReviewHref(family: string, days: 7 | 30): string {
    return '/admin/audit-logs/editorial?' + new URLSearchParams({ family, days: String(days) });
}

export function editorialObjectId(value: unknown): string | null {
    const text = typeof value === 'string' ? value : value && typeof value === 'object' && 'toHexString' in value && typeof value.toHexString === 'function' ? value.toHexString() : '';
    return typeof text === 'string' && /^[a-f0-9]{24}$/i.test(text) ? text.toLowerCase() : null;
}
export function editorialStatus(value: unknown): string | undefined {
    return typeof value === 'string' && (EDITORIAL_STATUSES as readonly string[]).includes(value) ? value : undefined;
}
export type NarrowAuditRecord = { _id?: unknown; action?: unknown; entityId?: unknown; outcome?: unknown; createdAt?: unknown; before?: unknown; after?: unknown; selectedCount?: unknown };
export type NarrowCurrentRecord = { _id?: unknown; title?: unknown; status?: unknown; archived?: unknown };

export type EditorialRow = {
    logId: string;
    entityId?: string;
    action: EditorialAction;
    outcome: 'success' | 'failure' | 'denied' | 'unknown';
    recordedAt?: string;
    before?: string;
    after?: string;
    selectedCount?: number;
    current?: { title: string; status?: string; archived: boolean; href: string };
};

export function editorialRows(resource: AdminResource, audits: NarrowAuditRecord[], current: NarrowCurrentRecord[]): EditorialRow[] {
    const byId = new Map(current.map(record => [editorialObjectId(record._id), record]));
    return audits.slice(0, EDITORIAL_REVIEW_LIMIT).flatMap(row => {
        const logId = editorialObjectId(row._id);
        const action = EDITORIAL_ACTIONS.find(action => row.action === resource.model + '.' + action);
        if (!logId || !action) return [];
        const entityId = action === 'bulk_status' ? undefined : editorialObjectId(row.entityId) ?? undefined;
        const record = entityId ? byId.get(entityId) : undefined;
        const recordedAt = row.createdAt instanceof Date && Number.isFinite(row.createdAt.getTime()) ? row.createdAt.toISOString() : undefined;
        const selectedCount = action === 'bulk_status' && typeof row.selectedCount === 'number' && Number.isInteger(row.selectedCount) && row.selectedCount >= 1 && row.selectedCount <= 200 ? row.selectedCount : undefined;
        return [{
            logId, entityId, action, outcome: row.outcome === 'success' || row.outcome === 'failure' || row.outcome === 'denied' ? row.outcome : 'unknown',
            recordedAt, before: editorialStatus(row.before), after: editorialStatus(row.after), selectedCount,
            current: record && entityId ? {
                title: typeof record.title === 'string' && record.title.trim() ? record.title.slice(0, 240) : resource.labelSingular + ' (title unavailable)',
                status: editorialStatus(record.status), archived: record.archived === true,
                href: '/admin/' + resource.key + '/' + entityId,
            } : undefined,
        }];
    });
}
