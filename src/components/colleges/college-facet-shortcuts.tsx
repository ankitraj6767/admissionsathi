'use client';

import { useSearchParams } from 'next/navigation';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { directoryHref } from '@/lib/directory-query';
import { normalizeCollegeSearchParams, type CollegeSearchParams } from '@/lib/college-directory-query';
import { cn } from '@/lib/utils';

/** Read the actual public URL, not the representative build-time filter used
 * by static directory rewrites. A stream shortcut preserves other facets,
 * query and sort; tapping a selected stream removes only that filter. */
export function CollegeFacetShortcuts({ categories, initialParams, showCounts }: {
    categories: { label: string; value: string; count?: number }[];
    initialParams: CollegeSearchParams;
    showCounts: boolean;
}) {
    const live = useSearchParams();
    const params = normalizeCollegeSearchParams(live ?? initialParams);
    if (categories.length === 0) return null;
    return <nav aria-label="Browse colleges by stream" className="mb-4 rounded-xl border border-line bg-white p-3">
        <h2 className="text-sm font-bold text-navy-900">Explore a stream</h2>
        {showCounts && <p className="mt-1 text-xs text-ink-soft">Counts are recorded colleges across the published directory, before your other filters.</p>}
        <ul className="mt-2 flex min-w-0 flex-wrap gap-2">
            {categories.map((category) => {
                const selected = params.category === category.value;
                return <li key={category.value} className="min-w-0">
                    <Link href={directoryHref('/colleges', { ...params }, { category: selected ? undefined : category.value })}
                        aria-label={selected ? 'Remove stream: ' + category.label : undefined}
                        className={cn('inline-flex min-h-11 max-w-full flex-wrap items-center gap-1.5 rounded-xl border px-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-navy-600',
                            selected ? 'border-navy bg-navy text-white' : 'border-line text-navy-700 hover:bg-navy-50')}>
                        <span className="break-words">{category.label}</span>
                        {showCounts && typeof category.count === 'number' && <span className="text-xs">{category.count}</span>}
                        {selected && <span aria-hidden className="text-xs">×</span>}
                    </Link>
                </li>;
            })}
        </ul>
    </nav>;
}
