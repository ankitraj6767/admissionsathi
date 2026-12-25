'use client';

import { useEffect, useRef } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { cn } from '@/lib/utils';

export interface DiscoveryCategory {
    label: string;
    href: string;
    active: boolean;
}

export function DiscoveryCategoryNav({ label, items }: { label: string; items: readonly DiscoveryCategory[] }) {
    const containerRef = useRef<HTMLDivElement>(null);
    const distinct = [...new Map(items.map(item => [item.href, item])).values()];
    const activeHref = distinct.find(item => item.active)?.href;
    useEffect(() => {
        const rail = containerRef.current;
        const current = rail?.querySelector<HTMLElement>('[aria-current="page"]');
        if (!rail || !current) return;
        const box = rail.getBoundingClientRect();
        const selected = current.getBoundingClientRect();
        if (selected.left < box.left || selected.right > box.right) {
            rail.scrollLeft += selected.left - box.left - Math.max(0, (rail.clientWidth - selected.width) / 2);
        }
    }, [activeHref]);

    return (
        <nav aria-label={label} className="mb-4 min-w-0">
            <div className="mb-2 flex items-center justify-between gap-2 text-xs font-semibold text-ink-soft">
                <span>{label}</span>
                <span className="sm:hidden">Swipe to explore →</span>
            </div>
            <div ref={containerRef} className="min-w-0 overflow-x-auto overscroll-x-contain rounded-2xl border border-line bg-white p-1.5 shadow-xs">
                <ul className="flex min-w-max items-center gap-1 sm:min-w-0 sm:flex-wrap">
                    {distinct.map(item => (
                        <li key={item.href}>
                            <Link href={item.href} aria-current={item.active ? 'page' : undefined} className={cn('inline-flex min-h-11 items-center whitespace-nowrap rounded-xl px-3 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-navy-500', item.active ? 'bg-navy text-white' : 'text-ink-soft hover:bg-navy-50 hover:text-navy-700')}>
                                {item.label}
                            </Link>
                        </li>
                    ))}
                </ul>
            </div>
        </nav>
    );
}
