'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { COLLEGE_TABS } from '@/config/constants';
import { IntentPrefetchLink } from '@/components/ui/intent-prefetch-link';
import { publicPrefetchMode } from '@/lib/public-link-prefetch';

export { COLLEGE_TABS };

export function collegeActiveSegment(pathname: string, base: string): string {
    const clean = pathname.replace(/\/+$/, '');
    if (clean === base) return '';
    if (!clean.startsWith(base + '/')) return '';
    return clean.slice(base.length + 1).split('/')[0] ?? '';
}

/** Don't pin a tall secondary bar if a zoomed/mobile viewport has little room.
 * Measurements are from the actually rendered header, not assumed breakpoint heights. */
export function collegeTabsGeometry(headerHeight: number, navHeight: number, viewportHeight: number, scrollPadding: number) {
    const sticky = headerHeight > 0 && navHeight > 0 && viewportHeight - headerHeight - navHeight >= 240;
    return {
        top: sticky ? Math.ceil(headerHeight) : null,
        anchorMargin: Math.max(12, Math.ceil(headerHeight + (sticky ? navHeight : 0) + 12 - Math.max(0, scrollPadding))),
    };
}

/** A contained rail with actual section links. The layout places it outside the
 * hero so it remains useful while reading long sections. */
export function CollegeTabs({ base }: { base: string }) {
    const pathname = usePathname() ?? base;
    const active = collegeActiveSegment(pathname, base);
    const activeLabel = COLLEGE_TABS.find(tab => tab.segment === active)?.label ?? 'Overview';
    const railRef = useRef<HTMLDivElement>(null);
    const navRef = useRef<HTMLElement>(null);
    const [stickyTop, setStickyTop] = useState<number | null>(null);

    useEffect(() => {
        const nav = navRef.current;
        const profile = nav?.closest<HTMLElement>('[data-college-profile]');
        if (!nav || !profile) return;
        let header = document.querySelector<HTMLElement>('[data-public-site-header]');
        const measure = () => {
            const headerHeight = header?.getBoundingClientRect().height ?? 0;
            const navHeight = nav.getBoundingClientRect().height;
            const padding = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
            const geometry = collegeTabsGeometry(headerHeight, navHeight, window.innerHeight, padding);
            setStickyTop(geometry.top);
            profile.style.setProperty('--college-profile-anchor-margin', geometry.anchorMargin + 'px');
        };
        const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
        if (header) resize?.observe(header);
        resize?.observe(nav);
        // The suspense fallback and real header have the same marker. Observe
        // only their shared parent for replacement, not all document mutations.
        const headerParent = header?.parentElement ?? profile.closest('main')?.parentElement;
        const mutation = typeof MutationObserver === 'undefined' || !headerParent ? null : new MutationObserver(() => {
            const next = document.querySelector<HTMLElement>('[data-public-site-header]');
            if (next === header) return;
            if (header) resize?.unobserve(header);
            header = next;
            if (header) resize?.observe(header);
            measure();
        });
        if (headerParent) mutation?.observe(headerParent, { childList: true });
        window.addEventListener('resize', measure, { passive: true });
        measure();
        return () => {
            resize?.disconnect();
            mutation?.disconnect();
            window.removeEventListener('resize', measure);
            profile.style.removeProperty('--college-profile-anchor-margin');
        };
    }, []);

    useEffect(() => {
        const rail = railRef.current;
        const link = rail?.querySelector<HTMLElement>('[aria-current="page"]');
        if (!rail || !link) return;
        const linkRect = link.getBoundingClientRect();
        const railRect = rail.getBoundingClientRect();
        if (linkRect.left < railRect.left || linkRect.right > railRect.right) {
            // Scroll only the rail, never the document.
            rail.scrollLeft += linkRect.left - railRect.left - Math.max(0, (rail.clientWidth - linkRect.width) / 2);
        }
    }, [active]);

    return (
        <nav ref={navRef} id="college-sections" aria-label="College sections"
            style={stickyTop === null ? undefined : { top: stickyTop }}
            className={`min-w-0 scroll-mt-[var(--college-profile-anchor-margin,112px)] border-b border-line bg-white ${stickyTop === null ? '' : 'sticky z-30 shadow-sm'}`}>
            <div className="shell py-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1 px-1 pb-1 text-xs font-semibold text-ink-soft">
                    <span>Explore this college · <strong className="text-navy-800">{activeLabel}</strong></span>
                    <span className="lg:hidden">Swipe for more sections →</span>
                </div>
                <div ref={railRef} className="min-w-0 overflow-x-auto overscroll-x-contain rounded-xl border border-line bg-white px-1">
                    <ul className="flex min-w-max items-center gap-1">
                        {COLLEGE_TABS.map((tab) => {
                            const href = tab.segment ? `${base}/${tab.segment}` : base;
                            const isActive = active === tab.segment;
                            // Exactly this application-owned content anchor is safe. Never
                            // broaden the generic fragment policy or prefetch Reviews.
                            const eligible = /^\/colleges\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(base)
                                && publicPrefetchMode(href) === 'intent';
                            const props = { href: href + '#college-section-content', 'aria-current': isActive ? 'page' as const : undefined,
                                className: `inline-flex min-h-11 items-center whitespace-nowrap border-b-[3px] px-3 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-navy-500 ${isActive ? 'border-navy bg-navy-50 text-navy-800' : 'border-transparent text-ink-soft hover:bg-muted hover:text-navy-700'}`,
                                children: tab.label };
                            return <li key={tab.label}>{eligible
                                ? <IntentPrefetchLink {...props} intentEnabled={!isActive} />
                                : <Link {...props} prefetch={false} />}</li>;
                        })}
                    </ul>
                </div>
            </div>
        </nav>
    );
}
