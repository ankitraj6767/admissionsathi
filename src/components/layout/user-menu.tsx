'use client';

import { flushFirstParty } from '@/lib/analytics/client';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { signOut } from 'next-auth/react';
import { usePathname } from 'next/navigation';
import { ChevronDown, LogOut, User } from 'lucide-react';
import { cn, initials } from '@/lib/utils';
import { Icon } from '@/components/ui/icon';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { HEADER_ACCOUNT_LINKS } from './header-account-links';

export interface UserMenuActor {
    name: string;
    email: string;
    image?: string | null;
    isStaff: boolean;
}

export function UserMenu(props: { actor: UserMenuActor | null; isLoading?: boolean }) {
    const pathname = usePathname();
    return <UserMenuForLocation key={pathname + ':' + (props.actor?.email ?? '')} pathname={pathname} {...props} />;
}

function UserMenuForLocation({ actor, isLoading = false, pathname }: { actor: UserMenuActor | null; isLoading?: boolean; pathname: string }) {
    const [open, setOpen] = useState(false);
    const [position, setPosition] = useState({ top: 80, left: 12, width: 272, maxHeight: 360 });
    const ref = useRef<HTMLDivElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const focusFirst = useRef(false);
    const panelId = useId();
    const activeOpen = open && Boolean(actor);
    const reposition = useCallback(() => {
        const rect = trigger.current?.getBoundingClientRect();
        if (!rect) return;
        const width = Math.min(272, window.innerWidth - 24);
        const top = Math.min(Math.ceil(rect.bottom + 8), Math.max(8, window.innerHeight - 80));
        setPosition({ top, width, left: Math.max(12, Math.min(Math.floor(rect.right - width), window.innerWidth - width - 12)),
            maxHeight: Math.max(40, window.innerHeight - top - 12) });
    }, []);
    const openMenu = (keyboard = false) => {
        reposition();
        if (keyboard) {
            focusFirst.current = true;
            if (activeOpen) { ref.current?.querySelector<HTMLElement>('[data-account-link]')?.focus(); focusFirst.current = false; }
        }
        setOpen(true);
    };

    useEffect(() => {
        if (!activeOpen || !focusFirst.current) return;
        focusFirst.current = false;
        ref.current?.querySelector<HTMLElement>('[data-account-link]')?.focus();
    }, [activeOpen]);

    useEffect(() => {
        if (!activeOpen) return;
        const onOutside = (event: MouseEvent | PointerEvent) => {
            if (event.target instanceof Node && !ref.current?.contains(event.target)) setOpen(false);
        };
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            if (ref.current?.contains(document.activeElement)) {
                event.preventDefault();
                trigger.current?.focus();
            }
            setOpen(false);
        };
        // Actual viewport bounds are measured instead of assuming a fixed header height.
        const media = window.matchMedia?.('(min-width: 1280px)');
        const onBreakpoint = (event: MediaQueryListEvent) => { if (!event.matches) setOpen(false); };
        document.addEventListener('pointerdown', onOutside);
        document.addEventListener('mousedown', onOutside);
        document.addEventListener('keydown', onKey);
        window.addEventListener('resize', reposition);
        window.addEventListener('scroll', reposition, { passive: true });
        media?.addEventListener?.('change', onBreakpoint);
        return () => {
            document.removeEventListener('pointerdown', onOutside);
            document.removeEventListener('mousedown', onOutside);
            document.removeEventListener('keydown', onKey);
            window.removeEventListener('resize', reposition);
            window.removeEventListener('scroll', reposition);
            media?.removeEventListener?.('change', onBreakpoint);
        };
    }, [activeOpen, reposition]);

    if (!actor) {
        if (isLoading) return <span role="status" aria-label="Checking account" className="hidden h-11 w-[76px] animate-pulse rounded-[10px] border border-line bg-muted/50 xl:inline-flex" />;
        return <Link href="/login" aria-current={pathname === '/login' ? 'page' : undefined}
            className="hidden h-11 items-center gap-1.5 rounded-[10px] border border-line px-3 text-[13px] font-semibold text-ink hover:border-navy-200 hover:text-navy-700 focus-visible:outline-2 focus-visible:outline-navy-600 xl:inline-flex">
            <User className="h-4 w-4" aria-hidden /> Login
        </Link>;
    }

    const navigate = (event: React.MouseEvent<HTMLAnchorElement>) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        trigger.current?.focus();
        setOpen(false);
    };
    return (
        <div ref={ref} className="relative hidden min-w-0 xl:block"
            onBlur={(event) => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node)) setOpen(false); }}>
            <button ref={trigger} type="button" onClick={() => activeOpen ? setOpen(false) : openMenu()}
                aria-label={`Account for ${actor.name}`} aria-expanded={activeOpen} aria-controls={activeOpen ? panelId : undefined}
                onKeyDown={(event) => { if (event.key === 'ArrowDown') { event.preventDefault(); openMenu(true); } }}
                className="inline-flex min-h-11 min-w-0 items-center gap-2 rounded-[10px] border border-line bg-white pl-1 pr-2 hover:border-navy-200 focus-visible:outline-2 focus-visible:outline-navy-600">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy text-[11px] font-bold text-white" aria-hidden>{initials(actor.name)}</span>
                <span className="hidden max-w-[92px] truncate text-[13px] font-semibold text-ink 2xl:block">{actor.name.split(' ')[0]}</span>
                <ChevronDown className={cn('h-3.5 w-3.5 shrink-0 text-ink-soft transition-transform', activeOpen && 'rotate-180')} aria-hidden />
            </button>

            {activeOpen && <div id={panelId} role="group" aria-label="Account destinations"
                className="fixed z-50 min-w-0 max-w-[calc(100vw-24px)] overflow-y-auto overscroll-contain rounded-panel border border-line bg-white p-2 shadow-pop"
                style={position}>
                <div className="min-w-0 border-b border-line px-2.5 pb-2.5">
                    <p className="break-words text-sm font-bold text-ink">{actor.name}</p>
                    <p className="break-all text-xs text-ink-soft">{actor.email}</p>
                </div>
                <ul className="space-y-0.5 py-1">
                    {actor.isStaff && <li>
                        <Link href="/admin" data-account-link onClick={navigate} aria-current={pathname === '/admin' ? 'page' : undefined}
                            className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-sm font-semibold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-600">
                            <Icon name="Shield" className="h-4 w-4 shrink-0" /> Admin Dashboard
                        </Link>
                    </li>}
                    {HEADER_ACCOUNT_LINKS.map((link) => <li key={link.url}>
                        <Link href={link.url} data-account-link onClick={navigate} aria-current={pathname === link.url ? 'page' : undefined}
                            className={cn('flex min-h-11 min-w-0 items-center gap-2.5 rounded-xl px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-navy-600', pathname === link.url ? 'bg-navy-50 text-navy-800' : 'text-ink hover:bg-muted')}>
                            <Icon name={link.icon} className="h-4 w-4 shrink-0 text-navy-600" /><span className="min-w-0 break-words">{link.label}</span>
                        </Link>
                    </li>)}
                </ul>
                <div className="border-t border-line pt-1">
                    <button type="button" onClick={() => { setOpen(false); flushFirstParty(); void signOut({ redirectTo: '/' }); }}
                        className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-sm font-semibold text-red-alert hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-alert">
                        <LogOut className="h-4 w-4" aria-hidden /> Sign out
                    </button>
                </div>
            </div>}
        </div>
    );
}
