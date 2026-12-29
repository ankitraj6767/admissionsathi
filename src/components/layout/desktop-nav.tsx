'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { usePathname } from 'next/navigation';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { NavNode } from '@/types/navigation';
import { groupNavChildren, isActiveNavSection, isCurrentNavPage, navBranchItems, navigationHref } from './navigation-presentation';
import { NavBranch } from './nav-branch';

export function DesktopNav({ items }: { items: NavNode[] }) {
    const pathname = usePathname();
    return <DesktopNavForLocation key={pathname} pathname={pathname} items={items} />;
}

function DesktopNavForLocation({ items, pathname }: { items: NavNode[]; pathname: string }) {
    const [opened, setOpened] = useState<{ id: string; mode: 'hover' | 'explicit' } | null>(null);
    const [position, setPosition] = useState({ top: 80, left: 12, width: 288, maxHeight: 400 });
    const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const navRef = useRef<HTMLElement>(null);
    const focusOnOpen = useRef<'first' | 'last' | null>(null);
    const openId = opened?.id;
    const triggerFor = useCallback((id: string) =>
        Array.from(navRef.current?.querySelectorAll<HTMLButtonElement>('button[data-nav-trigger]') ?? []).find((button) => button.dataset.navTrigger === id), []);
    const measure = useCallback((id: string) => {
        const nav = navRef.current;
        const trigger = triggerFor(id);
        if (!nav || !trigger) return;
        const width = Math.min(288, window.innerWidth - 24);
        const top = Math.min(Math.max(8, Math.ceil(nav.getBoundingClientRect().bottom)), Math.max(8, window.innerHeight - 80));
        const left = Math.max(12, Math.min(Math.floor(trigger.getBoundingClientRect().left), window.innerWidth - width - 12));
        setPosition({ top, left, width, maxHeight: Math.max(40, window.innerHeight - top - 12) });
    }, [triggerFor]);
    const cancelClose = useCallback(() => {
        if (closeTimer.current) clearTimeout(closeTimer.current);
        closeTimer.current = null;
    }, []);
    const close = useCallback((restore = false) => {
        cancelClose();
        if (restore && openId) triggerFor(openId)?.focus();
        setOpened(null);
    }, [cancelClose, openId, triggerFor]);

    const show = (item: NavNode, mode: 'hover' | 'explicit', focus?: 'first' | 'last') => {
        cancelClose();
        if (focus) focusOnOpen.current = focus;
        measure(item.id);
        if (focus && openId === item.id) {
            const links = navRef.current?.querySelectorAll<HTMLElement>('[data-nav-panel] [data-nav-link]');
            const link = focus === 'first' ? links?.[0] : links?.[links.length - 1];
            if (link) { focusOnOpen.current = null; link.focus(); }
        }
        setOpened({ id: item.id, mode });
    };

    useEffect(() => {
        if (!openId || !focusOnOpen.current) return;
        const links = navRef.current?.querySelectorAll<HTMLElement>('[data-nav-panel] [data-nav-link]');
        const link = focusOnOpen.current === 'first' ? links?.[0] : links?.[links.length - 1];
        focusOnOpen.current = null;
        link?.focus();
    }, [openId]);

    useEffect(() => {
        if (!openId) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            const inNavigation = navRef.current?.contains(document.activeElement);
            if (inNavigation) event.preventDefault();
            close(Boolean(inNavigation));
        };
        const outside = (event: PointerEvent | MouseEvent) => {
            if (event.target instanceof Node && !navRef.current?.contains(event.target)) close();
        };
        const reposition = () => measure(openId);
        const desktop = window.matchMedia?.('(min-width: 1280px)');
        const onBreakpoint = (event: MediaQueryListEvent) => { if (!event.matches) close(); };
        document.addEventListener('keydown', onKey);
        document.addEventListener('pointerdown', outside);
        document.addEventListener('mousedown', outside);
        window.addEventListener('resize', reposition);
        window.addEventListener('scroll', reposition, { passive: true });
        desktop?.addEventListener?.('change', onBreakpoint);
        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(reposition);
        if (navRef.current) observer?.observe(navRef.current);
        return () => {
            document.removeEventListener('keydown', onKey);
            document.removeEventListener('pointerdown', outside);
            document.removeEventListener('mousedown', outside);
            window.removeEventListener('resize', reposition);
            window.removeEventListener('scroll', reposition);
            desktop?.removeEventListener?.('change', onBreakpoint);
            observer?.disconnect();
            cancelClose();
        };
    }, [openId, close, measure, cancelClose]);

    const scheduleHoverClose = () => {
        cancelClose();
        closeTimer.current = setTimeout(() => {
            const panel = navRef.current?.querySelector('[data-nav-panel]');
            if (panel?.contains(document.activeElement)) return;
            setOpened((previous) => previous?.mode === 'hover' ? null : previous);
        }, 180);
    };

    return (
        <nav ref={navRef} aria-label="Primary"
            onBlur={(event) => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node)) close(); }}
            className="hidden w-max flex-nowrap items-center justify-center gap-0.5 xl:flex">
            {items.map((item) => {
                const hasChildren = item.children.length > 0;
                const open = openId === item.id;
                const active = isActiveNavSection(item, pathname);
                const href = navigationHref(item);
                const panelId = 'nav-menu-' + item.id;
                const navigate = (event: React.MouseEvent<HTMLAnchorElement>) => {
                    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.currentTarget.target === '_blank') return;
                    close(true);
                };
                return (
                    <div key={item.id} className="relative shrink-0"
                        onPointerEnter={(event) => {
                            if (event.pointerType !== 'mouse') return;
                            cancelClose();
                            // Pointer movement must not disrupt a keyboard user inside a disclosure.
                            const activePanel = navRef.current?.querySelector('[data-nav-panel]');
                            if (activePanel?.contains(document.activeElement)) return;
                            if (hasChildren && openId !== item.id) show(item, 'hover');
                            else if (!hasChildren && opened?.mode === 'hover') close();
                        }}
                        onPointerLeave={(event) => { if (event.pointerType === 'mouse') scheduleHoverClose(); }}
                        onBlur={(event) => {
                            if (open && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node)) close();
                        }}>
                        {hasChildren ? <button type="button" data-nav-trigger={item.id}
                            aria-expanded={open} aria-controls={open ? panelId : undefined}
                            onClick={() => {
                                // A hover-open panel is pinned by its first click; a second click closes.
                                if (open && opened?.mode === 'explicit') close();
                                else show(item, 'explicit');
                            }}
                            onKeyDown={(event) => {
                                if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                                    event.preventDefault();
                                    show(item, 'explicit', event.key === 'ArrowDown' ? 'first' : 'last');
                                }
                            }}
                            className={cn('relative flex min-h-16 items-center gap-1 whitespace-nowrap px-1.5 py-2 text-[13px] font-semibold leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-navy-600 2xl:px-2 2xl:text-[13.5px]',
                                active || open ? 'text-navy-700 bg-navy-50/70' : 'text-ink hover:bg-navy-50/50 hover:text-navy-700')}>
                            <span className="whitespace-nowrap">{item.label}</span>
                            <ChevronDown className={cn('h-3.5 w-3.5 shrink-0 transition-transform', open && 'rotate-180')} aria-hidden />
                            {active && <span className="absolute inset-x-2 bottom-0 h-[3px] rounded-t-full bg-navy-700" aria-hidden />}
                        </button> : href ? <Link href={href} aria-current={isCurrentNavPage(item, pathname) ? 'page' : undefined}
                            target={item.openInNewTab ? '_blank' : undefined} rel={item.openInNewTab ? 'noopener noreferrer' : undefined}
                            className={cn('relative flex min-h-16 items-center whitespace-nowrap px-1.5 py-2 text-[13px] font-semibold leading-tight focus-visible:outline-2 focus-visible:outline-navy-600 2xl:px-2',
                                active ? 'text-navy-700 bg-navy-50/70' : 'text-ink hover:bg-navy-50/50 hover:text-navy-700')}>
                            {item.label}
                            {active && <span className="absolute inset-x-2 bottom-0 h-[3px] rounded-t-full bg-navy-700" aria-hidden />}
                        </Link> : <span className="flex min-h-16 items-center whitespace-nowrap px-2 text-xs font-semibold text-ink-soft">{item.label}</span>}

                        {hasChildren && open && (
                            <div id={panelId} role="group" aria-label={item.label} data-nav-panel
                                onPointerEnter={cancelClose}
                                className={cn('fixed z-50 min-w-0 max-w-[calc(100vw-24px)] overflow-y-auto overscroll-contain rounded-[20px] border border-line bg-white shadow-pop',
                                    item.itemType === 'mega' ? 'left-1/2 w-[min(1080px,calc(100vw-24px))] -translate-x-1/2 p-4' : 'p-2')}
                                style={{ top: position.top, maxHeight: position.maxHeight, ...(item.itemType === 'mega' ? {} : { left: position.left, width: position.width }) }}>
                                {item.itemType === 'mega' ? <>
                                    <div className="mb-3 flex items-center justify-between gap-3 border-b border-line pb-3">
                                        <div className="min-w-0">
                                            <p className="text-[11px] font-bold uppercase tracking-[0.13em] text-navy-600">Explore</p>
                                            <p className="break-words font-display text-lg font-extrabold text-ink">{item.label}</p>
                                        </div>
                                        <span className="hidden shrink-0 rounded-full bg-navy-50 px-3 py-1.5 text-xs font-semibold text-navy-700 sm:inline">Choose a destination</span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-4">
                                    {groupNavChildren(navBranchItems(item)).map(({ label: group, items: children }) => (
                                        <div key={group || 'default'} className="min-w-0 rounded-xl border border-line bg-muted/35 p-2.5">
                                            {group && <p className="mb-1.5 break-words px-2 pt-1 text-[11px] font-bold uppercase tracking-wider text-navy-700">{group}</p>}
                                            <NavBranch items={children} pathname={pathname} onNavigate={navigate} />
                                        </div>
                                    ))}
                                </div></> : groupNavChildren(navBranchItems(item)).map(({ label, items: children }) => (
                                    <div key={label || 'default'} className="min-w-0">
                                        {label && <p className="border-t border-line px-3 pb-1 pt-3 text-xs font-bold uppercase tracking-wide text-ink-soft">{label}</p>}
                                        <NavBranch items={children} pathname={pathname} onNavigate={navigate} />
                                    </div>
                                ))}
                                {item.itemType === 'mega' && <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                                    <p className="text-xs text-ink-soft">Need help comparing your options?</p>
                                    <Link href="/book-counselling" data-nav-link onClick={navigate}
                                        className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Request counselling →</Link>
                                </div>}
                            </div>
                        )}
                    </div>
                );
            })}
        </nav>
    );
}
