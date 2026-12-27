'use client';

import { useRef, useState, useTransition } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowUpDown, ArrowUp, ArrowDown, Loader2, Pencil, Eye, Search, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { Pagination } from '@/components/shared/pagination';
import { deleteResourceAction, bulkStatusAction } from '@/actions/admin/crud.actions';
import { cn, formatCompactINR, formatDate } from '@/lib/utils';
import type { AdminColumn } from '@/config/admin-resources';

export interface DataTableProps {
    resourceKey: string;
    titleField: string;
    columns: AdminColumn[];
    rows: Record<string, unknown>[];
    page: number;
    totalPages: number;
    total: number;
    pageSize: number;
    statusOptions?: string[];
    bulkStatusOptions?: string[];
    canUpdate: boolean;
    canDelete: boolean;
    softDelete?: boolean;
    filters: { q?: string; status?: string; sort?: string; order?: 'asc' | 'desc' };
}

function readPath(row: Record<string, unknown>, path: string): unknown {
    return path.split('.').reduce<unknown>((value, key) => {
        if (value && typeof value === 'object') return (value as Record<string, unknown>)[key];
        return undefined;
    }, row);
}

function renderCell(column: AdminColumn, row: Record<string, unknown>) {
    const value = readPath(row, column.name);
    if (value === undefined || value === null || value === '') return <span className="text-ink-soft">—</span>;

    switch (column.type) {
        case 'badge':
            return Array.isArray(value) ? (
                <span className="flex flex-wrap gap-1">
                    {value.slice(0, 2).map((item) => (
                        <Badge key={String(item)} tone="neutral">
                            {String(item).replace(/_/g, ' ')}
                        </Badge>
                    ))}
                </span>
            ) : (
                <Badge
                    tone={
                        value === 'published' || value === 'active' || value === 'approved'
                            ? 'green'
                            : value === 'draft' || value === 'pending' || value === 'requested'
                                ? 'amber'
                                : value === 'archived' || value === 'rejected' || value === 'cancelled'
                                    ? 'red'
                                    : 'neutral'
                    }
                >
                    {String(value).replace(/_/g, ' ')}
                </Badge>
            );
        case 'currency':
            return <span className="font-semibold">{formatCompactINR(Number(value))}</span>;
        case 'date':
            return <span className="text-ink-soft">{formatDate(value as string)}</span>;
        case 'boolean':
            return value ? <Badge tone="green">Yes</Badge> : <Badge tone="neutral">No</Badge>;
        case 'number':
            return <span className="font-semibold">{Number(value).toLocaleString('en-IN')}</span>;
        default:
            return <span className="truncate">{String(value)}</span>;
    }
}

/** Global server sort, visible-page selection and explicit bulk confirmation. */
export function DataTable({
    resourceKey, titleField, columns, rows, page, totalPages, total, pageSize,
    statusOptions = [], bulkStatusOptions = [], canUpdate, canDelete, softDelete, filters,
}: DataTableProps) {
    const router = useRouter();
    const searchParams = useSearchParams();
    // A search draft belongs to the committed list location, not just its
    // query string. Back/Forward can revisit the same query after navigation;
    // never resurrect unsubmitted text from a previous list context.
    const queryScope = JSON.stringify([resourceKey, page, pageSize, filters.q ?? '', filters.status ?? '', filters.sort ?? '', filters.order ?? '']);
    const [draft, setDraft] = useState({ scope: queryScope, value: filters.q ?? '' });
    if (draft.scope !== queryScope) setDraft({ scope: queryScope, value: filters.q ?? '' });
    const term = draft.scope === queryScope ? draft.value : filters.q ?? '';
    const [selected, setSelected] = useState<string[]>([]);
    const [bulkStatus, setBulkStatus] = useState('');
    const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
    const [pending, startTransition] = useTransition();
    const mutationInFlight = useRef(false);
    const [uncertainMutation, setUncertainMutation] = useState(false);
    const bulkEnabled = canUpdate && bulkStatusOptions.length > 0;
    const isClosedRow = (row: Record<string, unknown>) => resourceKey === 'users' && row.closedAccount === true;
    const isHistoricalRanking = (row: Record<string, unknown>) => resourceKey === 'rankings' && row.historicalRankingLocked === true;
    const rowIds = rows.filter(row => !isClosedRow(row) && !isHistoricalRanking(row)).map((row) => String(row._id));
    // The same mounted table can receive a different committed result from
    // pagination links, browser history or permission/record changes. Never
    // revive a bulk selection from an older result, even if its IDs reappear.
    const selectionScope = JSON.stringify([
        resourceKey, page, pageSize, filters.q ?? '', filters.status ?? '',
        filters.sort ?? '', filters.order ?? '', bulkEnabled, bulkStatusOptions, rowIds,
    ]);
    const [previousSelectionScope, setPreviousSelectionScope] = useState(selectionScope);
    if (previousSelectionScope !== selectionScope) {
        setPreviousSelectionScope(selectionScope);
        setSelected([]);
        setBulkStatus('');
        setNotice(null);
    }
    const selectedIds = bulkEnabled && previousSelectionScope === selectionScope ? selected.filter((id) => rowIds.includes(id)) : [];
    const allSelected = rowIds.length > 0 && selectedIds.length === rowIds.length;
    const columnCount = columns.length + (bulkEnabled ? 1 : 0) + 1;

    const navigate = (change: (params: URLSearchParams) => void) => {
        const params = new URLSearchParams(searchParams?.toString() ?? '');
        change(params);
        params.delete('page');
        setSelected([]);
        setBulkStatus('');
        setNotice(null);
        const query = params.toString();
        startTransition(() => router.push('/admin/' + resourceKey + (query ? '?' + query : '')));
    };

    // A rejected request can mean that a mutation reached the server but
    // its response was interrupted. Never silently retry, report failure as
    // definite, or leave old selected records ready for a second submission.
    const writesBlocked = pending || uncertainMutation;
    const runMutation = (operation: () => Promise<void>) => {
        if (mutationInFlight.current || writesBlocked) return;
        mutationInFlight.current = true;
        startTransition(async () => {
            try {
                await operation();
            } catch {
                setSelected([]);
                setBulkStatus('');
                setNotice(null);
                setUncertainMutation(true);
            } finally {
                mutationInFlight.current = false;
            }
        });
    };

    const applyBulk = () => {
        if (!bulkEnabled || !selectedIds.length || !bulkStatusOptions.includes(bulkStatus) || writesBlocked || mutationInFlight.current) return;
        if (!window.confirm('Set status to ' + bulkStatus.replace(/_/g, ' ') + ' for ' + selectedIds.length + ' selected record(s) on this page?')) return;
        runMutation(async () => {
            const result = await bulkStatusAction(resourceKey, { ids: selectedIds, status: bulkStatus });
            setNotice({ ok: result.ok, text: result.ok ? (result.message ?? 'Updated.') : result.error });
            if (result.ok) { setSelected([]); setBulkStatus(''); }
            router.refresh();
        });
    };

    const remove = (row: Record<string, unknown>, label: string) => {
        if (!canDelete || writesBlocked || mutationInFlight.current || !window.confirm(softDelete ? 'Remove ' + label + ' from active records?' : 'Permanently delete ' + label + '?')) return;
        runMutation(async () => {
            const result = await deleteResourceAction(resourceKey, String(row._id));
            setNotice({ ok: result.ok, text: result.ok ? (result.message ?? 'Deleted.') : result.error });
            if (result.ok) setSelected((previous) => previous.filter((id) => id !== String(row._id)));
            router.refresh();
        });
    };

    const clearFilters = () => navigate((params) => { params.delete('q'); params.delete('status'); });
    const sorted = filters.sort ? columns.find((column) => column.name === filters.sort) : undefined;

    return (
        <section aria-label="Manage records" className="min-w-0 rounded-panel border border-line bg-white shadow-card">
            <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
                <form onSubmit={(event) => { event.preventDefault(); navigate((params) => { if (term.trim()) params.set('q', term.trim()); else params.delete('q'); }); }}
                    className="relative min-w-[min(100%,220px)] flex-1">
                    <Search className="pointer-events-none absolute left-3 top-4 h-4 lg:top-3 w-4 text-ink-soft" aria-hidden />
                    <input value={term} onChange={(event) => setDraft({ scope: queryScope, value: event.target.value })}
                        placeholder="Search records…" aria-label="Search records" maxLength={120}
                        className="h-12 w-full rounded-xl lg:h-10 border border-line bg-page pl-9 pr-20 text-sm outline-none focus:border-navy-300" />
                    <button type="submit" aria-label="Submit record search" disabled={pending} className="absolute right-1 top-0.5 h-11 rounded-lg lg:top-1 lg:h-8 bg-white px-2 text-xs font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-500">Search</button>
                </form>
                {statusOptions.length ? <select aria-label="Filter by status" value={filters.status ?? ''} disabled={pending}
                    onChange={(event) => navigate((params) => { if (event.target.value) params.set('status', event.target.value); else params.delete('status'); })}
                    className="h-11 max-w-full rounded-xl border border-line px-3 lg:h-10 text-xs outline-none focus:border-navy-300">
                    <option value="">All statuses</option>{statusOptions.map((status) => <option key={status} value={status}>{status.replace(/_/g, ' ')}</option>)}
                </select> : null}
                {filters.q || filters.status ? <Button type="button" variant="ghost" size="sm" className="h-11 lg:h-9" onClick={clearFilters} disabled={pending}>Clear filters</Button> : null}
                {pending ? <Loader2 className="h-4 w-4 animate-spin text-ink-soft" aria-label="Updating" /> : null}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-page/30 px-3 py-2 text-xs text-ink-soft">
                <span>{total.toLocaleString('en-IN')} matching record{total === 1 ? '' : 's'} · {sorted ? 'Sorted by ' + sorted.label + ' (' + (filters.order === 'desc' ? 'descending' : 'ascending') + ')' : 'Default order'}</span>
                {bulkEnabled ? <span className="sr-only" aria-live="polite" aria-atomic="true">{selectedIds.length ? selectedIds.length + ' selected on this page' : 'No records selected'}</span> : null}
                {sorted ? <button type="button" onClick={() => navigate((params) => { params.delete('sort'); params.delete('order'); })} className="inline-flex min-h-11 items-center font-semibold text-navy-700 underline lg:min-h-0">Reset sort</button> : null}
            </div>
            {bulkEnabled && selectedIds.length > 0 ? <div className="flex flex-wrap items-center gap-2 border-b border-orange-100 bg-orange-50 px-3 py-2">
                <span className="text-xs font-bold text-orange-700">{selectedIds.length} selected on this page</span>
                <select aria-label="Bulk set status" value={bulkStatus} onChange={(event) => setBulkStatus(event.target.value)} disabled={pending}
                    className="h-11 max-w-full rounded-xl border border-orange-200 lg:h-9 bg-white px-2 text-xs"><option value="">Choose status…</option>{bulkStatusOptions.map((status) => <option key={status} value={status}>{status.replace(/_/g, ' ')}</option>)}</select>
                <Button type="button" size="sm" className="h-11 lg:h-9" onClick={applyBulk} disabled={!bulkStatus || writesBlocked}>Apply to selected</Button>
                <Button type="button" size="sm" variant="ghost" className="h-11 lg:h-9" onClick={() => { setSelected([]); setBulkStatus(''); }} disabled={pending}>Clear selection</Button>
            </div> : null}

            {uncertainMutation ? <div role="alert" className="space-y-2 border-b border-orange-200 bg-orange-50 p-3 text-sm text-ink">
                <p>The last record change could not be confirmed. It may already have been saved. Reload and review the current records before making another change.</p>
                <Button type="button" variant="outline" size="sm" onClick={() => window.location.reload()}>Reload current records</Button>
            </div> : null}
            {notice ? <p role={notice.ok ? 'status' : 'alert'} className={cn('border-b px-3 py-2 text-xs font-semibold', notice.ok ? 'border-green/25 bg-green-50 text-green' : 'border-red-100 bg-red-50 text-red-alert')}>{notice.text}</p> : null}

            <p className="border-b border-line bg-page/30 px-3 py-2 text-xs text-ink-soft lg:hidden">Swipe across the table or use the arrow keys when the table is focused to see more columns and the actions on the right.</p>
            <div className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-navy-500" role="region" tabIndex={0} aria-label="Records table, scroll horizontally for more columns">
                <table className="w-full min-w-[540px] text-left text-[12.5px]">
                    <caption className="sr-only">Matching records. Column headers sort all matching records, not just the current page.</caption>
                    <thead><tr className="border-b border-line bg-page/50">
                        {bulkEnabled ? <th scope="col" className="w-12 px-1 py-2 lg:p-3">
                            <label className="inline-flex h-11 w-11 cursor-pointer items-center justify-center lg:h-4 lg:w-4">
                            <input type="checkbox" aria-label="Select all records on this page" checked={allSelected} disabled={!rowIds.length || writesBlocked}
                                ref={(node) => { if (node) node.indeterminate = selectedIds.length > 0 && !allSelected; }}
                                onChange={(event) => setSelected(event.target.checked ? rowIds : [])} className="h-4 w-4 accent-orange" />
                            </label>
                        </th> : null}
                        {columns.map((column) => {
                            const active = filters.sort === column.name;
                            const direction = active && filters.order === 'asc' ? 'desc' : 'asc';
                            const SortIcon = active ? filters.order === 'desc' ? ArrowDown : ArrowUp : ArrowUpDown;
                            return <th scope="col" key={column.name} aria-sort={active ? filters.order === 'desc' ? 'descending' : 'ascending' : 'none'}
                                className="whitespace-nowrap px-3 py-3 text-[10.5px] font-extrabold uppercase tracking-wide text-ink-soft">
                                <button type="button" aria-label={'Sort by ' + column.label + ' ' + (direction === 'asc' ? 'ascending' : 'descending')} disabled={pending}
                                    onClick={() => navigate((params) => { params.set('sort', column.name); params.set('order', direction); })}
                                    className="inline-flex min-h-11 min-w-11 items-center gap-1.5 lg:min-h-8 lg:min-w-0 rounded-md text-left hover:text-navy-700 focus-visible:outline-2 focus-visible:outline-navy-500">
                                    {column.label}<SortIcon className={cn('h-3.5 w-3.5', active && 'text-orange')} aria-hidden />
                                </button>
                            </th>;
                        })}
                        <th scope="col" className="lg:sticky lg:right-0 lg:z-[1] bg-page px-3 py-3 text-right text-[10.5px] font-extrabold uppercase tracking-wide text-ink-soft">Actions</th>
                    </tr></thead>
                    <tbody>
                        {rows.length === 0 ? <tr><td colSpan={columnCount} className="px-5 py-12 text-center">
                            <Search className="mx-auto mb-3 h-7 w-7 text-ink-soft" aria-hidden />
                            <p className="text-sm font-bold text-navy-800">{total > 0 ? 'This page has no records' : filters.q || filters.status ? 'No records match these filters' : 'No records found'}</p>
                            <p className="mt-1 text-xs text-ink-soft">{total > 0 ? 'Return to the first page to see matching records.' : filters.q || filters.status ? 'Try another search or clear your filters.' : 'Records will appear here when available.'}</p>
                            {total > 0 ? <Button type="button" size="sm" variant="outline" className="mt-3 h-11 lg:h-9" onClick={() => navigate(() => undefined)}>First page</Button> : filters.q || filters.status ? <Button type="button" size="sm" variant="outline" className="mt-3 h-11 lg:h-9" onClick={clearFilters}>Clear filters</Button> : null}
                        </td></tr> : rows.map((row) => {
                            const id = String(row._id);
                            const label = String(readPath(row, titleField) || id);
                            const checked = selectedIds.includes(id);
                            const closed = isClosedRow(row);
                            const pinned = isHistoricalRanking(row);
                            const rowEditable = canUpdate && !closed;
                            return <tr key={id} className={cn('border-b border-line/70 last:border-0 hover:bg-page/50', checked && 'bg-orange-50/40')}>
                                {bulkEnabled ? <td className="px-1 py-2 lg:p-3"><label className="inline-flex h-11 w-11 cursor-pointer items-center justify-center lg:h-4 lg:w-4"><input type="checkbox" aria-label={'Select ' + label} checked={checked} disabled={writesBlocked || closed || pinned}
                                    onChange={(event) => setSelected((previous) => event.target.checked ? [...new Set([...previous.filter((key) => rowIds.includes(key)), id])] : previous.filter((key) => key !== id))}
                                    className="h-4 w-4 accent-orange" /></label></td> : null}
                                {columns.map((column) => <td key={column.name} className="max-w-[250px] break-words px-3 py-3">{renderCell(column, row)}</td>)}
                                <td className="lg:sticky lg:right-0 bg-white px-2 py-2 text-right">
                                    <span className="inline-flex items-center gap-1">
                                        <Link href={'/admin/' + resourceKey + '/' + id} aria-label={(rowEditable ? 'Edit ' : 'View ') + label}
                                            className="inline-flex h-11 min-w-11 items-center justify-center gap-1 rounded-lg border border-line px-2 font-semibold lg:h-9 lg:min-w-0 text-navy-700 hover:border-navy-300 focus-visible:outline-2 focus-visible:outline-navy-500">
                                            {rowEditable ? <Pencil className="h-3.5 w-3.5" aria-hidden /> : <Eye className="h-3.5 w-3.5" aria-hidden />}
                                            <span className="hidden sm:inline">{rowEditable ? 'Edit' : 'View'}</span>
                                        </Link>
                                        {closed ? <Badge tone="red">Self-closed</Badge> : null}
                                        {pinned ? <Badge tone="neutral">Source-pinned</Badge> : null}
                                        {canDelete && !closed && !pinned ? <button type="button" aria-label={'Delete ' + label} title={'Delete ' + label} disabled={writesBlocked} onClick={() => remove(row, label)}
                                            className="inline-flex h-11 w-11 items-center justify-center rounded-lg lg:h-9 lg:w-9 border border-line text-ink-soft hover:border-red-alert/40 hover:text-red-alert disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-red-alert">
                                            <Trash2 className="h-4 w-4" aria-hidden />
                                        </button> : null}
                                    </span>
                                </td>
                            </tr>;
                        })}
                    </tbody>
                </table>
            </div>
            <div className="border-t border-line p-3">
                <Pagination basePath={'/admin/' + resourceKey} params={Object.fromEntries(searchParams?.entries() ?? [])} page={page} totalPages={totalPages} total={total} pageSize={pageSize} />
            </div>
        </section>
    );
}
