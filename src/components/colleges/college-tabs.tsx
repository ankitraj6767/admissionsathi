'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { COLLEGE_TABS } from '@/config/constants';

export { COLLEGE_TABS };

/** A contained horizontal rail; direct links and keyboard access work on every section. */
export function CollegeTabs({ base }: { base: string }) {
    const pathname = usePathname() ?? base;
    const active = pathname.startsWith(base) ? pathname.slice(base.length).replace(/^\//, '') : '';
    const railRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const rail = railRef.current;
        const link = rail?.querySelector<HTMLElement>('[aria-current="page"]');
        if (!rail || !link) return;
        const linkRect = link.getBoundingClientRect();
        const railRect = rail.getBoundingClientRect();
        if (linkRect.left < railRect.left || linkRect.right > railRect.right) {
            // Scroll only the rail, never the document (important on initial deep links).
            rail.scrollLeft += linkRect.left - railRect.left - Math.max(0, (rail.clientWidth - linkRect.width) / 2);
        }
    }, [active]);

    return (
        <nav aria-label="College sections" className="mt-5 min-w-0">
            <div className="mb-2 flex items-center justify-between gap-2 text-xs font-semibold text-ink-soft">
                <span>Explore this college</span><span className="lg:hidden">Swipe for more sections →</span>
            </div>
            <div ref={railRef} className="min-w-0 overflow-x-auto overscroll-x-contain rounded-t-2xl border-x border-t border-line bg-white px-1.5">
                <ul className="flex min-w-max items-center gap-1">
                    {COLLEGE_TABS.map((tab) => {
                        const href = tab.segment ? `${base}/${tab.segment}` : base;
                        const isActive = active === tab.segment;
                        return (
                            <li key={tab.label}>
                                <Link href={href} prefetch={false} aria-current={isActive ? 'page' : undefined}
                                    className={`inline-flex min-h-12 items-center whitespace-nowrap border-b-[3px] px-3 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-navy-500 ${isActive ? 'border-navy bg-navy-50 text-navy-800' : 'border-transparent text-ink-soft hover:bg-muted hover:text-navy-700'}`}>
                                    {tab.label}
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </div>
        </nav>
    );
}
