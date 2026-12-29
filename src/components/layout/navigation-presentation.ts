import type { NavNode } from '@/types/navigation';
import { safeHref } from '@/lib/url';

/** Runtime defence for historical CMS links. Hash-only headings aren't destinations. */
export function navigationHref(node: Pick<NavNode, 'url'>): string | null {
    if (!node.url || node.url === '#' || /[\\\u0000-\u001f\u007f]/.test(node.url)) return null;
    const href = safeHref(node.url);
    if (!href) return null;
    if (href.startsWith('/')) {
        try {
            const url = new URL(href, 'https://navigation.invalid');
            return url.origin === 'https://navigation.invalid' ? href : null;
        } catch { return null; }
    }
    if (/^https?:\/\//i.test(href)) {
        try { const url = new URL(href); return url.username || url.password ? null : href; } catch { return null; }
    }
    return href;
}

function internalPath(node: Pick<NavNode, 'url'>): string | null {
    const href = navigationHref(node);
    // A pathname alone cannot tell us which query-specific filter is selected.
    if (!href?.startsWith('/') || /[?#]/.test(href)) return null;
    return href.replace(/\/+$/, '') || '/';
}

export function isCurrentNavPage(node: Pick<NavNode, 'url'>, pathname: string): boolean {
    return internalPath(node) === (pathname.replace(/\/+$/, '') || '/');
}

export function isActiveNavSection(node: NavNode, pathname: string): boolean {
    const path = internalPath(node);
    const current = pathname.replace(/\/+$/, '') || '/';
    return Boolean(path && (path === current || (path !== '/' && current.startsWith(path + '/'))))
        || node.children.some((child) => isActiveNavSection(child, pathname));
}

function hasDescendantUrl(nodes: NavNode[], url: string): boolean {
    return nodes.some((child) => navigationHref(child) === url || hasDescendantUrl(child.children, url));
}

/** Every configured parent destination remains reachable, but don't add a
 * duplicate "All" link if the editor already listed it in that branch. */
export function navBranchItems(node: NavNode): NavNode[] {
    const href = navigationHref(node);
    const overview = href && !hasDescendantUrl(node.children, href) ? [{
        ...node, id: node.id + '-overview', label: 'Explore ' + node.label, children: [], itemType: 'link' as const,
        isFeatured: true, columnGroup: undefined,
    }] : [];
    return [...overview, ...node.children];
}

/** Respect CMS column groups; ungrouped legacy links remain a single group.
 * Keep item order within each group and order groups by first appearance. */
export function groupNavChildren(children: NavNode[]): { label: string; items: NavNode[] }[] {
    const groups = new Map<string, NavNode[]>();
    for (const child of children) {
        const label = child.columnGroup?.trim() || '';
        const items = groups.get(label) ?? [];
        items.push(child);
        groups.set(label, items);
    }
    return [...groups].map(([label, items]) => ({ label, items }));
}

/** A short, task-first mobile rail derived from the actual published menu.
 * No synthetic routes, query variants or restricted descendants are promoted.
 * Respect editor labels, visibility, link target, and the original hierarchy. */
const QUICK_DISCOVERY_DESTINATIONS = [
    { href: '/colleges', icon: 'Building2' },
    { href: '/courses', icon: 'GraduationCap' },
    { href: '/exams', icon: 'ClipboardList' },
    { href: '/predictors', icon: 'Target' },
] as const;

export function mobileQuickDestinations(items: NavNode[]) {
    const found = new Map<string, NavNode>();
    function visit(nodes: NavNode[]) {
        for (const node of nodes) {
            if (node.visibility !== 'public' || node.requiredPermission) continue;
            const href = navigationHref(node);
            if (href && QUICK_DISCOVERY_DESTINATIONS.some((destination) => destination.href === href) && !found.has(href)) {
                found.set(href, node);
            }
            visit(node.children);
        }
    }
    visit(items);
    return QUICK_DISCOVERY_DESTINATIONS.flatMap((destination) => {
        const node = found.get(destination.href);
        return node ? [{ ...destination, node }] : [];
    });
}

/** The cached footer is public rather than session-dependent. Keep nested
 * public destinations in CMS order while omitting restricted branches and
 * non-destination headings; don't expose restricted descendants via flattening. */
const isPublic = (node: NavNode) => node.visibility === 'public' && !node.requiredPermission;
export function publicFooterLinks(items: NavNode[]): { id: string; label: string; url: string }[] {
    return items.filter(isPublic).flatMap((node) => {
        const url = navigationHref(node);
        return [...(url ? [{ id: node.id, label: node.label, url }] : []), ...publicFooterLinks(node.children)];
    });
}
export function publicFooterColumns(nodes: NavNode[]) {
    return nodes.filter(isPublic).map((node) => ({
        id: node.id,
        label: node.label,
        children: publicFooterLinks(node.children.length ? node.children : [node]),
    })).filter((column) => column.children.length > 0);
}
