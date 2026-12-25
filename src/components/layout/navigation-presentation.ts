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
