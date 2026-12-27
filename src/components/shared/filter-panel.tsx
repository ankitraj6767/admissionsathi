'use client';

import { useEffect, useId, useOptimistic, useRef, useState, useTransition } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import * as Dialog from '@radix-ui/react-dialog';
import { ChevronDown, Filter, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { directoryHref } from '@/lib/directory-query';
import { useDirectoryQueryScope } from './directory-query-scope';
import { cn } from '@/lib/utils';

export interface FilterOption {
    label: string;
    value: string;
    count?: number;
}

export interface FilterGroup {
    key: string;
    label: string;
    type: 'checkbox' | 'radio' | 'range' | 'select';
    options?: FilterOption[];
    min?: number;
    max?: number;
    step?: number;
    unit?: string;
    collapsed?: boolean;
}

interface ContextFilter { key: string; label: string }

function selections(params: URLSearchParams, key: string, multiple = true): string[] {
    const values = multiple ? params.getAll(key).flatMap((value) => value.split(',')) : [params.get(key) ?? ''];
    return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

/**
 * Shareable URL-driven filters. Desktop selections apply directly; the
 * accessible mobile dialog stages edits until Show results is pressed.
 */
export function FilterPanel({
    groups,
    basePath,
    className,
    title = 'Filters',
    contextFilters = [],
}: {
    groups: FilterGroup[];
    basePath: string;
    className?: string;
    title?: string;
    /** URL filters that may be set by a contextual landing page, e.g. course. */
    contextFilters?: ContextFilter[];
}) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const [localPending, startTransition] = useTransition();
    const scope = useDirectoryQueryScope(basePath);
    const pending = scope?.pending ?? localPending;
    const query = searchParams?.toString() ?? '';
    const [localOptimisticQuery, setOptimisticQuery] = useOptimistic(query);
    const optimisticQuery = scope ? scope.optimisticQuery ?? query : localOptimisticQuery;
    const committed = new URLSearchParams(optimisticQuery);
    const controlId = useId();
    const [sheet, setSheet] = useState<{ source: string; params: URLSearchParams } | null>(null);
    // A Back/Forward or outside navigation invalidates any draft permanently.
    if (sheet && sheet.source !== query) setSheet(null);
    const draft = sheet?.source === query ? sheet.params : null;
    const mobileOpen = draft !== null;
    const currentParams = draft ?? committed;
    const definitions: (FilterGroup | ContextFilter)[] = [...groups, ...contextFilters];
    const hasCounts = groups.some((group) => group.options?.some((option) => option.count !== undefined));
    const desktopHeading = useRef<HTMLHeadingElement>(null);
    function chipsFor(params: URLSearchParams) {
        return definitions.flatMap((group) => selections(params, group.key, 'type' in group && group.type === 'checkbox').map((value) => {
            const optionLabel = 'options' in group
                ? group.options?.find((option) => option.value === value)?.label
                : undefined;
            const display = optionLabel ?? (('unit' in group && group.unit) ? value + group.unit : value.replace(/-/g, ' '));
            return { key: group.key, value, label: group.label + ': ' + display };
        }));
    }
    const appliedChips = chipsFor(committed);
    const draftChips = draft ? chipsFor(draft) : appliedChips;
    const activeCount = appliedChips.length;
    const draftChanged = Boolean(draft && draft.toString() !== committed.toString());

    // Crossing a responsive breakpoint must not leave a stale mobile modal
    // over the desktop filter rail or accidentally commit staged changes.
    useEffect(() => {
        if (!mobileOpen || typeof window.matchMedia !== 'function') return;
        const media = window.matchMedia('(min-width: 1024px)');
        const closeOnDesktop = (event: MediaQueryListEvent) => { if (event.matches) setSheet(null); };
        media.addEventListener?.('change', closeOnDesktop);
        return () => media.removeEventListener?.('change', closeOnDesktop);
    }, [mobileOpen]);

    function apply(params: URLSearchParams) {
        if (params.toString() === optimisticQuery) return;
        params.delete('page');
        if (scope) { scope.navigate(params, href => router.push(href, { scroll: false })); return; }
        startTransition(() => {
            setOptimisticQuery(params.toString());
            router.push(directoryHref(basePath, params), { scroll: false });
        });
    }

    const closeSheet = () => setSheet(null);
    const showResults = () => {
        if (draft) apply(new URLSearchParams(draft));
        closeSheet();
    };

    function pushParams(mutate: (params: URLSearchParams) => void) {
        const params = new URLSearchParams(currentParams);
        mutate(params);
        if (draft) setSheet({ source: query, params });
        else apply(params);
    }

    const setSingle = (key: string, value: string) => pushParams((params) => {
        if (!value) params.delete(key);
        else params.set(key, value);
    });
    const toggleValue = (key: string, value: string, multiple: boolean) => pushParams((params) => {
        if (!multiple) {
            params.set(key, value);
            return;
        }
        const values = new Set(selections(params, key));
        if (values.has(value)) values.delete(value);
        else values.add(value);
        if (values.size) params.set(key, Array.from(values).join(','));
        else params.delete(key);
    });
    const removeChip = (key: string, value: string) => pushParams((params) => {
        const multiple = groups.some((group) => group.key === key && group.type === 'checkbox');
        const remaining = selections(params, key, multiple).filter((item) => item !== value);
        if (remaining.length) params.set(key, remaining.join(','));
        else params.delete(key);
    });
    const clearAll = () => pushParams((params) => definitions.forEach((group) => params.delete(group.key)));

    function activeChips(isDraft = false) {
        const chips = isDraft ? draftChips : appliedChips;
        if (chips.length === 0) return null;
        return (
            <div className="mb-4 rounded-xl bg-navy-50/60 p-3">
                <p className="mb-2 text-xs font-bold text-navy-800">{isDraft ? 'Selected filters' : 'Applied filters'}</p>
                <ul className="flex flex-wrap gap-1.5" aria-label={isDraft ? "Selected filters" : "Applied filters"}>
                    {chips.map((chip) => (
                        <li key={chip.key + ':' + chip.value} className="max-w-full min-w-0">
                            <button
                                type="button"
                                onClick={() => removeChip(chip.key, chip.value)}
                                aria-label={'Remove ' + chip.label}
                                className="flex min-h-11 max-w-full items-center gap-1.5 rounded-xl border border-navy-200 bg-white px-2.5 text-left text-xs font-semibold text-navy-800 transition-colors hover:bg-navy-100"
                            >
                                <span className="min-w-0 break-words">{chip.label}</span>
                                <X className="h-3.5 w-3.5 shrink-0" aria-hidden />
                            </button>
                        </li>
                    ))}
                </ul>
            </div>
        );
    }

    function body(scope: 'desktop' | 'mobile') {
        return (
            <div className="space-y-1">
                {groups.map((group) => {
                    const selected = selections(currentParams, group.key, group.type === 'checkbox');
                    const optionValues = new Set(group.options?.map((option) => option.value));
                    // Deep-linked facet values may be outside the capped display list.
                    const options = [
                        ...selected.filter((value) => !optionValues.has(value)).map((value) => ({ label: value.replace(/-/g, ' ') + ' (not in shown options)', value, count: undefined })),
                        ...(group.options ?? []),
                    ];
                    return (
                        <details
                            key={group.key}
                            open={!group.collapsed || selected.length > 0}
                            className="group border-t border-line py-2 first:border-t-0 first:pt-0"
                        >
                            <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 text-sm font-bold text-navy-900 marker:hidden">
                                <span>{group.label}</span>
                                <span className="flex shrink-0 items-center gap-2">
                                    {selected.length ? <span className="rounded-full bg-navy-50 px-2 py-0.5 text-xs text-navy-700">{selected.length}</span> : null}
                                    <ChevronDown className="h-4 w-4 text-ink-soft transition-transform group-open:rotate-180" aria-hidden />
                                </span>
                            </summary>

                            <fieldset className="min-w-0 pt-1">
                                <legend className="sr-only">{group.label}</legend>
                                {group.type === 'range' ? (
                                    <div className="space-y-2 pb-2">
                                        <input
                                            type="range"
                                            min={group.min ?? 0}
                                            max={group.max ?? 100}
                                            step={group.step ?? 1}
                                            value={selected[0] ?? group.max ?? 100}
                                            aria-label={group.label}
                                            onChange={(e) => setSingle(group.key, e.target.value)}
                                            className="min-h-11 w-full accent-navy"
                                        />
                                        <p className="text-xs text-ink-soft">
                                            Up to <span className="font-semibold text-ink">{selected[0] ?? group.max}{group.unit ?? ''}</span>
                                        </p>
                                    </div>
                                ) : group.type === 'select' ? (
                                    <select
                                        value={selected[0] ?? ''}
                                        onChange={(e) => setSingle(group.key, e.target.value)}
                                        aria-label={group.label}
                                        className="min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink focus:border-navy-300"
                                    >
                                        <option value="">Any</option>
                                        {options.map((option) => (
                                            <option key={option.value} value={option.value}>
                                                {option.label}
                                                {option.count !== undefined ? ` (${option.count})` : ''}
                                            </option>
                                        ))}
                                    </select>
                                ) : (
                                    <ul className="max-h-64 space-y-1 overflow-y-auto pr-1">
                                        {group.type === 'radio' ? (
                                            <li>
                                                <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 text-sm text-ink hover:bg-muted">
                                                    <input type="radio" name={controlId + scope + group.key} checked={selected.length === 0} onChange={() => setSingle(group.key, '')} className="h-4 w-4 shrink-0 accent-navy" />
                                                    <span>Any</span>
                                                </label>
                                            </li>
                                        ) : null}
                                        {options.map((option) => {
                                            const checked = selected.includes(option.value);
                                            return (
                                                <li key={option.value}>
                                                    <label className={cn('flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 py-2 text-sm text-ink hover:bg-muted', checked && 'bg-navy-50/70 font-semibold text-navy-900')}>
                                                        <input
                                                            type={group.type === 'radio' ? 'radio' : 'checkbox'}
                                                            name={controlId + scope + group.key}
                                                            checked={checked}
                                                            onChange={() => toggleValue(group.key, option.value, group.type === 'checkbox')}
                                                            className="h-4 w-4 shrink-0 accent-navy"
                                                        />
                                                        <span className="min-w-0 flex-1 break-words leading-snug">{option.label}</span>
                                                        {option.count !== undefined ? (
                                                            <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-ink-soft">{option.count}</span>
                                                        ) : null}
                                                    </label>
                                                </li>
                                            );
                                        })}
                                        {options.length === 0 && <li className="px-2 py-2 text-xs text-ink-soft">No options recorded for this group.</li>}
                                    </ul>
                                )}
                            </fieldset>
                        </details>
                    );
                })}
            </div>
        );
    }

    return (
        <div className={cn('min-w-0 lg:rounded-panel lg:border lg:border-line lg:bg-white lg:p-4 lg:shadow-card lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto lg:overscroll-contain max-lg:static',className)}>
            {pending ? <span role="status" className="sr-only">Updating filtered results</span> : null}
            <Dialog.Root
                open={mobileOpen}
                onOpenChange={(open) => open ? setSheet({ source: query, params: new URLSearchParams(committed) }) : closeSheet()}
            >
                <div className="min-w-0 lg:hidden">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-white p-2.5 shadow-xs">
                        <Dialog.Trigger asChild>
                            <Button type="button" variant="outlineNavy" size="md" data-directory-filter-trigger="">
                                {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Filter className="h-4 w-4" aria-hidden />}{title}
                                {activeCount > 0 ? <span className="rounded-full bg-navy px-2 py-0.5 text-xs font-bold text-white">{activeCount}</span> : null}
                            </Button>
                        </Dialog.Trigger>
                        {activeCount > 0 ? <button type="button" onClick={clearAll} className="min-h-11 px-2 text-sm font-bold text-navy-700 hover:underline">Clear all</button> : null}
                        {pending ? <span className="text-xs text-ink-soft" aria-hidden="true">Updating…</span> : null}
                    </div>
                </div>
                <div className="mb-3 hidden flex-wrap items-center justify-between gap-2 border-b border-line pb-3 lg:flex">
                    <h2 ref={desktopHeading} tabIndex={-1} className="flex items-center gap-2 text-base font-extrabold text-navy-900">
                        <Filter className="h-4 w-4 text-navy-600" aria-hidden />{title}
                        {pending ? <Loader2 className="h-4 w-4 animate-spin text-ink-soft" aria-hidden /> : null}
                    </h2>
                    {activeCount > 0 ? <button type="button" onClick={clearAll} className="min-h-11 text-xs font-bold text-navy-700 hover:underline">Clear ({activeCount})</button> : null}
                    <p className="w-full text-xs text-ink-soft">Narrow your results with the options below.{hasCounts ? ' Counts refer to the published directory, not this filtered result.' : ''}</p>
                </div>
                {!mobileOpen && activeChips()}
                <aside className="hidden lg:block" aria-label={title} aria-busy={pending || undefined}>
                    {groups.length === 0 ? <p className="rounded-xl bg-muted p-3 text-sm text-ink-soft">No additional filters are available. Try another search.</p> : body('desktop')}
                </aside>

                <Dialog.Portal>
                    <Dialog.Overlay className="fixed inset-0 z-[100] bg-navy-900/60 backdrop-blur-sm" />
                    <Dialog.Content onCloseAutoFocus={(event) => {
                        if (typeof window.matchMedia === 'function' && window.matchMedia('(min-width: 1024px)').matches) {
                            event.preventDefault();
                            desktopHeading.current?.focus();
                        }
                    }} className="fixed inset-x-0 bottom-0 z-[101] flex max-h-[90dvh] min-w-0 flex-col rounded-t-[24px] bg-white shadow-raised outline-none lg:inset-x-auto lg:left-1/2 lg:w-[min(480px,95vw)] lg:-translate-x-1/2">
                        <header className="flex items-center justify-between gap-3 border-b border-line p-4">
                            <div className="min-w-0">
                                <Dialog.Title className="text-lg font-extrabold text-navy-900">{title}</Dialog.Title>
                                <Dialog.Description className="text-xs text-ink-soft">Choose options, then tap Show results. Closing discards unsubmitted changes.</Dialog.Description>
                            </div>
                            <Dialog.Close asChild>
                                <button type="button" aria-label="Close filters" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line hover:bg-muted">
                                    <X className="h-5 w-5" aria-hidden />
                                </button>
                            </Dialog.Close>
                        </header>

                        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
                            {hasCounts && <p className="mb-3 text-xs text-ink-soft">Option counts refer to the published directory, not this filtered result.</p>}
                            {activeChips(true)}
                            {draftChanged && <p role="status" className="mb-3 text-xs font-semibold text-navy-800">Your selection has not been applied yet.</p>}
                            {groups.length === 0 ? <p className="rounded-xl bg-muted p-3 text-sm text-ink-soft">No additional filters are available. Try another search or remove an existing selection.</p> : body('mobile')}
                        </div>
                        <div className="grid grid-cols-2 gap-2 border-t border-line bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                            <Button type="button" variant="outline" full onClick={clearAll}>Clear all</Button>
                            <Button type="button" variant="navy" full onClick={showResults}>Show results</Button>
                        </div>
                    </Dialog.Content>
                </Dialog.Portal>
            </Dialog.Root>
        </div>
    );
}
