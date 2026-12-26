'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarCheck } from 'lucide-react';
import { useSession } from 'next-auth/react';
import { cn } from '@/lib/utils';
import { isStaff } from '@/lib/auth/rbac';
import type { BrandingConfig } from '@/lib/branding';
import { filterNavForViewer, type NavNode } from '@/types/navigation';
import { HeaderSearch } from '@/components/search/header-search';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { BrandLogo } from './brand-logo';
import { DesktopNav } from './desktop-nav';
import { MobileNav } from './mobile-nav';
import { UserMenu } from './user-menu';

export function HeaderNavigation({
    menuJson,
    phone,
    branding,
}: {
    menuJson: string;
    phone: string;
    branding: BrandingConfig;
}) {
    const navigationSlot = useRef<HTMLDivElement>(null);
    const navigationContent = useRef<HTMLDivElement>(null);
    const [desktopFallback, setDesktopFallback] = useState(false);

    useEffect(() => {
        const slot = navigationSlot.current;
        const content = navigationContent.current;
        if (!slot || !content) return;
        // Keep every CMS link on a single row. If the complete row cannot
        // fit beside the brand and actions, expose the full drawer instead.
        const measure = () => {
            // The drawer consumes space only while it is the fallback. Measure
            // the width the desktop row would have with that trigger hidden,
            // so resizing can restore the row at the exact fit threshold.
            const drawer = slot.parentElement?.querySelector<HTMLElement>('[data-header-drawer-trigger]');
            const drawerWidth = drawer?.getBoundingClientRect().width ?? 0;
            const actionGap = drawer?.parentElement ? Number.parseFloat(getComputedStyle(drawer.parentElement).columnGap) || 0 : 0;
            const available = slot.clientWidth + (drawerWidth ? drawerWidth + actionGap : 0);
            setDesktopFallback(slot.getClientRects().length > 0 && Math.ceil(content.getBoundingClientRect().width) > available);
        };
        measure();
        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
        observer?.observe(slot);
        observer?.observe(content);
        window.addEventListener('resize', measure);
        return () => {
            observer?.disconnect();
            window.removeEventListener('resize', measure);
        };
    }, []);

    const items = useMemo(() => JSON.parse(menuJson) as NavNode[], [menuJson]);
    const { data: session, status } = useSession();
    const isAuthenticated = status === 'authenticated';
    const roles = session?.user?.roles ?? [];
    const viewerIsStaff = isAuthenticated && isStaff({ roles });
    const viewer = {
        isAuthenticated,
        isStaff: viewerIsStaff,
        permissions: isAuthenticated ? session?.user?.permissions ?? [] : [],
    };
    const visibleItems = filterNavForViewer(items, viewer);
    const actor = isAuthenticated && session?.user
        ? {
            name: session.user.name ?? session.user.email?.split('@')[0] ?? 'User',
            email: session.user.email ?? '',
            image: session.user.image,
            isStaff: viewerIsStaff,
        }
        : null;

    return (
        <div className="header-shell flex min-h-16 min-w-0 items-center py-2 xl:py-0 justify-between gap-2 sm:gap-3">
            <div className="min-w-0 xl:max-w-[260px] xl:shrink-0">
                <BrandLogo branding={branding} compact />
            </div>

            <div ref={navigationSlot} className={cn('hidden min-w-0 flex-1 overflow-x-auto xl:block', desktopFallback && 'invisible overflow-hidden')}>
                <div ref={navigationContent} className="mx-auto w-max">
                    <DesktopNav key={desktopFallback ? 'hidden' : 'desktop'} items={visibleItems} />
                </div>
            </div>

            <div className="flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-2">
                <HeaderSearch />

                <UserMenu actor={actor} isLoading={status === 'loading'} />

                <Link
                    href="/book-counselling"
                    className="hidden h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-[10px] bg-navy px-3.5 text-[12.5px] font-bold text-white shadow-[0_8px_18px_-12px_rgba(7,49,116,0.9)] transition-colors hover:bg-navy-800 min-[1440px]:inline-flex 2xl:px-4 2xl:text-[13px]"
                >
                    Book Free Counselling
                    <CalendarCheck className="h-4 w-4" aria-hidden />
                </Link>

                <MobileNav
                    key={desktopFallback ? 'drawer' : 'responsive'}
                    desktopFallback={desktopFallback}
                    items={visibleItems}
                    phone={phone}
                    isAuthenticated={isAuthenticated}
                    isStaff={viewerIsStaff}
                    isSessionLoading={status === 'loading'}
                    branding={branding}
                />
            </div>
        </div>
    );
}
