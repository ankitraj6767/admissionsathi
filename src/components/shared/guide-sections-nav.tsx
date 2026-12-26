'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { IntentPrefetchLink } from '@/components/ui/intent-prefetch-link';
import { publicPrefetchMode } from '@/lib/public-link-prefetch';

export function GuideSectionsNav({ label, links }: { label: string; links: readonly { label: string; href: string }[] }) {
    const pathname = usePathname() ?? '';
    const rail = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const container = rail.current;
        const active = container?.querySelector<HTMLElement>('[aria-current="page"]');
        if (!container || !active) return;
        const view = container.getBoundingClientRect();
        const selected = active.getBoundingClientRect();
        if (selected.left < view.left || selected.right > view.right) {
            container.scrollLeft += selected.left - view.left - Math.max(0, (container.clientWidth - selected.width) / 2);
        }
    }, [pathname]);

    return (
        <nav aria-label={label} className="min-w-0">
            <div className="mb-2 flex items-center justify-between gap-2 text-xs font-semibold text-ink-soft">
                <span>Explore this guide</span>
                <span className="lg:hidden">Swipe for more →</span>
            </div>
            <div ref={rail} className="min-w-0 overflow-x-auto overscroll-x-contain rounded-2xl border border-line bg-white p-1.5 shadow-xs">
                <ul className="flex min-w-max items-center gap-1">
                    {links.map((item) => {
                        const active = pathname === item.href;
                        const eligible = /^(?:\/courses\/|\/exams\/|\/colleges\/course\/)/.test(item.href)
                            && publicPrefetchMode(item.href) === 'intent';
                        const props = { href: item.href, 'aria-current': active ? 'page' as const : undefined,
                            className: `inline-flex min-h-11 items-center whitespace-nowrap rounded-xl px-3 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-navy-500 ${active ? 'bg-navy text-white' : 'text-ink-soft hover:bg-navy-50 hover:text-navy-700'}`,
                            children: item.label };
                        return <li key={item.href}>{eligible
                            ? <IntentPrefetchLink {...props} intentEnabled={!active} />
                            : <Link {...props} prefetch={false} />}</li>;
                    })}
                </ul>
            </div>
        </nav>
    );
}
