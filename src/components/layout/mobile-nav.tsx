'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { ChevronDown, Menu, Phone, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Icon } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { Portal } from '@/components/ui/portal';
import { BrandLogo } from './brand-logo';
import type { NavNode } from '@/types/navigation';
import type { BrandingConfig } from '@/lib/branding';
import { publicPhoneContact } from '@/lib/public-settings';
import { flushFirstParty } from '@/lib/analytics/client';
import { groupNavChildren, isActiveNavSection, isCurrentNavPage, navBranchItems, navigationHref, mobileQuickDestinations } from './navigation-presentation';
import { NavBranch } from './nav-branch';
import { headerOverlayAlreadyOpen, useHeaderOverlayFocus } from './header-overlay-focus';
import { HEADER_ACCOUNT_LINKS } from './header-account-links';

/** Purpose-based disclosures keep the expanded drawer compact and preserve
 * the CMS's exact link URLs and labels; active groups reopen automatically. */
function MobileNavGroups({ item, pathname, onNavigate }: {
    item: NavNode; pathname: string; onNavigate: (event: React.MouseEvent<HTMLAnchorElement>) => void;
}) {
    const groups = groupNavChildren(navBranchItems(item));
    const groupId = useId();
    const [expanded, setExpanded] = useState<string | null>(() => groups.find((group) => group.items.some((child) => isActiveNavSection(child, pathname)))?.label ?? groups[0]?.label ?? null);
    if (groups.length <= 1) return <NavBranch items={navBranchItems(item)} pathname={pathname} onNavigate={onNavigate} mode="mobile" />;
    return <div className="space-y-1">
        {groups.map(({ label, items }, index) => {
            const open = expanded === label;
            const id = groupId + '-' + index;
            const active = items.some((child) => isActiveNavSection(child, pathname));
            return <div key={label} className="min-w-0">
                <button type="button" aria-expanded={open} aria-controls={open ? id : undefined}
                    className={cn('flex min-h-11 w-full min-w-0 items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-xs font-bold focus-visible:outline-2 focus-visible:outline-navy-600',
                        active ? 'bg-navy-50 text-navy-800' : 'bg-muted/40 text-ink-soft hover:bg-navy-50')}
                    onClick={() => setExpanded(open ? null : label)}>
                    <span className="min-w-0 break-words">{label || 'Explore'} <span className="font-normal">({items.length})</span></span>
                    <ChevronDown className={cn('h-4 w-4 shrink-0', open && 'rotate-180')} aria-hidden />
                </button>
                {open && <div id={id} className="mt-1"><NavBranch items={items} pathname={pathname} onNavigate={onNavigate} mode="mobile" /></div>}
            </div>;
        })}
    </div>;
}

interface MobileNavProps {
    desktopFallback?: boolean;
    items: NavNode[];
    phone?: string;
    isAuthenticated: boolean;
    isStaff: boolean;
    isSessionLoading: boolean;
    branding: BrandingConfig;
}

export function MobileNav(props: MobileNavProps) {
    const pathname = usePathname();
    // Reset actual drawer state on navigation, rather than hiding a stale path
    // token that would reopen the drawer if history returns to that page.
    return <MobileNavForLocation key={pathname} {...props} pathname={pathname} />;
}

function MobileNavForLocation({ items, phone, isAuthenticated, isStaff, isSessionLoading, branding, pathname, desktopFallback = false }: MobileNavProps & { pathname: string }) {
    const [open, setOpen] = useState(false);
    const [expanded, setExpanded] = useState<string | null>(null);
    const [panel, setPanel] = useState<HTMLDivElement | null>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const menuId = useId();
    const close = useCallback(() => setOpen(false), []);
    const contactPhone = publicPhoneContact(phone);
    const quickDestinations = mobileQuickDestinations(items);
    useHeaderOverlayFocus(panel, triggerRef, '[data-drawer-close]', close);

    useEffect(() => {
        if (!open) return;
        const media = window.matchMedia?.('(min-width: 1280px)');
        const closeForDesktop = (event: MediaQueryListEvent) => { if (event.matches && !desktopFallback) close(); };
        media?.addEventListener?.('change', closeForDesktop);
        return () => media?.removeEventListener?.('change', closeForDesktop);
    }, [open, close, desktopFallback]);

    const openMenu = () => {
        if (headerOverlayAlreadyOpen()) return;
        const active = items.find((item) => item.children.length > 0 && isActiveNavSection(item, pathname));
        setExpanded(active?.id ?? null);
        setOpen(true);
    };
    const navigate = (event: React.MouseEvent<HTMLAnchorElement>) => {
        if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && event.currentTarget.target !== '_blank') close();
    };

    return (
        <>
            <button type="button" ref={triggerRef} onClick={openMenu} aria-label="Open menu" data-header-drawer-trigger
                aria-controls={open ? menuId : undefined} aria-expanded={open} data-header-overlay-open={open} aria-haspopup="dialog"
                className={cn("inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line bg-white text-navy-700 transition-colors hover:border-navy-200 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-600", !desktopFallback && "xl:hidden")}>
                <Menu className="h-5 w-5" aria-hidden />
            </button>

            {open ? <Portal>
                <div data-header-overlay className={cn("fixed inset-0 z-[70]", !desktopFallback && "xl:hidden")}>
                    <button type="button" aria-hidden="true" tabIndex={-1} onClick={close}
                        className="absolute inset-0 bg-navy-900/50" />
                    <div ref={setPanel} id={menuId} role="dialog" aria-modal="true" aria-label="Site menu" tabIndex={-1}
                        className="absolute right-0 top-0 flex h-dvh w-full min-w-0 max-w-[400px] flex-col overflow-hidden bg-white pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] shadow-pop outline-none sm:w-[92vw] motion-safe:animate-[slideInRight_.24s_var(--ease-premium)]">
                        <div className="flex min-w-0 shrink-0 items-center justify-between gap-2 border-b border-line px-3 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-4">
                            <BrandLogo compact showTagline={false} branding={branding} onNavigate={navigate} />
                            <button type="button" onClick={close} aria-label="Close menu" data-drawer-close
                                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-line text-ink focus-visible:outline-2 focus-visible:outline-navy-600">
                                <X className="h-5 w-5" aria-hidden />
                            </button>
                        </div>

                        <nav aria-label="Mobile" className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 sm:px-4">
                            {quickDestinations.length > 0 && (
                                <section aria-label="Quick discovery" className="mb-4 rounded-2xl border border-navy-100 bg-navy-50/65 p-3">
                                    <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.13em] text-navy-700">Quick discovery</p>
                                    <ul className="grid grid-cols-2 gap-2">
                                        {quickDestinations.map(({ href, icon, node }) => (
                                            <li key={href} className="min-w-0">
                                                <Link href={href} onClick={navigate} data-mobile-quick-link
                                                    target={node.openInNewTab ? '_blank' : undefined}
                                                    rel={node.openInNewTab ? 'noopener noreferrer' : undefined}
                                                    aria-current={isCurrentNavPage(node, pathname) ? 'page' : undefined}
                                                    className={cn('flex min-h-12 min-w-0 items-center gap-2 rounded-xl border px-2.5 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-navy-600',
                                                        isCurrentNavPage(node, pathname) ? 'border-navy-300 bg-white text-navy-800' : 'border-white bg-white text-ink hover:border-navy-200 hover:text-navy-700')}>
                                                    <Icon name={icon} className="h-4 w-4 shrink-0 text-navy-600" />
                                                    <span className="min-w-0 break-words [overflow-wrap:anywhere]">{node.label}</span>
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                </section>
                            )}
                            <p className="mb-2 px-3 text-[11px] font-bold uppercase tracking-[0.13em] text-ink-soft">Explore all topics</p>
                            <ul className="space-y-1">
                                {items.map((item) => {
                                    const hasChildren = item.children.length > 0;
                                    const isOpen = expanded === item.id;
                                    const active = isActiveNavSection(item, pathname);
                                    const href = navigationHref(item);
                                    const panelId = menuId + '-' + item.id;
                                    return <li key={item.id} className="min-w-0">
                                        {hasChildren ? <>
                                            <button type="button" onClick={() => setExpanded(isOpen ? null : item.id)} aria-expanded={isOpen} aria-controls={isOpen ? panelId : undefined}
                                                className={cn('flex min-h-12 w-full min-w-0 items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold focus-visible:outline-2 focus-visible:outline-navy-600',
                                                    active ? 'bg-navy-50 text-navy-800 ring-1 ring-navy-100' : 'text-ink hover:bg-muted')}>
                                                <span className="min-w-0 break-words [overflow-wrap:anywhere]">{item.label}</span>
                                                <ChevronDown className={cn('h-4 w-4 shrink-0 text-ink-soft transition-transform', isOpen && 'rotate-180')} aria-hidden />
                                            </button>
                                            {isOpen && <div id={panelId} className="mb-1 ml-2 min-w-0 border-l border-line pl-2">
                                                <MobileNavGroups item={item} pathname={pathname} onNavigate={navigate} />
                                            </div>}
                                        </> : href ? <Link href={href} onClick={navigate} target={item.openInNewTab ? '_blank' : undefined}
                                            rel={item.openInNewTab ? 'noopener noreferrer' : undefined}
                                            aria-current={isCurrentNavPage(item, pathname) ? 'page' : undefined}
                                            className={cn('flex min-h-12 min-w-0 items-center break-words rounded-xl px-3 py-2 text-sm font-semibold [overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:outline-navy-600',
                                                active ? 'bg-navy-50 text-navy-800' : 'text-ink hover:bg-muted')}>
                                            {item.label}
                                        </Link> : <span className="block break-words px-3 py-2 text-xs font-bold text-ink-soft">{item.label}</span>}
                                    </li>;
                                })}
                            </ul>

                            <div className="mt-4 min-w-0 space-y-2 border-t border-line pt-4">
                                <Button asChild variant="primary" full size="md"><Link href="/book-counselling" onClick={navigate}>Book Free Counselling</Link></Button>
                                {isStaff && <Button asChild variant="navy" full size="md"><Link href="/admin" onClick={navigate}>
                                    <Icon name="Shield" className="h-4 w-4" /> Admin Dashboard
                                </Link></Button>}
                                {isSessionLoading ? <div role="status" className="flex min-h-11 items-center justify-center rounded-xl border border-line text-xs text-ink-soft">Checking account…</div>
                                : isAuthenticated ? <>
                                    <p className="px-3 pt-2 text-xs font-bold uppercase tracking-wide text-ink-soft">Your account</p>
                                    {HEADER_ACCOUNT_LINKS.map((link) => <Link key={link.url} href={link.url} onClick={navigate}
                                        aria-current={pathname === link.url ? 'page' : undefined}
                                        className={cn('flex min-h-11 min-w-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-navy-600',
                                            pathname === link.url ? 'bg-navy-50 text-navy-800' : 'text-ink hover:bg-muted')}>
                                        <Icon name={link.icon} className="h-4 w-4 shrink-0" />
                                        <span className="min-w-0 break-words">{isStaff && link.url === '/dashboard' ? 'User Dashboard' : link.label}</span>
                                    </Link>)}
                                    <button type="button" onClick={() => { close(); flushFirstParty(); void signOut({ redirectTo: '/' }); }}
                                        className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-sm font-bold text-red-alert hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-alert">
                                        <Icon name="LogOut" className="h-4 w-4" /> Sign out
                                    </button>
                                </> : <Button asChild variant="outline" full size="md"><Link href="/login" onClick={navigate}>Login / Sign up</Link></Button>}
                                {contactPhone && <a href={contactPhone.href}
                                    className="flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl bg-green-50 p-2 text-sm font-bold text-green">
                                    <Phone className="h-4 w-4 shrink-0" aria-hidden /><span className="min-w-0 break-words">{contactPhone.display}</span>
                                </a>}
                            </div>
                        </nav>
                    </div>
                </div>
            </Portal> : null}
        </>
    );
}
