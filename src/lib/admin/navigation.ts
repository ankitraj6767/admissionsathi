import { ADMIN_NAV, type AdminNavGroup, type AdminNavItem } from '@/config/admin-nav';

export function visibleAdminNavigation(permissions: readonly string[], navigation: readonly AdminNavGroup[] = ADMIN_NAV): AdminNavGroup[] {
    return navigation.map((group) => ({
        ...group,
        items: group.items.filter((item) =>
            (!item.permission || permissions.includes(item.permission))
            && (!item.permissionsAny?.length || item.permissionsAny.some((permission) => permissions.includes(permission))),
        ),
    })).filter((group) => group.items.length > 0);
}

export function activeAdminHref(pathname: string, groups: readonly AdminNavGroup[]): string | undefined {
    return groups.flatMap((group) => group.items)
        .filter((item) => pathname === item.href || (item.href !== '/admin' && pathname.startsWith(item.href + '/')))
        .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

/** Display only a permission-filtered, fixed navigation label. Never expose a
 * raw route, record ID or query string as the workspace context. */
export function activeAdminContext(pathname: string, groups: readonly AdminNavGroup[]): { group: string; item: AdminNavItem } | undefined {
    const href = activeAdminHref(pathname, groups);
    for (const group of groups) {
        const item = group.items.find((candidate) => candidate.href === href);
        if (item) return { group: group.label, item };
    }
    return undefined;
}

/** A concise dashboard launchpad for the most frequent student/content work.
 * All entries come from the current permission-filtered menu. Fill unused
 * places with other accessible modules so narrower roles still have a useful
 * workspace, without hard-coded role assumptions or new data reads. */
const WORKSPACE_PRIORITIES = [
    '/admin/leads', '/admin/catalogue-quality', '/admin/counselling',
    '/admin/exams', '/admin/courses', '/admin/predictors',
    '/admin/articles', '/admin/reviews', '/admin/analytics',
] as const;

export function adminWorkspaceShortcuts(groups: readonly AdminNavGroup[]): (AdminNavItem & { group: string })[] {
    const items = groups.flatMap(group => group.items
        .filter(item => item.href !== '/admin')
        .map(item => ({ ...item, group: group.label })));
    const byHref = new Map(items.map(item => [item.href, item]));
    const ordered = [...new Set([...WORKSPACE_PRIORITIES, ...items.map(item => item.href)])];
    return ordered.flatMap(href => {
        const item = byHref.get(href);
        return item ? [item] : [];
    }).slice(0, 4);
}

const normalized = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function searchAdminNavigation(groups: readonly AdminNavGroup[], query: string): (AdminNavItem & { group: string })[] {
    const tokens = normalized(query).split(' ').filter(Boolean);
    return groups.flatMap((group) => group.items.map((item) => ({ ...item, group: group.label }))).filter((item) => {
        const haystack = normalized([item.label, item.group, item.href].join(' '));
        const compact = haystack.replace(/ /g, '');
        return tokens.every((token) => haystack.includes(token) || compact.includes(token));
    });
}
