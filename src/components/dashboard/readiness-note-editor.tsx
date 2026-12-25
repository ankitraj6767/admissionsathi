'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { saveReadinessNoteAction } from '@/actions/application-readiness.actions';
import { Button } from '@/components/ui/button';

export function ReadinessNoteEditor({ savedId, note, revision }: { savedId: string; note: string; revision: string }) {
    const router = useRouter();
    const [draft, setDraft] = useState(note);
    const [baseline, setBaseline] = useState(note);
    const [expected, setExpected] = useState(revision);
    const [pending, setPending] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState(false);
    const field = `readiness-note-${savedId}`;

    async function save(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (pending || draft === baseline || draft.length > 600) return;
        setPending(true); setMessage(''); setError(false);
        try {
            const result = await saveReadinessNoteAction({ savedId, expectedRevision: expected, note: draft });
            if (!result.ok) {
                setError(true); setMessage(result.error);
            } else {
                setDraft(result.data.note); setBaseline(result.data.note); setExpected(result.data.revision);
                setMessage(result.message ?? 'Private next step saved.');
            }
        } catch {
            setError(true); setMessage('Your note could not be saved. Keep your draft and try again.');
        } finally { setPending(false); }
    }

    return (
        <form onSubmit={save} className="space-y-2.5 rounded-2xl border border-line bg-navy-50/35 p-3.5 sm:p-4">
            <label htmlFor={field} className="block text-sm font-extrabold text-navy-900">Your private next step</label>
            <p id={`${field}-hint`} className="text-xs leading-relaxed text-ink-soft">Saved to your account across devices. Note what you still need to check, not identification numbers, passwords, payment details or documents.</p>
            <textarea id={field} aria-describedby={`${field}-hint ${field}-count`} rows={3} maxLength={600} value={draft}
                onChange={event => setDraft(event.target.value)}
                placeholder="Example: Confirm the programme eligibility and read the issuer notice before applying."
                className="w-full resize-y rounded-xl border border-line bg-white p-3 text-sm leading-relaxed text-ink outline-none focus:border-navy-400 focus:ring-2 focus:ring-navy-100" />
            <div className="flex flex-wrap items-center justify-between gap-2">
                <span id={`${field}-count`} className="text-xs text-ink-soft">{draft.length}/600 characters{draft.length > 600 ? ' — shorten to save' : ''}</span>
                <Button variant="navy" size="sm" type="submit" loading={pending} disabled={draft === baseline || draft.length > 600}>Save next step</Button>
            </div>
            {message ? <p role={error ? 'alert' : 'status'} className={error ? 'text-xs font-semibold text-red-alert' : 'text-xs font-semibold text-green'}>{message}</p> : null}
            {error ? <button type="button" onClick={() => router.refresh()} className="text-xs font-bold text-navy-700 underline underline-offset-2">Reload account notes (copy your draft first)</button> : null}
        </form>
    );
}
