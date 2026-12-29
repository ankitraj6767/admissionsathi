'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { type MouseEvent } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { useDirectoryQueryScope } from '@/components/shared/directory-query-scope';
import { directoryHref } from '@/lib/directory-query';
import { normalizeCollegeSearchParams, type CollegeSearchParams } from '@/lib/college-directory-query';
import { cn } from '@/lib/utils';

const basePath = '/colleges';

/** Read the real URL or the listing's in-flight filter query, not a
 * representative build-time filter. Preserve native link behavior for
 * modified clicks; ordinary clicks compose with filter and sort controls. */
export function CollegeFacetShortcuts({ categories, initialParams, showCounts }: {
    categories: { label: string; value: string; count?: number }[];
    initialParams: CollegeSearchParams;
    showCounts: boolean;
}) {
    const live = useSearchParams();
    const router = useRouter();
    const scope = useDirectoryQueryScope(basePath);
    const params = normalizeCollegeSearchParams(scope?.optimisticQuery != null
        ? new URLSearchParams(scope.optimisticQuery) : live ?? initialParams);
    if (categories.length === 0) return null;
    const countsVisible = showCounts && !params.course;
    const activeCategory = categories.find(category => params.category === category.value);
    const activeLabel = activeCategory?.label ?? params.category;
    function streamDestination(category?: string) {
        return directoryHref(basePath, {...params}, {category});
    }
    function navigate(event: MouseEvent<HTMLAnchorElement>, href: string) {
        if (!scope || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        // The href has already been canonicalized with the same helper used
        // by the native anchor. No URL supplied by a user can change basePath.
        scope.navigate(new URLSearchParams(href.split('?')[1] ?? ''), next => router.push(next, {scroll:false}));
    }
    return <nav aria-label="Browse colleges by stream" aria-busy={scope?.pending || undefined} className="mb-4 min-w-0 rounded-panel border border-line bg-white p-3 shadow-xs sm:p-4">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
                <h2 className="text-base font-extrabold text-navy-900">Explore a stream</h2>
                {activeLabel ? <p className="mt-1 break-words text-xs text-ink-soft">Selected: <span className="font-bold text-navy-700">{activeLabel}</span></p> : <p className="mt-1 text-xs text-ink-soft">Choose a study stream while keeping your other filters.{categories.length > 3 && <span className="sm:hidden"> Swipe to see more.</span>}</p>}
            </div>
            {params.category && !activeCategory && <Link href={streamDestination()} onClick={event=>navigate(event,streamDestination())} className="inline-flex min-h-11 shrink-0 items-center rounded-xl border border-line px-3 text-xs font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-600">Clear stream</Link>}
        </div>
        {countsVisible && <p className="mt-2 text-xs text-ink-soft">Counts are recorded colleges across the published directory, before your other filters.</p>}
        <ul aria-label="Study streams" className="mt-2 flex min-w-0 gap-2 overflow-x-auto overscroll-x-contain p-1 sm:mt-3 sm:flex-wrap sm:overflow-visible">
            {categories.map((category) => {
                const selected = params.category === category.value;
                const href = streamDestination(selected ? undefined : category.value);
                return <li key={category.value} className="min-w-0 max-w-full shrink-0">
                    <Link href={href} onClick={event=>navigate(event,href)}
                        aria-label={selected ? 'Remove stream: ' + category.label : undefined}
                        className={cn('inline-flex min-h-11 max-w-full flex-wrap items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600',
                            selected ? 'border-navy bg-navy text-white' : 'border-line text-navy-700 hover:bg-navy-50')}>
                        <span className="min-w-0 break-words [overflow-wrap:anywhere]">{category.label}</span>
                        {countsVisible && typeof category.count === 'number' && <span className="text-xs">{category.count}</span>}
                        {selected && <span aria-hidden className="text-xs">×</span>}
                    </Link>
                </li>;
            })}
        </ul>
    </nav>;
}
