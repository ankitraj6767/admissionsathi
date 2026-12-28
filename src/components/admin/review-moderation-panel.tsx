'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { MODERATION_STATUSES, type ModerationStatus } from '@/config/constants';
import { moderateReviewAction } from '@/actions/review.actions';
import { Button } from '@/components/ui/button';
import { Field, Select, Textarea, Checkbox } from '@/components/ui/field';

export function ReviewModerationPanel({ id, status, note, featured }: { id: string; status?: string; note?: string; featured?: boolean }) {
    const router = useRouter();
    const [decision, setDecision] = useState<ModerationStatus | ''>((MODERATION_STATUSES as readonly string[]).includes(status ?? '') ? status as ModerationStatus : '');
    const [internalNote, setInternalNote] = useState(note ?? '');
    const [isFeatured, setIsFeatured] = useState(status === 'approved' && featured === true);
    const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
    const [pending, startTransition] = useTransition();
    const mutation = useRef<'idle' | 'saving' | 'uncertain'>('idle');
    const [uncertain, setUncertain] = useState(false);
    const blocked = pending || uncertain;

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        if (!decision || blocked || mutation.current !== 'idle' || internalNote.length > 600) return;
        mutation.current = 'saving';
        setNotice(null);
        startTransition(async () => {
            try {
                const result = await moderateReviewAction({ id, moderationStatus: decision, moderationNote: internalNote, isFeatured: decision === 'approved' && isFeatured });
                setNotice({ ok: result.ok, text: result.ok ? 'Moderation decision saved. Verify the public page after its cache or deployment refresh.' : result.error });
                if (result.ok) router.refresh();
            } catch {
                // The server may already have saved the decision and updated
                // ratings. Do not replay the draft on an interrupted response.
                mutation.current = 'uncertain';
                setUncertain(true);
            } finally {
                if (mutation.current === 'saving') mutation.current = 'idle';
            }
        });
    };

    return (
        <section className="space-y-3 rounded-panel border border-line bg-white p-4 shadow-card" aria-labelledby="review-moderation-heading">
            <div>
                <h2 id="review-moderation-heading" className="text-lg font-extrabold text-navy-800">Moderation decision</h2>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">Approve, reject, hide or feature a submitted review using the guarded moderation workflow. Submitted author details, ratings and review text are not editable. Use Hide or Reject rather than deleting or rewriting a student review.</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-soft">The decision applies to the database and recalculates eligible college ratings. Deployed or cached public pages may require the existing authorized refresh procedure; verify actual visibility separately.</p>
            </div>
            <form onSubmit={submit} className="space-y-3">
                <Field label="Moderation status" htmlFor="moderation-status" required>
                    <Select id="moderation-status" required value={decision} disabled={blocked} onChange={event => {
                        const next = event.target.value as ModerationStatus | '';
                        setDecision(next);
                        if (next !== 'approved') setIsFeatured(false);
                    }} placeholder="Choose a moderation status" options={MODERATION_STATUSES.map(value => ({ value, label: value.replace(/_/g, ' ') }))} />
                </Field>
                <Field label="Internal moderation note" htmlFor="moderation-note" hint="Visible to authorized moderators only.">
                    <Textarea id="moderation-note" value={internalNote} disabled={blocked} rows={4} maxLength={600} onChange={event => setInternalNote(event.target.value)} />
                </Field>
                {internalNote.length > 600 ? <p role="alert" className="text-sm text-red-alert">Existing note exceeds the supported length; shorten it explicitly before submitting.</p> : null}
                <label className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <Checkbox id="moderation-featured" disabled={blocked || decision !== 'approved'} checked={isFeatured && decision === 'approved'} onChange={event => setIsFeatured(event.target.checked)} />
                    Feature this approved review
                </label>
                {uncertain ? <div role="alert" className="space-y-2 rounded-lg bg-orange-50 p-3 text-sm font-semibold text-ink">
                    <p>The moderation decision could not be confirmed. It may already have been saved. Your local draft is still shown; review the current record before making another decision.</p>
                    <Button type="button" variant="outline" size="sm" onClick={() => {
                        if (window.confirm('Reload the current review? Any unsaved local draft will be discarded.')) window.location.reload();
                    }}>Reload current review</Button>
                </div> : null}
                {notice ? <p role={notice.ok ? 'status' : 'alert'} className={'rounded-lg p-3 text-sm font-semibold ' + (notice.ok ? 'bg-green-50 text-green' : 'bg-red-50 text-red-alert')}>{notice.text}</p> : null}
                <Button type="submit" variant="primary" disabled={blocked || !decision || internalNote.length > 600} loading={pending} loadingText="Saving moderation…">Save moderation decision</Button>
            </form>
        </section>
    );
}
