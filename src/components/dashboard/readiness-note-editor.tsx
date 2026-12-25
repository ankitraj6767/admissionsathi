'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { reloadReadinessNoteAction, saveReadinessNoteAction } from '@/actions/application-readiness.actions';
import { Button } from '@/components/ui/button';

export function ReadinessNoteEditor({ savedId, note, revision }: { savedId: string; note: string; revision: string }) {
    const [draft, setDraft] = useState(note);
    const [baseline, setBaseline] = useState(note);
    const [expected, setExpected] = useState(revision);
    const [pending, setPending] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState(false);
    const [conflict, setConflict] = useState(false);
    const [latest, setLatest] = useState<{ note: string; revision: string } | null>(null);
    const [loadingLatest, setLoadingLatest] = useState(false);
    const busy = pending || loadingLatest;
    const latestHeading = useRef<HTMLParagraphElement>(null);
    const draftField = useRef<HTMLTextAreaElement>(null);
    useEffect(() => { if (latest) latestHeading.current?.focus(); }, [latest]);
    const field = `readiness-note-${savedId}`;

    async function save(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy || conflict || latest || draft === baseline || draft.length > 600) return;
        setPending(true); setMessage(''); setError(false);
        try {
            const result = await saveReadinessNoteAction({ savedId, expectedRevision: expected, note: draft });
            if (!result.ok) {
                setError(true); setMessage(result.error);
                if (result.code === 'CONFLICT') setConflict(true);
            } else {
                setConflict(false); setLatest(null);
                setDraft(result.data.note); setBaseline(result.data.note); setExpected(result.data.revision);
                setMessage(result.message ?? 'Private next step saved.');
            }
        } catch {
            setError(true); setMessage('Your note could not be saved. Keep your draft and try again.');
        } finally { setPending(false); }
    }

    async function reload() {
        if (busy) return;
        setLoadingLatest(true); setMessage(''); setError(false); setLatest(null);
        try {
            const result = await reloadReadinessNoteAction(savedId);
            if (!result.ok) {
                setConflict(true); setError(true); setMessage(result.error);
                return;
            }
            // A failed save may have committed yet lost its response. Never
            // assume failure or overwrite the local draft; show latest value.
            setLatest(result.data);
            setConflict(true);
        } catch {
            setConflict(true); setError(true); setMessage('Could not load the latest account note. Your draft is still here. Try again.');
        } finally { setLoadingLatest(false); }
    }

    function resolve(useLatest: boolean) {
        if (!latest || busy) return;
        setBaseline(latest.note); setExpected(latest.revision);
        if (useLatest) setDraft(latest.note);
        setLatest(null); setConflict(false); setError(false);
        draftField.current?.focus();
        setMessage(useLatest ? 'Latest account note loaded.' : 'Draft kept. Review it, then save explicitly if you want to replace the latest account note.');
    }

    return (
        <form onSubmit={save} className="space-y-2.5 rounded-2xl border border-line bg-navy-50/35 p-3.5 sm:p-4">
            <label htmlFor={field} className="block text-sm font-extrabold text-navy-900">Your private next step</label>
            <p id={`${field}-hint`} className="text-xs leading-relaxed text-ink-soft">Saved to your account across devices. Note what you still need to check, not identification numbers, passwords, payment details or documents.</p>
            <textarea ref={draftField} id={field} aria-describedby={`${field}-hint ${field}-count`} rows={3} maxLength={600} value={draft} readOnly={busy}
                onChange={event => { if (!busy) setDraft(event.target.value); }}
                placeholder="Example: Confirm the programme eligibility and read the issuer notice before applying."
                className="w-full resize-y rounded-xl border border-line bg-white p-3 text-sm leading-relaxed text-ink outline-none focus:border-navy-400 focus:ring-2 focus:ring-navy-100" />
            <div className="flex flex-wrap items-center justify-between gap-2">
                <span id={`${field}-count`} className="text-xs text-ink-soft">{draft.length}/600 characters{draft.length > 600 ? ' — shorten to save' : ''}</span>
                <Button variant="navy" size="md" type="submit" loading={pending} disabled={busy || conflict || latest !== null || draft === baseline || draft.length > 600}>Save next step</Button>
            </div>
            {message ? <p role={error ? 'alert' : 'status'} className={error ? 'text-xs font-semibold text-red-alert' : 'text-xs font-semibold text-green'}>{message}</p> : null}
            {busy && <p role="status" className="text-xs text-ink-soft">{pending ? 'Saving your note…' : 'Checking the latest account note…'}</p>}
            {latest ? (
                <div className="space-y-2 rounded-xl border border-navy-100 bg-white p-3" aria-label="Review the latest account note">
                    <p ref={latestHeading} tabIndex={-1} className="text-sm font-bold text-navy-900 focus-visible:outline-2 focus-visible:outline-navy-600">Latest account note</p>
                    <p className="whitespace-pre-wrap break-words text-sm text-ink">{latest.note || '(No note saved)'}</p>
                    <p className="text-xs text-ink-soft">Your draft is still above. Choose to keep it for further editing, or replace it with the latest saved note. Keeping a draft does not save it.</p>
                    <div className="flex flex-wrap gap-2">
                        <Button type="button" size="md" variant="outlineNavy" className="h-auto min-h-11 whitespace-normal py-2" disabled={busy} onClick={() => resolve(false)}>Keep draft for review</Button>
                        <Button type="button" size="md" variant="outlineNavy" className="h-auto min-h-11 whitespace-normal py-2" disabled={busy} onClick={() => resolve(true)}>Use latest (discard draft)</Button>
                    </div>
                </div>
            ) : null}
            {(error || conflict) && !latest ? <Button type="button" size="md" variant="outlineNavy" className="h-auto min-h-11 whitespace-normal py-2" disabled={busy} onClick={reload}>Reload account notes without losing draft</Button> : null}
        </form>
    );
}
