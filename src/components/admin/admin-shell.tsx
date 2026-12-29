'use client';

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { usePathname } from 'next/navigation';
import { Menu, LogOut } from 'lucide-react';
import { Icon } from '@/components/ui/icon';
import { signOutAction } from '@/actions/auth.actions';
import { cn, initials } from '@/lib/utils';
import { activeAdminContext, visibleAdminNavigation } from '@/lib/admin/navigation';
import type { BrandingConfig } from '@/lib/branding';
import { AdminNavigation, type AdminDeferred, type AdminNavBadges } from './admin-navigation';
import { AdminPageLauncher } from './admin-page-launcher';
import { AdminDialog } from './admin-dialog';
import { AdminRouteLink } from './admin-route-link';

export interface AdminShellProps {
    actor: { name: string; roles: string[]; permissions: string[] };
    badges: AdminDeferred<AdminNavBadges | null>;
    branding: AdminDeferred<BrandingConfig>;
    children: React.ReactNode;
}

const SIDEBAR_PREFERENCE_EVENT = 'admissionsathi-admin-sidebar-preference';
let fallbackCollapsed = false;
function getSidebarPreference(): boolean {
    try {
        const value = window.localStorage.getItem('as_admin_sidebar');
        return value === null ? fallbackCollapsed : value === 'collapsed';
    } catch { return fallbackCollapsed; }
}
function subscribeSidebarPreference(listener: () => void) {
    window.addEventListener('storage', listener);
    window.addEventListener(SIDEBAR_PREFERENCE_EVENT, listener);
    return () => {
        window.removeEventListener('storage', listener);
        window.removeEventListener(SIDEBAR_PREFERENCE_EVENT, listener);
    };
}
const serverSidebarPreference = () => false;

export function AdminShell({ actor, badges, branding, children }: AdminShellProps) {
    const pathname = usePathname() ?? '/admin';
    const collapsed = useSyncExternalStore(subscribeSidebarPreference, getSidebarPreference, serverSidebarPreference);
    const [mobilePath, setMobilePath] = useState<string | null>(null);
    const [launcherPath, setLauncherPath] = useState<string | null>(null);
    const mobileOpen = mobilePath === pathname;
    const launcherOpen = launcherPath === pathname;
    // The live server supplies permissions. Memoize only this presentation
    // derivation for the current actor; a changed permission array immediately
    // re-filters the navigation and never changes server-side authorization.
    const groups = useMemo(() => visibleAdminNavigation(actor.permissions), [actor.permissions]);
    const context = useMemo(() => activeAdminContext(pathname, groups), [pathname, groups]);
    const closeMobile = useCallback(() => setMobilePath(null), []);
    const closeLauncher = useCallback(() => setLauncherPath(null), []);
    const openLauncher = useCallback(() => {
        setMobilePath(null);
        setLauncherPath(pathname);
    }, [pathname]);

    useEffect(() => {
        const onShortcut = (event: KeyboardEvent) => {
            if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k' || event.altKey) return;
            if (document.querySelector('[aria-modal="true"]:not([data-admin-dialog])')) return;
            const target = event.target;
            if (target instanceof HTMLElement && (target.isContentEditable || target.closest('textarea, input, [contenteditable="true"]'))) return;
            event.preventDefault();
            openLauncher();
        };
        document.addEventListener('keydown', onShortcut);
        const desktop = window.matchMedia?.('(min-width: 1024px)');
        const onDesktop = (event: MediaQueryListEvent) => { if (event.matches) closeMobile(); };
        desktop?.addEventListener?.('change', onDesktop);
        return () => {
            document.removeEventListener('keydown', onShortcut);
            desktop?.removeEventListener?.('change', onDesktop);
        };
    }, [openLauncher, closeMobile]);

    const toggleCollapsed = () => {
        const next = !collapsed;
        fallbackCollapsed = next;
        try { window.localStorage.setItem('as_admin_sidebar', next ? 'collapsed' : 'expanded'); } catch { /* Optional preference. */ }
        window.dispatchEvent(new Event(SIDEBAR_PREFERENCE_EVENT));
    };

    return (
        <div className="min-h-dvh bg-page">
            <a href="#admin-main" className="sr-only z-[80] rounded-xl bg-white px-4 py-3 font-bold text-navy focus:not-sr-only focus:absolute focus:left-3 focus:top-3">Skip to admin content</a>
            <aside className={cn('fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-navy-700 bg-navy-800 lg:flex', collapsed ? 'w-[64px]' : 'w-[250px]')}>
                <AdminNavigation groups={groups} pathname={pathname} branding={branding} badges={badges} compact={collapsed} onToggleCompact={toggleCollapsed} />
            </aside>

            {mobileOpen ? <AdminDialog id="admin-mobile-navigation" title="Admin menu" onClose={closeMobile} drawer>
                <AdminNavigation groups={groups} pathname={pathname} branding={branding} badges={badges} onNavigate={closeMobile} />
            </AdminDialog> : null}
            {launcherOpen ? <AdminPageLauncher groups={groups} onClose={closeLauncher} /> : null}

            <div className={cn('flex min-h-dvh min-w-0 flex-col', collapsed ? 'lg:pl-[64px]' : 'lg:pl-[250px]')}>
                <header className="sticky top-0 z-30 border-b border-line bg-white">
                    <div className="flex min-h-14 min-w-0 items-center gap-2 px-3 md:px-5">
                        <button type="button" onClick={() => setMobilePath(pathname)} aria-label="Open admin menu" aria-expanded={mobileOpen} aria-haspopup="dialog"
                            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line focus-visible:outline-2 focus-visible:outline-navy-500 lg:hidden">
                            <Menu className="h-5 w-5" aria-hidden />
                        </button>
                        <button type="button" onClick={openLauncher} aria-label="Find an admin page" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K"
                            className="inline-flex h-11 min-w-11 shrink-0 lg:h-10 items-center justify-center gap-2 rounded-xl border border-line bg-page px-2.5 text-xs font-semibold text-ink-soft hover:border-navy-300 focus-visible:outline-2 focus-visible:outline-navy-500 sm:min-w-[150px] sm:justify-start">
                            <Icon name="Search" className="h-4 w-4" />
                            <span className="hidden sm:inline">Find an admin page</span>
                            <kbd className="hidden rounded border border-line bg-white px-1 py-0.5 text-[10px] xl:inline">Ctrl K</kbd>
                        </button>

                        <div className="hidden min-w-0 max-w-[220px] flex-1 border-l border-line pl-3 sm:block" role="group" aria-label="Current workspace section">
                            <span className="block truncate text-[10px] font-semibold uppercase tracking-wide text-ink-soft">{context?.group ?? 'Workspace'}</span>
                            <span className="block truncate text-xs font-bold leading-tight text-navy-800">{context?.item.label ?? 'Admin workspace'}</span>
                        </div>

                        {actor.permissions.includes('analytics.view') ? <form action="/admin/search" className="hidden min-w-0 max-w-xs flex-1 xl:block">
                            <label htmlFor="admin-student-search" className="sr-only">Test student search</label>
                            <div className="relative">
                                <Icon name="Search" className="pointer-events-none absolute left-3 top-3 h-3.5 w-3.5 text-ink-soft" />
                                <input id="admin-student-search" name="q" placeholder="Test student search…" className="h-9 w-full rounded-xl border border-line bg-white pl-9 pr-2 text-xs outline-none focus:border-navy-300" />
                            </div>
                        </form> : null}

                        <div className="ml-auto flex min-w-0 items-center gap-1.5 sm:gap-2">
                            <Link href="/" target="_blank" rel="noopener noreferrer" aria-label="View public website" title="View public website"
                                className="inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 lg:h-10 lg:min-w-0 rounded-xl border border-line px-2.5 text-xs font-semibold text-ink hover:border-navy-300 focus-visible:outline-2 focus-visible:outline-navy-500">
                                <Icon name="ExternalLink" className="h-4 w-4" /><span className="hidden md:inline">View site</span>
                            </Link>
                            {actor.permissions.includes('notification.manage') ? <AdminRouteLink href="/admin/notifications" aria-label="Notifications"
                                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line text-ink-soft lg:h-10 lg:w-10 hover:text-navy-700 focus-visible:outline-2 focus-visible:outline-navy-500">
                                <Icon name="BellRing" className="h-4 w-4" />
                            </AdminRouteLink> : null}
                            <div className="flex min-w-0 items-center gap-1 rounded-xl border border-line sm:gap-2 sm:p-1 sm:px-2">
                                <span title={actor.name} aria-hidden="true" className="hidden h-7 w-7 shrink-0 place-items-center rounded-full bg-navy text-[10px] font-bold text-white min-[380px]:grid">{initials(actor.name)}</span>
                                <span className="hidden min-w-0 leading-tight xl:block">
                                    <span className="block max-w-[120px] truncate text-xs font-bold text-ink">{actor.name}</span>
                                    <span className="block max-w-[120px] truncate text-[10px] capitalize text-ink-soft">{actor.roles.join(', ').replace(/_/g, ' ')}</span>
                                </span>
                                <form action={signOutAction}>
                                    <button type="submit" aria-label="Sign out" title="Sign out" className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink-soft lg:h-8 lg:w-8 hover:bg-red-50 hover:text-red-alert focus-visible:outline-2 focus-visible:outline-navy-500">
                                        <LogOut className="h-4 w-4" aria-hidden />
                                    </button>
                                </form>
                            </div>
                        </div>
                    </div>
                    <div className="flex min-h-7 min-w-0 items-center gap-2 border-t border-line/70 bg-page/50 px-3 py-1 sm:hidden" role="group" aria-label="Current workspace section">
                        <span className="shrink-0 text-[10px] font-semibold text-ink-soft">{context?.group ?? 'Workspace'}</span>
                        <Icon name="ChevronRight" className="h-3 w-3 shrink-0 text-ink-soft" />
                        <span className="min-w-0 truncate text-xs font-bold text-navy-800">{context?.item.label ?? 'Admin workspace'}</span>
                    </div>
                </header>
                <main id="admin-main" tabIndex={-1} className="min-w-0 flex-1 px-3 py-4 outline-none md:px-5 md:py-5 xl:px-7">{children}</main>
            </div>
        </div>
    );
}
