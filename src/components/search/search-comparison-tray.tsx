'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import { GitCompare, Plus, X } from 'lucide-react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { useComparison } from '@/hooks/use-comparison';
import { normalizeComparisonSlugs } from '@/lib/college-comparison';

type Tray = ReturnType<typeof useComparison>;
interface SearchComparisonContextValue {
    tray: Tray;
    names: Record<string, string>;
    message: string | null;
    change: (slug: string, name: string) => void;
}
const SearchComparisonContext = createContext<SearchComparisonContextValue | null>(null);
const control = 'inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600';

export function SearchComparisonProvider({ names, children }: { names: Record<string, string>; children: ReactNode }) {
    const tray = useComparison();
    const [message, setMessage] = useState<string | null>(null);
    function change(slug: string, name: string) {
        if (!tray.ready) return;
        const wasSelected = tray.has(slug);
        // 'add' is idempotent and reads the latest actual tray; never toggle
        // an unseen concurrent selection into the opposite of the UI intent.
        if (wasSelected) {
            tray.remove(slug);
            setMessage(`Removed ${name} from the comparison tray.`);
        } else {
            const result = tray.add(slug);
            setMessage(result.ok ? `Added ${name} to the comparison tray.` : result.error);
        }
    }
    return <SearchComparisonContext.Provider value={{ tray, names, message, change }}>{children}</SearchComparisonContext.Provider>;
}

export function SearchComparisonCandidate({ slug, name }: { slug: string; name: string }) {
    const context = useContext(SearchComparisonContext);
    if (!context) return null;
    const selected = context.tray.has(slug);
    return <button type="button" aria-pressed={selected} disabled={!context.tray.ready}
        aria-label={`${selected ? 'Remove' : 'Add'} ${name} ${selected ? 'from' : 'to'} comparison tray`}
        onClick={() => context.change(slug, name)}
        className={`${control} border ${selected ? 'border-orange-200 bg-orange-50 text-orange-700' : 'border-line bg-white text-navy-700 hover:border-navy-300'} disabled:opacity-60`}>
        {selected ? <X className="h-4 w-4 shrink-0" aria-hidden /> : <Plus className="h-4 w-4 shrink-0" aria-hidden />}
        {selected ? 'Remove from tray' : 'Add to compare tray'}
    </button>;
}

export function SearchComparisonSummary() {
    const context = useContext(SearchComparisonContext);
    if (!context) return null;
    const { tray, names, message } = context;
    const slugs = normalizeComparisonSlugs(tray.slugs);
    const full = slugs.length >= tray.max;
    return <section aria-labelledby="search-compare-heading" className="rounded-panel border border-navy-100 bg-navy-50/60 p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
                <h2 id="search-compare-heading" className="flex flex-wrap items-center gap-2 text-sm font-extrabold text-navy-900">
                    <GitCompare className="h-4 w-4 shrink-0" aria-hidden /> Build a comparison shortlist
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-ink-soft">Add colleges as you research. Review them together without opening each result. Your tray is for this browser, not your account.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
                <span aria-live="polite" className="rounded-pill border border-navy-100 bg-white px-3 py-1 text-sm font-bold text-navy-800">{tray.ready ? `${slugs.length}/${tray.max} selected` : 'Loading tray…'}</span>
                {tray.ready && slugs.length > 0 && <Link href={`/compare-colleges?colleges=${slugs.map(encodeURIComponent).join(',')}`} className={`${control} bg-navy text-white hover:bg-navy-800`}>Review comparison →</Link>}
            </div>
        </div>
        {tray.ready && tray.storageAvailable === false && <p className="mt-2 rounded-xl border border-orange-200 bg-orange-50 p-2 text-xs leading-relaxed text-orange-800">Browser storage is blocked or unreadable. Tray changes remain in this session only and may be lost on reload.</p>}
        {slugs.length > 0 && <ul aria-label="Selected comparison colleges" className="mt-3 flex min-w-0 flex-wrap gap-1.5">
            {slugs.map(slug => {
                const label = Object.hasOwn(names, slug) ? names[slug] : slug;
                return <li key={slug} className="flex min-w-0 max-w-full items-center gap-1 rounded-xl border border-line bg-white pl-3 text-xs font-semibold text-ink">
                    <span className="min-w-0 break-words [overflow-wrap:anywhere]">{label}</span>
                    <button type="button" onClick={() => context.change(slug, label)} aria-label={`Remove ${label} from selected colleges`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-navy-700 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-navy-600"><X className="h-4 w-4" aria-hidden /></button>
                </li>;
            })}
        </ul>}
        {full && <p className="mt-2 text-xs font-semibold text-ink-soft">Tray full. Remove a selected college before adding another.</p>}
        {message && <p role="status" className="mt-2 text-xs font-semibold text-navy-800">{message}</p>}
    </section>;
}
