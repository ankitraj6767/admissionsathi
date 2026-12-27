import 'server-only';
import { Types } from 'mongoose';
import type { NavigationItemDoc } from '@/db/models/site.model';
import {
    deleteNavigationItem,
    findNavigationItemById,
    findNavigationMenuByKey,
    hasNavigationChildren,
    listAllNavigationItems,
    listPublicMenuItems,
    listNavigationMenus,
    setNavigationItemOrder,
    upsertNavigationItem,
} from '@/db/repositories/site.repository';
import type { NavNode } from '@/types/navigation';
import { safeCmsDestination } from '@/lib/url';
import { ConflictError, NotFoundError } from '@/lib/action-helpers';
export { filterNavForViewer } from '@/types/navigation';
export type { NavNode } from '@/types/navigation';

function toNode(item: NavigationItemDoc): NavNode {
    return {
        id: String(item._id),
        label: item.label,
        url: safeCmsDestination(item.url) ?? '#',
        icon: item.icon,
        description: item.description,
        itemType: item.itemType,
        columnGroup: item.columnGroup,
        badge: item.badge,
        isNew: item.hasNewBadge,
        isFeatured: item.isFeatured,
        openInNewTab: item.openInNewTab,
        visibility: item.visibility,
        requiredPermission: item.requiredPermission,
        children: [],
    };
}

function buildTree(items: NavigationItemDoc[]): NavNode[] {
    const roots = new Map<string, { node: NavNode; item: NavigationItemDoc }>();
    // Only true roots can become top-level links. A missing or inactive
    // ancestor never promotes an active child to a public root, and legacy
    // deep or cyclic graphs are not rendered recursively.
    for (const item of items) {
        if (item.parent !== undefined && item.parent !== null) continue;
        roots.set(String(item._id), { node: toNode(item), item });
    }
    for (const item of items) {
        if (item.parent === undefined || item.parent === null) continue;
        const parent = roots.get(String(item.parent));
        if (!parent || String(parent.item.menu) !== String(item.menu) || parent.item.menuKey !== item.menuKey) continue;
        parent.node.children.push(toNode(item));
    }
    return [...roots.values()].map(row => row.node);
}

export async function readPublicMenus() {
    const items = await listPublicMenuItems();
    return {
        header: buildTree(items.header),
        footer: buildTree(items.footer),
        legal: buildTree(items.legal),
        configuredStudentTools: items.configuredStudentTools ?? [],
        configuredMenus: (items.configuredMenus ?? []).map(row => row._id),
    };
}

/* ------------------------------- admin writes ----------------------------- */

export interface SaveNavigationItemInput {
    id?: string;
    menuKey: string;
    parentId?: string;
    label: string;
    url: string;
    icon?: string;
    description?: string;
    itemType: 'link' | 'dropdown' | 'mega' | 'heading' | 'button';
    columnGroup?: string;
    badge?: string;
    hasNewBadge: boolean;
    isFeatured: boolean;
    openInNewTab: boolean;
    visibility: 'public' | 'authenticated' | 'guest' | 'staff';
    displayOrder: number;
    status: 'active' | 'inactive' | 'archived';
    actorId: string;
}

/**
 * Creates or updates a navigation item.
 * Resolves the menu key to its document first: an item that pointed at a
 * non-existent menu would silently disappear from every rendered menu.
 * Returns `null` when the menu does not exist.
 */
export async function saveNavigationItem(
    input: SaveNavigationItemInput,
): Promise<{ id: string } | null> {
    const destination = safeCmsDestination(input.url);
    if (!destination) throw new ConflictError('Enter a safe internal path or HTTP(S) navigation destination.');
    const validId = (value: string) => /^[a-f0-9]{24}$/i.test(value) && Types.ObjectId.isValid(value);
    if (input.id && !validId(input.id)) throw new ConflictError('Choose a valid navigation item.');
    if (input.parentId && !validId(input.parentId)) throw new ConflictError('Choose a valid parent item.');
    if (input.id && input.parentId && input.id.toLowerCase() === input.parentId.toLowerCase()) throw new ConflictError('An item cannot be its own parent.');
    const menu = await findNavigationMenuByKey(input.menuKey);
    if (!menu) return null;
    const existing = input.id ? await findNavigationItemById(input.id) : null;
    if (input.id && !existing) throw new NotFoundError('Navigation item not found.');
    if (existing && (String(existing.menu) !== String(menu._id) || existing.menuKey !== input.menuKey)) {
        throw new ConflictError('Edit this item within its existing menu.');
    }
    if (input.parentId) {
        const parent = await findNavigationItemById(input.parentId);
        if (!parent || String(parent.menu) !== String(menu._id) || parent.menuKey !== input.menuKey
            || (parent.parent !== null && parent.parent !== undefined)) {
            throw new ConflictError('Choose a top-level parent in the same menu.');
        }
        if (existing && await hasNavigationChildren(String(existing._id))) {
            throw new ConflictError('Move this item’s children first. An item with children must remain top level.');
        }
    }

    const payload: Record<string, unknown> = {
        menu: menu._id,
        menuKey: input.menuKey,
        parent: input.parentId || null,
        label: input.label,
        url: destination,
        icon: input.icon || undefined,
        description: input.description || undefined,
        itemType: input.itemType,
        columnGroup: input.columnGroup || undefined,
        badge: input.badge || undefined,
        hasNewBadge: input.hasNewBadge,
        isFeatured: input.isFeatured,
        openInNewTab: input.openInNewTab,
        visibility: input.visibility,
        displayOrder: input.displayOrder,
        status: input.status,
        updatedBy: input.actorId,
    };

    const id = existing && input.id
        ? await upsertNavigationItem(input.id, payload, existing)
        : await upsertNavigationItem(undefined, { ...payload, createdBy: input.actorId });

    return { id };
}

export interface RemovedNavigationItem {
    menuKey: string;
    label: string;
}

/**
 * Deletes a reviewed leaf only. An item with any children must be repaired
 * or have its reviewed children removed individually first.
 * Returns the removed labels so the caller can write a meaningful audit record,
 * or `null` when the item is already gone.
 */
export async function removeNavigationItem(id: string): Promise<RemovedNavigationItem | null> {
    if (!/^[a-f0-9]{24}$/i.test(id) || !Types.ObjectId.isValid(id)) throw new ConflictError('Choose a valid navigation item.');
    const item = await findNavigationItemById(id);
    if (!item) return null;
    if (await hasNavigationChildren(id)) {
        throw new ConflictError('This item has child links. Review, remove or move those links before deleting it.');
    }
    await deleteNavigationItem(id, item);
    return { menuKey: item.menuKey, label: item.label };
}

export async function reorderNavigationItems(
    items: { id: string; displayOrder: number }[],
    actorId?: string,
): Promise<number> {
    await setNavigationItemOrder(items, actorId);
    return items.length;
}

/* ------------------------------ admin builder ----------------------------- */

export interface NavigationBuilderItem {
    id: string;
    parentId: string | null;
    label: string;
    url: string;
    icon?: string;
    description?: string;
    itemType: 'link' | 'dropdown' | 'mega' | 'heading' | 'button';
    columnGroup?: string;
    badge?: string;
    hasNewBadge: boolean;
    isFeatured: boolean;
    openInNewTab: boolean;
    visibility: 'public' | 'authenticated' | 'guest' | 'staff';
    displayOrder: number;
    status: 'active' | 'inactive' | 'archived';
}

export interface NavigationBuilderMenu {
    key: string;
    name: string;
    location: string;
    items: NavigationBuilderItem[];
}

/**
 * Every menu with its items, including inactive ones.
 *
 * Unlike public layout data, this is intentionally uncached and unfiltered: the builder
 * must show exactly what is stored, including items hidden from the public site.
 */
export async function getNavigationBuilderData(): Promise<NavigationBuilderMenu[]> {
    const [menus, items] = await Promise.all([
        listNavigationMenus(),
        listAllNavigationItems(600),
    ]);

    return menus.map((menu) => ({
        key: menu.key,
        name: menu.name,
        location: menu.location,
        items: items
            .filter((item) => item.menuKey === menu.key)
            .map((item) => ({
                id: String(item._id),
                parentId: item.parent ? String(item.parent) : null,
                label: item.label,
                url: item.url,
                icon: item.icon,
                description: item.description,
                itemType: item.itemType,
                columnGroup: item.columnGroup,
                badge: item.badge,
                hasNewBadge: Boolean(item.hasNewBadge),
                isFeatured: Boolean(item.isFeatured),
                openInNewTab: Boolean(item.openInNewTab),
                visibility: item.visibility,
                displayOrder: item.displayOrder,
                status: item.status,
            })),
    }));
}
