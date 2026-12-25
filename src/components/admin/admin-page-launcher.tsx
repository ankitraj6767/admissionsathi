'use client';

import { useRef, useState } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { Icon } from '@/components/ui/icon';
import { searchAdminNavigation } from '@/lib/admin/navigation';
import type { AdminNavGroup } from '@/config/admin-nav';
import { AdminDialog } from './admin-dialog';

export function AdminPageLauncher({ groups, onClose }: { groups: AdminNavGroup[]; onClose: () => void }) {
    const [query, setQuery] = useState('');
    const listRef = useRef<HTMLUListElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const results = searchAdminNavigation(groups, query);

    function keyboard(event: React.KeyboardEvent) {
        const items = Array.from(listRef.current?.querySelectorAll<HTMLAnchorElement>('a[href]') ?? []);
        if (!items.length) return;
        const index = items.findIndex((item) => document.activeElement === item);
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const next = event.key === 'ArrowDown' ? index + 1 : index < 0 ? items.length - 1 : index - 1;
            if (next < 0) inputRef.current?.focus();
            else items[Math.min(next, items.length - 1)]?.focus();
        } else if (event.key === 'Enter' && document.activeElement === inputRef.current) {
            event.preventDefault();
            items[0]?.click();
        }
    }

    return <AdminDialog id="admin-page-launcher" title="Find an admin page" onClose={onClose}>
        <div className="min-h-0" onKeyDown={keyboard}>
            <div className="p-3">
                <label htmlFor="admin-page-query" className="sr-only">Search admin pages</label>
                <div className="relative">
                    <Icon name="Search" className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-ink-soft" />
                    <input id="admin-page-query" ref={inputRef} data-admin-focus value={query} onChange={(event) => setQuery(event.target.value)}
                        placeholder="Search pages, e.g. exams, leads, media…" type="search"
                        className="h-11 w-full rounded-xl border border-line bg-page pl-10 pr-3 text-sm outline-none focus:border-navy-400 focus:ring-2 focus:ring-navy-100" />
                </div>
                <p aria-live="polite" className="mt-2 text-xs text-ink-soft">{results.length} accessible page{results.length === 1 ? '' : 's'}{query.trim() ? ' matching your search' : ''}</p>
            </div>
            <ul ref={listRef} aria-label="Matching admin pages" className="max-h-[48dvh] overflow-y-auto px-3 pb-3">
                {results.map((item) => <li key={item.href}>
                    <Link href={item.href} onClick={onClose} className="flex min-h-13 items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-page focus-visible:bg-page focus-visible:outline-2 focus-visible:outline-navy-500">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-700"><Icon name={item.icon} className="h-4 w-4" /></span>
                        <span className="min-w-0 flex-1"><span className="block text-sm font-bold text-navy-800">{item.label}</span><span className="block text-xs text-ink-soft">{item.group}</span></span>
                        <Icon name="ChevronRight" className="h-4 w-4 text-ink-soft" />
                    </Link>
                </li>)}
            </ul>
            {results.length === 0 ? <div className="px-6 pb-8 pt-3 text-center"><p className="font-bold text-navy-800">No accessible pages match.</p><p className="mt-1 text-xs text-ink-soft">Try a different page or workspace name.</p></div> : null}
        </div>
        <p className="border-t border-line bg-page px-4 py-2 text-[11px] text-ink-soft">↑ ↓ to navigate · Enter to open · Esc to close</p>
    </AdminDialog>;
}
