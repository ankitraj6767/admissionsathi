'use client';

import { useTransition } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowUpDown, Loader2 } from 'lucide-react';
import { directoryHref } from '@/lib/directory-query';
import { useDirectoryQueryScope } from './directory-query-scope';
import type { SortOption } from '@/types/common';

/** Sort control that writes to the query string (keeps listings server-rendered). */
export function SortSelect({
    options,
    basePath,
    defaultValue,
    descriptionId,
}: {
    options: SortOption[];
    basePath: string;
    defaultValue: string;
    descriptionId?: string;
}) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const [localPending, startTransition] = useTransition();
    const scope = useDirectoryQueryScope(basePath);
    const pending = scope?.pending ?? localPending;
    const query = scope?.optimisticQuery ?? searchParams?.toString() ?? '';
    const requested = new URLSearchParams(query).get('sort') ?? defaultValue;
    const value = options.some((option) => option.value === requested) ? requested : defaultValue;

    const onChange = (next: string) => {
        const params = new URLSearchParams(query);
        if (!options.some((option) => option.value === next)) return;
        if (scope) {
            if (next === defaultValue) params.delete('sort'); else params.set('sort', next);
            scope.navigate(params, href => router.push(href, { scroll: false }));
            return;
        }
        startTransition(() => router.push(directoryHref(basePath, params, { sort: next === defaultValue ? undefined : next }), { scroll: false }));
    };

    return (
        <label className="inline-flex min-w-0 max-w-full items-center gap-2 text-sm text-ink-soft">
            <ArrowUpDown className="h-4 w-4 shrink-0" aria-hidden />
            <span className="hidden sm:inline">Sort by</span>
            <select
                value={value}
                onChange={(e) => onChange(e.target.value)}
                aria-label="Sort results"
                aria-describedby={descriptionId}
                aria-busy={pending || undefined}
                className="min-h-11 min-w-0 max-w-full rounded-xl border border-line bg-white px-3 text-sm font-semibold text-ink focus:border-navy-300"
            >
                {options.map((option) => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>
            {pending ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden /> : null}
        </label>
    );
}
