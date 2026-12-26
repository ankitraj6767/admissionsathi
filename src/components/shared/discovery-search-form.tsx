import { Search } from 'lucide-react';

/** Native GET search keeps the existing directory URL and works without JS. */
export function DiscoverySearchForm({ action, query, label, placeholder, hidden, year, yearMin=1900 }: {
    action: string;
    query: string;
    label: string;
    placeholder: string;
    hidden?: Readonly<Record<string, string | undefined>>;
    year?: string;
    yearMin?: number;
}) {
    const inputId = `directory-query-${action.replace(/[^a-z]/g, '')}`;
    return (
        <form action={action} method="get" className="grid min-w-0 max-w-3xl gap-2 rounded-2xl border border-line bg-white p-2.5 shadow-card sm:flex sm:items-end">
            {Object.entries(hidden ?? {}).map(([name, value]) => value ? <input key={name} type="hidden" name={name} value={value} /> : null)}
            <div className="min-w-0 flex-1">
                <label htmlFor={inputId} className="mb-1 block px-1 text-xs font-bold text-navy-900">{label}</label>
                <div className="relative min-w-0">
                    <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-ink-soft" aria-hidden />
                    <input id={inputId} name="q" type="search" defaultValue={query} maxLength={80} placeholder={placeholder} className="min-h-11 w-full min-w-0 rounded-xl border border-line bg-white py-2 pl-9 pr-3 text-sm text-ink focus:border-navy-300" />
                </div>
            </div>
            <div className="flex min-w-0 flex-wrap items-end gap-2 sm:flex-nowrap">
                {year !== undefined ? <div className="min-w-0 flex-1 sm:w-[125px] sm:flex-none">
                    <label htmlFor={inputId + '-year'} className="mb-1 block px-1 text-xs font-bold text-navy-900">Year (optional)</label>
                    <input id={inputId + '-year'} name="year" type="number" inputMode="numeric" min={yearMin} max={2100} step={1} defaultValue={year} placeholder="Any year" className="min-h-11 w-full min-w-0 rounded-xl border border-line px-3 text-sm text-ink focus:border-navy-300" />
                </div> : null}
                <button type="submit" className="min-h-11 flex-1 rounded-xl bg-navy px-5 text-sm font-bold text-white hover:bg-navy-800 sm:flex-none">Search</button>
            </div>
        </form>
    );
}
