'use client';

import { useEffect, useRef, useState } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { usePathname } from 'next/navigation';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Icon } from '@/components/ui/icon';
import type { NavNode } from '@/types/navigation';

function groupChildren(children: NavNode[]) {
    const groups = new Map<string, NavNode[]>();
    children.forEach((child) => {
        const key = child.columnGroup ?? '';
        groups.set(key, [...(groups.get(key) ?? []), child]);
    });
    return Array.from(groups.entries());
}

/** Desktop primary navigation with keyboard-accessible dropdowns and mega menus. */
export function DesktopNav({ items }: { items: NavNode[] }) {
    const pathname = usePathname();
    const [opened, setOpened] = useState<{ id: string; pathname: string } | null>(null);
    if (opened && opened.pathname !== pathname) setOpened(null);
    const openId = opened?.pathname === pathname ? opened.id : null;
    const [panelTop, setPanelTop] = useState(100);
    const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const navRef = useRef<HTMLElement>(null);


    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                const expanded = navRef.current?.querySelector<HTMLButtonElement>('button[aria-expanded="true"]');
                if (expanded && navRef.current?.contains(document.activeElement)) expanded.focus();
                setOpened(null);
            }
        };
        const onClickOutside = (e: MouseEvent) => {
            if (navRef.current && !navRef.current.contains(e.target as Node)) setOpened(null);
        };
        document.addEventListener('keydown', onKey);
        document.addEventListener('mousedown', onClickOutside);
        return () => {
            document.removeEventListener('keydown', onKey);
            document.removeEventListener('mousedown', onClickOutside);
            if (closeTimer.current) clearTimeout(closeTimer.current);
        };
    }, []);

    const scheduleClose = () => {
        if (closeTimer.current) clearTimeout(closeTimer.current);
        closeTimer.current = setTimeout(() => setOpened(null), 160);
    };
    const openItem = (id: string | null) => {
        const rect = navRef.current?.getBoundingClientRect();
        if (rect) setPanelTop(Math.ceil(rect.bottom));
        setOpened(id ? { id, pathname } : null);
    };
    const cancelClose = () => {
        if (closeTimer.current) clearTimeout(closeTimer.current);
    };

    const isActive = (node: NavNode) => {
        if (node.url === '/') return pathname === '/';
        if (node.url === '#') return false;
        return pathname === node.url || pathname.startsWith(`${node.url}/`);
    };

    return (
        <nav ref={navRef} aria-label="Primary" onBlur={(event) => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node)) setOpened(null); }} className="hidden min-w-0 items-center gap-0.5 xl:flex">
            {items.map((item, index) => {
                const hasChildren = item.children.length > 0;
                const open = openId === item.id;
                const active = isActive(item) || item.children.some((c) => isActive(c));

                return (
                    <div
                        key={item.id}
                        className="relative"
                        onMouseEnter={() => {
                            cancelClose();
                            if (hasChildren) openItem(item.id);
                            else openItem(null);
                        }}
                        onMouseLeave={scheduleClose}
                    >
                        {hasChildren ? (
                            <button
                                type="button"
                                aria-expanded={open}
                                aria-controls={open ? 'nav-menu-' + item.id : undefined}
                                onClick={() => openItem(open ? null : item.id)}
                                className={cn(
                                    'flex h-16 items-center gap-1 whitespace-nowrap px-2 text-[13px] font-semibold transition-colors 2xl:px-2.5 2xl:text-[13.5px]',
                                    active || open ? 'text-navy-700' : 'text-ink hover:text-navy-700',
                                )}
                            >
                                {item.label}
                                <ChevronDown
                                    className={cn('h-3.5 w-3.5 transition-transform duration-200', open && 'rotate-180')}
                                    aria-hidden
                                />
                                {active ? (
                                    <span className="absolute inset-x-2 bottom-0 h-[3px] rounded-t-full bg-navy-700" aria-hidden />
                                ) : null}
                            </button>
                        ) : (
                            <Link
                                href={item.url}
                                aria-current={pathname === item.url ? 'page' : undefined}
                                target={item.openInNewTab ? '_blank' : undefined}
                                rel={item.openInNewTab ? 'noopener noreferrer' : undefined}
                                className={cn(
                                    'relative flex h-16 items-center px-2 text-[13px] font-semibold transition-colors 2xl:px-2.5 2xl:text-[13.5px]',
                                    active ? 'text-navy-700' : 'text-ink hover:text-navy-700',
                                )}
                            >
                                {item.label}
                                {active ? (
                                    <span className="absolute inset-x-2 bottom-0 h-[3px] rounded-t-full bg-navy-700" aria-hidden />
                                ) : null}
                            </Link>
                        )}

                        {hasChildren && open ? (
                            item.itemType === 'mega' ? (
                                <MegaPanel item={item} top={panelTop} onNavigate={() => setOpened(null)} />
                            ) : (
                                <DropdownPanel item={item} alignRight={index >= items.length - 2} onNavigate={() => setOpened(null)} />
                            )
                        ) : null}
                    </div>
                );
            })}
        </nav>
    );
}

function DropdownPanel({ item, alignRight, onNavigate }: { item: NavNode; alignRight: boolean; onNavigate: () => void }) {
    return (
        <div
            role="group"
            aria-label={item.label}
            id={'nav-menu-' + item.id}
            className={cn('absolute top-full z-50 max-h-[calc(100dvh-128px)] w-[288px] overflow-y-auto overscroll-contain rounded-[20px] border border-line bg-white p-2 shadow-pop', alignRight ? 'right-0' : 'left-0')}
        >
            {item.children.map((child) => (
                <Link
                    key={child.id}
                    href={child.url}
                    data-nav-link
                    onClick={onNavigate}
                    target={child.openInNewTab ? '_blank' : undefined}
                    rel={child.openInNewTab ? 'noopener noreferrer' : undefined}
                    className={cn(
                        'flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-navy-50/70 hover:text-navy-700',
                        child.isFeatured && 'text-navy-700',
                    )}
                >
                    {child.icon ? <Icon name={child.icon} className="h-4 w-4 text-navy-600" /> : null}
                    <span className="min-w-0 flex-1 break-words">{child.label}</span>
                    {child.isNew ? (
                        <span className="rounded-pill bg-orange-50 px-1.5 py-0.5 text-[9.5px] font-bold uppercase text-orange-700">
                            New
                        </span>
                    ) : null}
                </Link>
            ))}
        </div>
    );
}

function MegaPanel({ item, top, onNavigate }: { item: NavNode; top: number; onNavigate: () => void }) {
    const groups = groupChildren(item.children);

    return (
        <div
            role="group"
            aria-label={item.label}
            id={'nav-menu-' + item.id}
            className="fixed left-1/2 z-50 w-[min(1080px,calc(100vw-48px))] -translate-x-1/2 overflow-y-auto overscroll-contain rounded-[24px] border border-line bg-white p-5 shadow-pop"
            style={{ top, maxHeight: 'calc(100dvh - ' + (top + 12) + 'px)' }}
        >
            <div
                className={cn(
                    'grid gap-x-6 gap-y-4',
                    groups.length >= 4 ? 'grid-cols-4' : groups.length === 3 ? 'grid-cols-3' : 'grid-cols-2',
                )}
            >
                {groups.map(([groupName, children]) => (
                    <div key={groupName || 'default'}>
                        {groupName ? (
                            <p className="mb-2 text-[10.5px] font-bold uppercase tracking-wider text-ink-soft">
                                {groupName}
                            </p>
                        ) : null}
                        <ul className="space-y-0.5">
                            {children.map((child) => (
                                <li key={child.id}>
                                    <Link
                                        href={child.url}
                                        data-nav-link
                                        onClick={onNavigate}
                                        target={child.openInNewTab ? '_blank' : undefined}
                                        rel={child.openInNewTab ? 'noopener noreferrer' : undefined}
                                        className="group flex min-h-11 items-start gap-2.5 rounded-xl px-2.5 py-2.5 transition-colors hover:bg-navy-50/70"
                                    >
                                        {child.icon ? (
                                            <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-navy-50 text-navy-700 group-hover:bg-white">
                                                <Icon name={child.icon} className="h-3.5 w-3.5" />
                                            </span>
                                        ) : null}
                                        <span className="min-w-0">
                                            <span className="flex items-center gap-1.5">
                                                <span className="break-words text-sm font-semibold leading-snug text-ink group-hover:text-navy-700">
                                                    {child.label}
                                                </span>
                                                {child.isNew ? (
                                                    <span className="rounded-pill bg-orange-50 px-1.5 text-[9px] font-bold uppercase text-orange-700">
                                                        New
                                                    </span>
                                                ) : null}
                                            </span>
                                            {child.description ? (
                                                <span className="mt-1 block break-words text-xs leading-snug text-ink-soft">
                                                    {child.description}
                                                </span>
                                            ) : null}
                                        </span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                ))}
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
                <p className="text-[11.5px] text-ink-soft">
                    Not sure what to pick? Our counsellors help you shortlist for free.
                </p>
                <Link
                    href="/book-counselling"
                    onClick={onNavigate}
                    className="text-[12px] font-bold text-orange hover:underline"
                >
                    Book Free Counselling →
                </Link>
            </div>
        </div>
    );
}
