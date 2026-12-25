'use client';

import { useId, useRef, useState } from 'react';
import type { PlanItem } from '@/lib/admission-planner';
import { downloadPlannerBackup, mergePlannerBackup, readPlannerBackupFile, type PlannerBackupMerge } from '@/lib/planner-backup';

const buttonStyle = 'inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-white px-3 py-2 text-sm font-bold text-navy-700 hover:bg-navy-50 disabled:opacity-50';

export function PlannerBackupPanel({ items, storageAvailable, getLatest, onRestore }: {
    items: PlanItem[] | null;
    storageAvailable: boolean;
    getLatest: () => PlanItem[];
    onRestore: (incoming: PlanItem[]) => PlannerBackupMerge;
}) {
    const heading = useId(), field = useId(), hint = useId();
    const sequence = useRef(0);
    const [preview, setPreview] = useState<PlanItem[] | null>(null);
    const [reading, setReading] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const proposed = preview && items ? mergePlannerBackup(items, preview) : null;

    async function selectFile(file: File | undefined) {
        const attempt = ++sequence.current;
        setPreview(null); setError(''); setMessage('');
        if (!file) { setReading(false); return; }
        setReading(true);
        let decoded: PlanItem[] | null;
        try { decoded = await readPlannerBackupFile(file); } catch { decoded = null; }
        if (attempt !== sequence.current) return;
        setReading(false);
        if (!decoded) { setError('Choose a valid Admission Sathi planner JSON backup, up to 256 KB. No plans changed.'); return; }
        setPreview(decoded);
    }

    function exportBackup() {
        setError(''); setMessage('');
        try {
            const latest = getLatest();
            if (!latest.length) { setError('No plans are available to back up.'); return; }
            downloadPlannerBackup(latest);
            setMessage('Planner backup generated on this device. Keep it private; it includes your college choices, personal dates, statuses and checklist progress.');
        } catch { setError('Could not create the backup file in this browser. Your planner has not changed.'); }
    }

    function restore() {
        if (!preview) return;
        setError(''); setMessage('');
        const result = onRestore(preview);
        if (!result.ok) { setError(result.error); return; }
        setMessage(`${result.added} plan${result.added === 1 ? '' : 's'} added; ${result.skipped} existing plan${result.skipped === 1 ? '' : 's'} kept unchanged.`);
        setPreview(null);
    }

    return (
        <section aria-labelledby={heading} className="space-y-3 rounded-panel border border-line bg-white p-4 shadow-card">
            <h2 id={heading} className="text-lg font-extrabold text-navy-800">Back up or restore your planner</h2>
            <p className="text-sm leading-relaxed text-ink-soft">Moving devices or browsers? Download a private JSON file with your personal plans, then select it here to restore missing plans. No account sync or upload takes place.</p>
            {!storageAvailable && <p className="rounded-xl bg-orange-50 p-3 text-sm font-semibold text-orange-700">Storage is unavailable. Download a backup before closing or reloading; restored changes may also remain session-only.</p>}
            <div className="flex flex-wrap items-start gap-2">
                <button type="button" className={buttonStyle} disabled={!items?.length} onClick={exportBackup}>Download planner backup (.json)</button>
                <div className="min-w-0 flex-1">
                    <label htmlFor={field} className="block text-sm font-bold text-ink">Choose planner backup file</label>
                    <input id={field} type="file" accept=".json,application/json" aria-describedby={hint}
                        disabled={items === null} className="mt-1 block w-full max-w-full rounded-xl border border-line p-2 text-sm file:mr-2 file:rounded-lg file:border-0 file:bg-navy-50 file:px-2 file:py-2 file:font-bold file:text-navy-700"
                        onChange={event => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; void selectFile(file); }} />
                    <p id={hint} className="mt-1 text-xs leading-relaxed text-ink-soft">Private file, up to 256 KB. Existing plans always win; restore never replaces or deletes any of them.</p>
                </div>
            </div>
            {reading && <p role="status" className="text-sm text-ink-soft">Reading selected file on this device…</p>}
            {preview && proposed && <div className="space-y-2 rounded-xl border border-line bg-navy-50/40 p-3">
                <h3 className="font-bold text-navy-900">Review backup before restoring</h3>
                <p className="text-sm text-ink-soft">{preview.length} valid plan{preview.length === 1 ? '' : 's'} in this file. {proposed.ok ? `${proposed.added} new; ${proposed.skipped} already in your browser. Existing progress stays unchanged.` : proposed.error}</p>
                <div className="flex flex-wrap gap-2">
                    <button type="button" className={buttonStyle} disabled={!proposed.ok || proposed.added === 0} onClick={restore}>Restore missing plans</button>
                    <button type="button" className={buttonStyle} onClick={() => { ++sequence.current; setPreview(null); setError(''); }}>Cancel restore</button>
                </div>
            </div>}
            {error && <p role="alert" className="text-sm font-semibold text-red-alert">{error}</p>}
            {message && <p role="status" className="text-sm font-semibold text-navy-700">{message}</p>}
        </section>
    );
}
