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

const normalized = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function searchAdminNavigation(groups: readonly AdminNavGroup[], query: string): (AdminNavItem & { group: string })[] {
    const tokens = normalized(query).split(' ').filter(Boolean);
    return groups.flatMap((group) => group.items.map((item) => ({ ...item, group: group.label }))).filter((item) => {
        const haystack = normalized([item.label, item.group, item.href].join(' '));
        const compact = haystack.replace(/ /g, '');
        return tokens.every((token) => haystack.includes(token) || compact.includes(token));
    });
}
