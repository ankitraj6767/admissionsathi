import 'server-only';
import {
    countSavedItemsForUser,
    ensureSavedItem,
    deleteAllSavedItemsForUser,
    takeOwnedSavedItem,
    deleteSavedItemByEntity,
    findSavedItem,
    listSavedItemsForUser,
} from '@/db/repositories/system.repository';
import { adjustCollegeSavedCount } from '@/db/repositories/college.repository';
import { toPlain } from '@/db/repositories/base.repository';

import { readOwnerSavedPage, type SavedPageRow } from '@/db/repositories/owner-saved-page.repository';
import { resolveSavedCatalogue } from '@/db/repositories/saved-catalogue.repository';
import { isSavedEntityType, isSavedObjectId, isSavedPublicSlug, safeSavedLabel, savedCatalogueHref, savedEntityKey } from '@/lib/saved-catalogue';
import { NotFoundError } from '@/lib/action-helpers';
import { logger } from '@/lib/logger';

export interface SavedItemView {
    id: string;
    entityType: string;
    entityId: string;
    entityName: string;
    entitySlug: string;
    href: string;
    createdAt: string;
    availability: 'available' | 'unavailable' | 'unconfirmed';
    partiallyUnavailable?: boolean;
}

export function savedItemHref(entityType: string, entitySlug: string): string {
    return savedCatalogueHref(entityType, entitySlug);
}

export async function listSavedItems(
    userId: string,
    options: { limit?: number; entityType?: string } = {},
): Promise<SavedItemView[]> {
    if (!isSavedObjectId(userId)) return [];
    const rows = toPlain(await listSavedItemsForUser(userId, options));
    return presentSavedItems(userId, rows);
}

async function presentSavedItems(userId: string, rows: SavedPageRow[]): Promise<SavedItemView[]> {
    const refs = rows.map(row => ({ entityType: row.entityType, entityId: String(row.entityId) }));
    let canonical: Awaited<ReturnType<typeof resolveSavedCatalogue>> | null = null;
    try { canonical = await resolveSavedCatalogue(userId, refs); }
    catch { logger.warn('saved.catalogue_read_failed'); }
    return rows.map(row => {
        const id = String(row.entityId);
        const type = isSavedEntityType(row.entityType) ? row.entityType : 'other';
        const identity = canonical?.get(savedEntityKey(type, id));
        const createdAt = new Date(row.createdAt);
        return {
            id: String(row._id), entityType: type, entityId: isSavedObjectId(id) ? id : '',
            entityName: identity?.name ?? (safeSavedLabel(row.entityName) || 'Saved item'),
            entitySlug: identity?.slug ?? '', href: identity?.href ?? '',
            createdAt: Number.isFinite(createdAt.getTime()) ? createdAt.toISOString() : '',
            availability: identity ? 'available' : canonical ? 'unavailable' : 'unconfirmed',
            partiallyUnavailable: identity?.partiallyUnavailable,
        };
    });
}

/** A bounded lookahead page, without pretending the shown count is the total.
 * Exact published records and existing private comparison ownership rules
 * use the same canonical projection as the overview. */
export async function listSavedItemsPage(userId: string, page: number) {
    const { items, hasNext } = await readOwnerSavedPage(userId, page);
    const entries = await presentSavedItems(userId, items);
    return { grouped: groupSavedItems(entries), hasNext };
}

function groupSavedItems(items: SavedItemView[]): Record<string, SavedItemView[]> {
    return items.reduce<Record<string, SavedItemView[]>>((acc, item) => {
        acc[item.entityType] = [...(acc[item.entityType] ?? []), item];
        return acc;
    }, {});
}

/** Saved items grouped by entity type, preserving recency order inside each group. */
export async function listSavedItemsGrouped(
    userId: string,
    limit = 100,
): Promise<Record<string, SavedItemView[]>> {
    const items = await listSavedItems(userId, { limit });
    return groupSavedItems(items);
}

export async function countSavedItems(userId: string): Promise<number> {
    return isSavedObjectId(userId) ? countSavedItemsForUser(userId) : 0;
}

export interface ToggleSavedInput {
    userId: string;
    entityType: string;
    entityId: string;
    /** Legacy client label is ignored; the current catalogue is authoritative. */
    entityName?: string;
    entitySlug: string;
    note?: string;
    desiredSaved?: boolean;
    protectApplicationProgress?: boolean;
}

/** Counter is a best-effort denormalized metric; change it only after a
 * confirmed row insertion/deletion and never make a durable save appear failed
 * because an ancillary metric could not be updated. */
async function adjustSavedMetric(type: string, id: string, delta: 1 | -1) {
    if (type !== 'college' || !isSavedObjectId(id)) return;
    try { await adjustCollegeSavedCount(id, delta); }
    catch { logger.warn('saved.metric_failed'); }
}

/** Desired state is idempotent under duplicate requests. Legacy internal
 * toggle callers retain sequential semantics, but the public action defaults
 * an unspecified desired state to ensure-saved, not accidental removal. */
export async function toggleSavedItem(input: ToggleSavedInput): Promise<{ saved: boolean; changed?: boolean }> {
    if (!isSavedObjectId(input.userId) || !isSavedObjectId(input.entityId) || !isSavedEntityType(input.entityType)) {
        throw new NotFoundError('Saved item or catalogue entry unavailable.');
    }
    const entityId = input.entityId.toLowerCase();
    const desired = input.desiredSaved ?? !await findSavedItem(input.userId, input.entityType, entityId);
    const outcome = (saved: boolean, changed: boolean) => input.desiredSaved === undefined ? { saved } : { saved, changed };
    if (!desired) {
        // An owner can remove their own stale row even if the institution is no
        // longer published. Never infer deletion from a pre-read.
        const removed = await (input.protectApplicationProgress ? deleteSavedItemByEntity(input.userId, input.entityType, entityId, true) : deleteSavedItemByEntity(input.userId, input.entityType, entityId));
        if (removed) await adjustSavedMetric(input.entityType, entityId, -1);
        return outcome(false, removed);
    }
    if (!isSavedPublicSlug(input.entitySlug)) throw new NotFoundError('Saved item or catalogue entry unavailable.');
    const canonical = await resolveSavedCatalogue(input.userId, [{ entityType: input.entityType, entityId }]);
    const identity = canonical.get(savedEntityKey(input.entityType, entityId));
    if (!identity || input.entitySlug !== identity.slug) throw new NotFoundError('Saved item or catalogue entry unavailable.');
    const { inserted } = await ensureSavedItem({
        user: input.userId, entityType: identity.entityType, entityId: identity.entityId,
        entityName: identity.name, entitySlug: identity.slug, note: input.note,
    });
    if (inserted) await adjustSavedMetric(identity.entityType, identity.entityId, 1);
    return outcome(true, inserted);
}

export async function removeSavedItem(userId: string, id: string, protectApplicationProgress = false): Promise<boolean> {
    if (!isSavedObjectId(userId) || !isSavedObjectId(id)) return false;
    const removed = await (protectApplicationProgress ? takeOwnedSavedItem(userId, id, true) : takeOwnedSavedItem(userId, id));
    if (!removed) return false;
    await adjustSavedMetric(removed.entityType, String(removed.entityId), -1);
    return true;
}

/** Existing explicit account-closure purge. Delete exact owner rows before
 * decrementing their contributions, in bounded batches; do not touch another
 * account. This is never invoked when merely reading a stale saved item. */
export async function purgeSavedItems(userId: string): Promise<number> {
    if (!isSavedObjectId(userId)) return 0;
    let removed = 0;
    for (;;) {
        const rows = await listSavedItemsForUser(userId, { entityType: 'college', limit: 500 });
        if (!rows.length) break;
        let changed = 0;
        for (let index = 0; index < rows.length; index += 20) {
            const results = await Promise.all(rows.slice(index, index + 20).map(row => removeSavedItem(userId, String(row._id))));
            changed += results.filter(Boolean).length;
        }
        removed += changed;
        if (changed === 0) break;
    }
    return removed + await deleteAllSavedItemsForUser(userId);
}
