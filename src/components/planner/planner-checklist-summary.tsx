'use client';

import { useId, useState } from 'react';
import { sortPlans, type PlanItem } from '@/lib/admission-planner';
import { buildPlannerChecklistSummary, downloadPlannerChecklistSummary } from '@/lib/planner-checklist-summary';

const buttonStyle = 'inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-white px-3 py-2 text-sm font-bold text-navy-700 hover:bg-navy-50 disabled:opacity-50';

export function PlannerChecklistSummary({ items, getLatest }: {
    items: PlanItem[] | null;
    getLatest: () => PlanItem[];
}) {
    const heading = useId(), previewId = useId();
    const [selected, setSelected] = useState<Set<string>>(() => new Set());
    const [includeDates, setIncludeDates] = useState(false);
    const [includeStatus, setIncludeStatus] = useState(false);
    const [preview, setPreview] = useState<string | null>(null);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const options = { includeDates, includeStatus };
    const current = items ? buildPlannerChecklistSummary(items, selected, options) : null;
    // Removed plans may not regain selection after reappearing from another tab.
    if (items && [...selected].some(id => !items.some(item => item.id === id))) {
        setSelected(new Set([...selected].filter(id => items.some(item => item.id === id))));
        setPreview(null);
        setMessage(''); setError('A selected plan was removed. Review your selection again.');
    } else if (preview && current !== preview) {
        setPreview(null);
        setMessage(''); setError('Selected checklist details changed. Prepare a fresh preview before downloading.');
    }

    function resetPreview() {
        setPreview(null); setError(''); setMessage('');
    }

    function review() {
        resetPreview();
        const latest = buildPlannerChecklistSummary(getLatest(), selected, options);
        if (!latest) { setError('Selected plans changed or are unavailable. Choose the current plans again.'); return; }
        setPreview(latest);
        setMessage('Preview ready. Review the exact text before downloading.');
    }

    function download() {
        if (!preview) return;
        const latest = buildPlannerChecklistSummary(getLatest(), selected, options);
        if (!latest || latest !== preview) {
            setPreview(null); setMessage('');
            setError('Selected checklist details changed. Prepare a fresh preview before downloading.');
            return;
        }
        try {
            downloadPlannerChecklistSummary(preview);
            setError('');
            setMessage('Local text download requested. Open the file to print it or share it yourself.');
        } catch {
            setError('Could not download the file. You can still select and copy the preview; your planner has not changed.');
        }
    }

    return <section aria-labelledby={heading} className="space-y-3 rounded-panel border border-line bg-white p-4 shadow-card">
        <h2 id={heading} className="text-lg font-extrabold text-navy-800">Print or take a checklist copy</h2>
        <p className="text-sm leading-relaxed text-ink-soft">Choose only the plans you want in a readable offline text file. Your college and programme names and self-marked checklist progress will be included. Personal target dates and application status are optional. Nothing is uploaded, shared, or printed automatically.</p>
        {items === null ? <p className="text-sm text-ink-soft">Checklist options load with your planner.</p>
            : !items.length ? <p className="text-sm text-ink-soft">Add a college plan first.</p>
            : <>
                <fieldset>
                    <legend className="font-bold text-ink">Choose plans to include ({selected.size} selected)</legend>
                    <div className="max-h-72 space-y-1 overflow-y-auto rounded-xl border border-line p-2">
                        {sortPlans(items).map(item => <label key={item.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-navy-50">
                            <input type="checkbox" className="h-5 w-5 shrink-0 accent-navy-700" checked={selected.has(item.id)}
                                onChange={event => {
                                    const next = new Set(selected);
                                    if (event.target.checked) next.add(item.id); else next.delete(item.id);
                                    setSelected(next); resetPreview();
                                }} />
                            <span className="min-w-0 break-words font-semibold">{item.college}{item.programme ? ` — ${item.programme}` : ''}</span>
                        </label>)}
                    </div>
                </fieldset>
                <fieldset>
                    <legend className="font-bold text-ink">Optional personal details</legend>
                    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                        <input type="checkbox" className="h-5 w-5 accent-navy-700" checked={includeDates}
                            onChange={event => { setIncludeDates(event.target.checked); resetPreview(); }} />
                        Include my personal target dates
                    </label>
                    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                        <input type="checkbox" className="h-5 w-5 accent-navy-700" checked={includeStatus}
                            onChange={event => { setIncludeStatus(event.target.checked); resetPreview(); }} />
                        Include my self-recorded application status
                    </label>
                </fieldset>
                <button type="button" className={buttonStyle} disabled={selected.size === 0} onClick={review}>Preview checklist copy</button>
            </>}
        {preview && <div className="space-y-2">
            <label htmlFor={previewId} className="font-bold text-ink">Exact file preview (read-only)</label>
            <textarea id={previewId} readOnly value={preview} rows={10} className="block w-full min-w-0 rounded-xl border border-line bg-muted p-3 font-mono text-xs leading-relaxed text-ink" />
            <p className="text-xs text-ink-soft">Keep the file private unless you choose to share it. Open the text file in a text editor to print it.</p>
            <div className="flex flex-wrap gap-2">
                <button type="button" className={buttonStyle} onClick={download}>Download reviewed checklist (.txt)</button>
                <button type="button" className={buttonStyle} onClick={resetPreview}>Close preview</button>
            </div>
        </div>}
        {error && <p role="alert" className="text-sm font-semibold text-red-alert">{error}</p>}
        {message && <p role="status" className="text-sm font-semibold text-navy-700">{message}</p>}
    </section>;
}
