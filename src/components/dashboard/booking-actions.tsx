'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarClock, Star, X } from 'lucide-react';
import { cancelBookingAction, rescheduleBookingAction, submitBookingFeedbackAction } from '@/actions/counselling.actions';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/field';
import { parseStudentIstTime } from '@/lib/counselling/student-booking-time';
import { cn } from '@/lib/utils';

type Mode = 'none' | 'reschedule' | 'cancel' | 'review';

/** Student-initiated controls delegate to the existing server actions. */
export function BookingActions({ bookingId, expectedRevision, canModify, canReview }: {
    bookingId: string;
    expectedRevision?: string;
    canModify: boolean;
    canReview: boolean;
}) {
    const router = useRouter();
    const [mode, setMode] = useState<Mode>('none');
    const [formRevision, setFormRevision] = useState<string | undefined>();
    const [value, setValue] = useState('');
    const [rating, setRating] = useState(0);
    const [message, setMessage] = useState<{ text: string; error: boolean; refresh?: boolean } | null>(null);
    const [pending, startTransition] = useTransition();

    const stale = (mode === 'cancel' || mode === 'reschedule') && (!formRevision || formRevision !== expectedRevision || !canModify);
    const changeMode = (next: Mode) => {
        setFormRevision(next === 'reschedule' || next === 'cancel' ? expectedRevision : undefined);
        setMode(mode === next ? 'none' : next);
        setValue('');
        setRating(0);
        setMessage(null);
    };

    const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string; code?: string }>) =>
        startTransition(async () => {
            try {
                const result = await fn();
                setMessage({ text: result.ok ? result.message ?? 'Done.' : result.error ?? 'Something went wrong.', error: !result.ok, refresh: !result.ok && result.code === 'CONFLICT' });
                if (result.ok) {
                    setMode('none');
                    setValue('');
                    setRating(0);
                    router.refresh();
                }
            } catch {
                setMessage({ text: 'Could not complete the request. Please try again.', error: true });
            }
        });

    return (
        <div className="flex w-full min-w-0 flex-wrap items-center gap-2">
            {canModify && expectedRevision ? (
                <>
                    <Button type="button" variant="outline" size="md" disabled={pending} aria-expanded={mode === 'reschedule'} onClick={() => changeMode('reschedule')}>
                        <CalendarClock className="h-4 w-4" aria-hidden />Request new time
                    </Button>
                    <Button type="button" variant="ghost" size="md" disabled={pending} aria-expanded={mode === 'cancel'} onClick={() => changeMode('cancel')}>
                        <X className="h-4 w-4" aria-hidden />Cancel booking
                    </Button>
                </>
            ) : null}
            {canReview ? <Button type="button" variant="soft" size="md" disabled={pending} aria-expanded={mode === 'review'} onClick={() => changeMode('review')}><Star className="h-4 w-4" aria-hidden />Rate session</Button> : null}

            {mode === 'reschedule' ? (
                <form className="w-full min-w-0 space-y-2 rounded-xl border border-line bg-muted/35 p-3" onSubmit={(event) => {
                    event.preventDefault();
                    if (stale || pending) return;
                    const time = parseStudentIstTime(value).getTime();
                    if (!Number.isFinite(time) || time <= Date.now()) {
                        setMessage({ text: 'Choose a valid future date and time.', error: true });
                        return;
                    }
                    run(() => rescheduleBookingAction({ bookingId, expectedRevision: formRevision, scheduledAt: new Date(time).toISOString() }));
                }}>
                    <label htmlFor={`resched-${bookingId}`} className="block text-sm font-bold text-navy-900">Preferred new date and time</label>
                    <p className="text-xs leading-relaxed text-ink-soft">Enter India Standard Time (IST, UTC+5:30), regardless of your device’s time zone. Changing the time returns the booking to requested status until the team confirms availability.</p>
                    <Input id={`resched-${bookingId}`} type="datetime-local" value={value} onChange={event => setValue(event.target.value)} required disabled={pending} className="max-w-full sm:max-w-[300px]" />
                    <div className="flex flex-wrap gap-2">
                        <Button type="submit" size="md" variant="navy" loading={pending} disabled={stale || pending}>Send time request</Button>
                        <Button type="button" size="md" variant="outline" disabled={pending} onClick={() => changeMode('none')}>Keep booking</Button>
                    </div>
                </form>
            ) : null}

            {mode === 'cancel' ? (
                <form className="w-full min-w-0 space-y-2 rounded-xl border border-orange-100 bg-orange-50/50 p-3" onSubmit={(event) => {
                    event.preventDefault();
                    if (stale || pending) return;
                    const reason = value.trim();
                    if (reason.length > 0 && reason.length < 3) {
                        setMessage({ text: 'Enter at least three characters or leave the reason blank.', error: true });
                        return;
                    }
                    run(() => cancelBookingAction({ bookingId, expectedRevision: formRevision, reason: reason || 'No reason provided' }));
                }}>
                    <p className="text-sm font-bold text-navy-900">Cancel this counselling booking?</p>
                    <label htmlFor={`cancel-${bookingId}`} className="block text-xs font-semibold text-ink">Reason (optional)</label>
                    <Input id={`cancel-${bookingId}`} placeholder="Reason for cancelling" value={value} onChange={event => setValue(event.target.value)} maxLength={400} disabled={pending} />
                    <div className="flex flex-wrap gap-2">
                        <Button type="submit" size="md" variant="danger" loading={pending} disabled={stale || pending}>Confirm cancellation</Button>
                        <Button type="button" size="md" variant="outline" disabled={pending} onClick={() => changeMode('none')}>Keep booking</Button>
                    </div>
                </form>
            ) : null}

            {mode === 'review' ? (
                <form className="w-full min-w-0 space-y-3 rounded-xl border border-line bg-muted/35 p-3" onSubmit={(event) => {
                    event.preventDefault();
                    if (!rating) return;
                    run(() => submitBookingFeedbackAction({ bookingId, rating, comment: value }));
                }}>
                    <p className="text-sm font-bold text-navy-900">How helpful was your session?</p>
                    <div role="group" aria-label="Session rating" className="flex flex-wrap items-center gap-1">
                        {[1, 2, 3, 4, 5].map(star => (
                            <button key={star} type="button" aria-label={`${star} star${star > 1 ? 's' : ''}`} aria-pressed={star === rating} disabled={pending} onClick={() => setRating(star)} className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-line bg-white hover:bg-orange-50 focus-visible:outline-2 focus-visible:outline-navy-500">
                                <Star className={cn('h-5 w-5', star <= rating ? 'fill-amber-alert text-amber-alert' : 'text-ink-soft')} aria-hidden />
                            </button>
                        ))}
                        <span className="text-xs font-semibold text-ink-soft">{rating ? `${rating} of 5` : 'Select a rating'}</span>
                    </div>
                    <Textarea rows={3} placeholder="What was helpful? What could be better?" aria-label="Feedback comment" value={value} onChange={event => setValue(event.target.value)} maxLength={2000} disabled={pending} />
                    <div className="flex flex-wrap gap-2">
                        <Button type="submit" size="md" variant="navy" loading={pending} disabled={rating === 0 || pending}>Submit feedback</Button>
                        <Button type="button" size="md" variant="outline" disabled={pending} onClick={() => changeMode('none')}>Dismiss</Button>
                    </div>
                </form>
            ) : null}

            {stale ? <p role="alert" className="w-full text-xs font-semibold text-red-alert">Booking details changed. Close this form and review the current booking before trying again.</p> : null}
            {message?.refresh ? <Button type="button" variant="outline" size="md" disabled={pending} onClick={() => router.refresh()}>Refresh booking details</Button> : null}
            {message ? <p role={message.error ? 'alert' : 'status'} className={cn('w-full break-words rounded-xl p-2.5 text-xs font-semibold', message.error ? 'bg-red-50 text-red-alert' : 'bg-green-50 text-green-700')}>{message.text}</p> : null}
        </div>
    );
}
