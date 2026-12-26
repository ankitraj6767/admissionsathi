'use client';

import { useEffect, useRef } from 'react';
import { flushFirstParty } from '@/lib/analytics/client';
import { signOut } from 'next-auth/react';
import { usePathname } from 'next/navigation';
import { Icon } from '@/components/ui/icon';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { cn } from '@/lib/utils';

const LINKS = [
    { href: '/dashboard', label: 'Overview', icon: 'LayoutDashboard' },
    { href: '/dashboard/saved', label: 'Saved items', icon: 'Bookmark' },
    { href: '/dashboard/comparison-shares', label: 'Comparison shares', icon: 'Share2' },
    { href: '/dashboard/bookings', label: 'My bookings', icon: 'CalendarCheck' },
    { href: '/dashboard/predictions', label: 'Predictor history', icon: 'Target' },
    { href: '/dashboard/loans', label: 'Loan calculations', icon: 'Calculator' },
    { href: '/dashboard/notifications', label: 'Notifications', icon: 'BellRing' },
    { href: '/dashboard/profile', label: 'Profile & privacy', icon: 'Settings' },
];

export function DashboardNav() {
    const pathname = usePathname();
    const railRef = useRef<HTMLUListElement>(null);

    useEffect(() => {
        const rail = railRef.current;
        const active = rail?.querySelector<HTMLElement>('[aria-current="page"]');
        if (!rail || !active) return;
        const showActive = () => {
            const bounds = rail.getBoundingClientRect();
            const selected = active.getBoundingClientRect();
            if (selected.left < bounds.left || selected.right > bounds.right) {
                rail.scrollLeft += selected.left - bounds.left - Math.max(0, (rail.clientWidth - selected.width) / 2);
            }
        };
        showActive();
        if (typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(showActive);
        observer.observe(rail);
        return () => observer.disconnect();
    }, [pathname]);

    return (
        <aside className="min-w-0 max-w-full lg:sticky lg:top-24 lg:self-start">
            <nav aria-label="Dashboard" className="w-full min-w-0 max-w-full rounded-[20px] border border-line bg-white p-2.5 shadow-card">
                <div className="mb-2 flex items-center justify-between gap-2 px-1">
                    <p className="text-xs font-bold text-navy-900">Account navigation</p>
                    <p className="text-[10.5px] font-medium text-ink-soft lg:hidden">Swipe to explore →</p>
                </div>
                <ul ref={railRef} className="flex min-w-0 gap-1 overflow-x-auto overscroll-x-contain lg:flex-col lg:overflow-visible">
                    {LINKS.map((link) => {
                        const active = pathname === link.href;
                        return (
                            <li key={link.href} className="min-w-0 shrink-0 lg:shrink">
                                <Link href={link.href} aria-current={active ? 'page' : undefined} className={cn('flex min-h-11 items-center gap-2 whitespace-nowrap rounded-xl px-3 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-navy-500 lg:whitespace-normal', active ? 'bg-navy text-white' : 'text-ink hover:bg-navy-50 hover:text-navy-700')}>
                                    <Icon name={link.icon} className="h-4 w-4" />
                                    {link.label}
                                </Link>
                            </li>
                        );
                    })}
                </ul>

                <div className="mt-2 flex justify-end border-t border-line pt-1.5 lg:block">
                    <button type="button" onClick={() => {
                        flushFirstParty();
                        void signOut({ redirectTo: '/' });
                    }} className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-xs font-bold text-red-alert hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-alert lg:w-full">
                        <Icon name="LogOut" className="h-4 w-4" />
                        Sign out
                    </button>
                </div>
            </nav>
        </aside>
    );
}
