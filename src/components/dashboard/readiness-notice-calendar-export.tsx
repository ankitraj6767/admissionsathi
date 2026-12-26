'use client';

import { useEffect, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/primitives';
import { SafeLink } from '@/components/shared/safe-link';
import { indianCalendarDay, MILESTONE_PERIOD_LABEL } from '@/lib/application-readiness';
import { INSTITUTION_NOTICE_CERTAINTY } from '@/lib/institution-admission-notice-filter';
import {
    downloadReadinessNoticeCalendar, readinessCalendarSelection, readinessNoticeChoicePeriod,
    uniqueReadinessCalendarChoices, formatReadinessNoticeTiming, type ReadinessNoticeCalendarChoice,
} from '@/lib/readiness-notice-calendar';

export function ReadinessNoticeCalendarExport({ choices, today }: { choices: readonly ReadinessNoticeCalendarChoice[]; today: string }) {
    const [keys, setKeys] = useState<Record<string, string>>({});
    const [includeHistorical, setIncludeHistorical] = useState(false);
    const [notice, setNotice] = useState('');
    const [error, setError] = useState(false);
    const [currentDay, setCurrentDay] = useState(today);
    const [needsReview, setNeedsReview] = useState(false);
    const publicChoices = uniqueReadinessCalendarChoices(choices);
    const snapshots = new Map(publicChoices.map(choice => [choice.key, JSON.stringify(choice)]));
    const scope = JSON.stringify([...snapshots]);
    const [reconciled, setReconciled] = useState({ scope, day: currentDay });

    function pruneSelection(previous: Record<string, string>, showHistory: boolean) {
        return Object.fromEntries(publicChoices.filter(choice => previous[choice.key] === snapshots.get(choice.key)
            && readinessCalendarSelection(choice, currentDay, showHistory).eligible)
            .map(choice => [choice.key, snapshots.get(choice.key)!]));
    }

    // Reconcile during render so keys from a removed or reissued notice
    // cannot pass through even one rendered update. Never transfer selection
    // to a different source snapshot merely because its key was reused.
    if (reconciled.scope !== scope || reconciled.day !== currentDay) {
        const changedDay = reconciled.day !== currentDay;
        setReconciled({ scope, day: currentDay });
        setKeys(previous => pruneSelection(previous, includeHistorical));
        if (Object.keys(keys).length) {
            setNeedsReview(true);
            setError(false);
            setNotice(changedDay ? 'The India calendar day changed. Review the updated date markers before downloading.'
                : 'The reviewed notice choices changed. Review the updated selection before downloading.');
        }
    }

    useEffect(() => {
        const refresh = () => setCurrentDay(indianCalendarDay(new Date()));
        refresh();
        const timer = window.setInterval(refresh, 60_000);
        window.addEventListener('focus', refresh);
        document.addEventListener('visibilitychange', refresh);
        return () => {
            window.clearInterval(timer);
            window.removeEventListener('focus', refresh);
            document.removeEventListener('visibilitychange', refresh);
        };
    }, [today]);

    const selected = publicChoices.filter(choice => keys[choice.key] === snapshots.get(choice.key)
        && readinessCalendarSelection(choice, currentDay, includeHistorical).eligible);
    const markerCount = selected.reduce((sum, choice) => sum + readinessCalendarSelection(choice, currentDay, includeHistorical).count, 0);

    if (!publicChoices.length) return null;

    function exportSelection() {
        if (!selected.length || needsReview) return;
        // One local clock instant for eligibility and the file itself. If
        // midnight passed since the rendered view, require explicit review.
        const now = new Date();
        const day = indianCalendarDay(now);
        if (day !== currentDay) { setCurrentDay(day); return; }
        setNotice(''); setError(false);
        try {
            const count = downloadReadinessNoticeCalendar(selected, includeHistorical, now);
            if (count === 0) {
                setError(true); setNotice('No selected exact dates remain eligible. Reload the board or explicitly include historical dates.');
            } else setNotice(`${count} stated date marker${count === 1 ? '' : 's'} prepared in a local calendar file. Import it only if you choose.`);
        } catch {
            setError(true); setNotice('Could not prepare the calendar file. No account or calendar data changed.');
        }
    }

    return (
        <section className="min-w-0 space-y-3 rounded-2xl border border-navy-100 bg-navy-50/45 p-4 sm:p-5" aria-labelledby="readiness-calendar-export-heading">
            <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1 basis-60">
                    <h3 id="readiness-calendar-export-heading" className="flex items-center gap-2 text-lg font-extrabold text-navy-900"><CalendarDays className="h-4 w-4 shrink-0" aria-hidden/>Reviewed notice calendar</h3>
                    <p className="mt-1 text-xs leading-relaxed text-ink-soft">Choose exact issuer milestones from this page. Ranges export their stated start/end markers. If the issuer does not state a clock time zone, the file stores the date only and preserves the stated time in the description. Tentative and historical markers remain labelled.</p>
                    <p className="mt-1 text-xs text-ink-soft">No private notes, saved-item identifiers, account data, alarms, messages or calendar synchronization.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button type="button" size="md" variant="navy" disabled={!markerCount || needsReview} onClick={exportSelection}>Download selected (.ics)</Button>
                    <Button type="button" size="md" variant="outlineNavy" disabled={Object.keys(keys).length === 0 && !needsReview}
                        onClick={() => { setKeys({}); setNeedsReview(false); setNotice('Selection cleared.'); setError(false); }}>Clear selection</Button>
                </div>
            </div>
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-navy-800">
                <input type="checkbox" className="h-5 w-5 shrink-0 accent-navy-700" checked={includeHistorical}
                    onChange={event => {
                        const next = event.target.checked;
                        setIncludeHistorical(next);
                        if (!next) setKeys(previous => pruneSelection(previous, false));
                        if (!needsReview) setNotice(''); setError(false);
                    }}/>
                Include historical stated dates (not upcoming tasks).
            </label>
            <p className="text-xs text-ink-soft">India calendar day for this local export: {currentDay} (device clock). The file uses the reviewed source dates, not a live application status.</p>
            <p className="text-xs font-semibold text-navy-800">{selected.length} selected milestones · {markerCount} date markers. Past boundaries are excluded unless you enable history.</p>
            {needsReview ? <div className="rounded-xl border border-orange-200 bg-orange-50 p-3">
                <p className="text-sm font-semibold text-navy-900">Review the updated selection above and choices below. Removed, changed or ineligible markers are no longer selected.</p>
                <Button type="button" variant="outlineNavy" size="md" className="mt-2" onClick={() => { setNeedsReview(false); setNotice('Updated selection reviewed. Choose dates and download when ready.'); setError(false); }}>Review updated selection</Button>
            </div> : null}
            <ul className="grid min-w-0 gap-2 md:grid-cols-2">
                {publicChoices.map(choice => {
                    const state = readinessCalendarSelection(choice, currentDay, includeHistorical);
                    return <li key={choice.key} className="min-w-0 rounded-xl border border-line bg-white p-3">
                        <label className="flex min-h-11 min-w-0 cursor-pointer items-start gap-2">
                            <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-navy-700" disabled={!state.eligible} checked={state.eligible && keys[choice.key] === snapshots.get(choice.key)}
                                onChange={event => {
                                    const checked = event.target.checked;
                                    setKeys(previous => {
                                        const next = { ...previous };
                                        if (checked) next[choice.key] = snapshots.get(choice.key)!;
                                        else delete next[choice.key];
                                        return next;
                                    });
                                    if (!needsReview) setNotice(''); setError(false);
                                }}/>
                            <span className="min-w-0 flex-1 space-y-1">
                                <span className="block break-words text-xs font-extrabold text-navy-900">{choice.institution} · {choice.programmes.join(' / ')} ({choice.cycle})</span>
                                <span className="block break-words text-sm font-semibold text-ink">{choice.milestoneLabel}</span>
                                <span className="block text-xs text-ink-soft">{formatReadinessNoticeTiming(choice.timing)}</span>
                            </span>
                        </label>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                            <Badge tone={choice.certainty === 'published' ? 'neutral' : 'amber'}>{INSTITUTION_NOTICE_CERTAINTY[choice.certainty]}</Badge>
                            <Badge tone="neutral">{MILESTONE_PERIOD_LABEL[readinessNoticeChoicePeriod(choice, currentDay)]}</Badge>
                            {choice.timing.precision === 'day-time' ? <Badge tone="neutral">Date-only export</Badge> : null}
                        </div>
                        <p className="mt-1.5 text-xs text-ink-soft">{state.eligible ? `${state.count} exact date marker${state.count === 1 ? '' : 's'}${state.omittedPast ? '; past boundary omitted' : ''}` : state.reason}</p>
                        <SafeLink href={choice.sourceUrl} className="mt-1.5 break-all text-xs font-semibold text-navy-700 underline">{choice.sourceAccess === 'issuer-indexed' ? 'Issuer-indexed source' : 'Issuer source'}</SafeLink>
                    </li>;
                })}
            </ul>
            {notice ? <p role={error ? 'alert' : 'status'} className={error ? 'text-xs font-semibold text-red-alert' : 'text-xs font-semibold text-navy-800'}>{notice}</p> : null}
        </section>
    );
}
