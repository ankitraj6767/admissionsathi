'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';
import { IntentLink as Link } from '@/components/ui/intent-link';
import {
    ADMISSION_CATEGORIES, admissionEventStatus, admissionPrecisionNote, admissionStatusLabel,
    admissionCalendarMonths, filterAdmissionCalendar, formatAdmissionDate, formatAdmissionMonth, formatAdmissionRange, indianCalendarDay,
    type AdmissionCalendarData, type AdmissionCalendarEvent, type AdmissionCalendarFilters,
} from '@/lib/admission-calendar';
import { downloadAdmissionCalendar, planAdmissionCalendarExport, type AdmissionCalendarOccurrence } from '@/lib/admission-calendar-ics';

const subscribeHydration = () => () => undefined;
const clientReady = () => true;
const serverReady = () => false;

const fieldClass = 'min-h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink focus:border-navy-500';
const defaultFilters: AdmissionCalendarFilters = { view: 'upcoming', category: 'all', confidence: 'all', query: '', month: 'all' };

function ExportOccurrencePreview({occurrence}: {occurrence:AdmissionCalendarOccurrence}) {
    const {start,end,title}=occurrence;
    const range=end&&end.precision===start.precision&&end.time>start.time ? end : undefined;
    const format=start.precision==='date'?(range?'All-day range (inclusive source dates)':'All-day marker · date-only source'):(range?'Clock-time range (IST)':'Clock time as listed (IST)');
    return <li className="min-w-0 rounded-lg border border-line bg-page p-2 text-xs leading-relaxed">
        <p className="break-words font-bold text-ink">{title}</p>
        <p className="break-words font-semibold text-navy-800">{formatAdmissionDate(start.raw)}{range?' to '+formatAdmissionDate(range.raw):''}</p>
        <p className="text-ink-soft">{format}</p>
    </li>;
}

function CalendarEventCard({
    event,
    now,
    selected,
    interactive,
    onSelect,
}: {
    event: AdmissionCalendarEvent;
    now: number;
    selected: boolean;
    interactive: boolean;
    onSelect: (id: string) => void;
}) {
    const status = admissionEventStatus(event, now);
    const statusStyle = status === 'past' ? 'bg-muted text-ink-soft'
        : status === 'current' ? 'bg-navy-50 text-ink' : 'bg-navy-50 text-navy-700';

    return (
        <article className="flex min-w-0 flex-col rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
            <div className="flex flex-wrap gap-2">
                <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${statusStyle}`}>{admissionStatusLabel(event, now)}</span>
                <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${event.tentative ? 'bg-orange-50 text-orange-700' : 'bg-navy-50 text-navy-700'}`}>
                    {event.tentative ? 'Tentative in source' : 'Issuer-listed date'}
                </span>
            </div>
            <p className="mt-3 text-xs font-bold uppercase tracking-wider text-navy-600">{event.category} • {event.cycle}</p>
            <h3 className="mt-1 break-words text-lg font-extrabold leading-snug text-navy-800">{event.subject}</h3>
            <p className="mt-1 break-words text-sm font-semibold text-ink">{event.title}</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-soft">{event.authority}</p>

            <dl className="mt-4 rounded-xl border border-navy-100 bg-navy-50 p-3">
                <dt className="text-xs font-bold uppercase tracking-wide text-navy-600">Recorded date{event.end ? 's' : ''}</dt>
                <dd className="mt-1 break-words text-base font-extrabold leading-snug text-navy-800">{formatAdmissionRange(event)}</dd>
                <dd className="mt-1 text-xs leading-relaxed text-navy-700">{admissionPrecisionNote(event)}</dd>
            </dl>
            {event.note && <p className="mt-3 break-words text-sm leading-relaxed text-ink-soft">{event.note}</p>}
            <p className="mt-3 text-xs text-ink-soft">Source reviewed {formatAdmissionDate(event.reviewedOn)}. Check subsequent official notices.</p>
            <div className="mt-1 flex flex-wrap gap-x-3">
                <a className="inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline underline-offset-4"
                    href={event.sourceUrl} target="_blank" rel="noopener noreferrer">Official date source ↗</a>
                {event.portalUrl !== event.sourceUrl && (
                    <a className="inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline underline-offset-4"
                        href={event.portalUrl} target="_blank" rel="noopener noreferrer">{event.kind === 'scholarship' ? 'NSP student portal' : 'Official exam portal'} ↗</a>
                )}
                {event.detailHref ? <Link href={event.detailHref} className="inline-flex min-h-11 items-center text-xs font-bold text-navy-700 hover:underline">
                    {event.kind === 'scholarship' ? 'Scholarship directory' : 'Exam details'} →
                </Link> : null}
            </div>
            <label className={`mt-auto flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold ${selected ? 'border-navy-700 bg-navy-50 text-navy-800' : 'border-line text-ink hover:bg-muted'}`}>
                <input type="checkbox" checked={selected} disabled={!interactive} className="h-5 w-5 shrink-0 accent-navy-700"
                    onChange={() => onSelect(event.id)}
                    aria-label={`Select ${event.subject}: ${event.title} for calendar export`} />
                <span>{selected ? 'Selected for export' : 'Select for calendar export'}</span>
            </label>
            {selected && <a href="#calendar-export-heading" className="mt-1 inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline underline-offset-2">Review selected dates ↑</a>}
        </article>
    );
}

export function AdmissionCalendarBoard({ data, initialNow }: { data: AdmissionCalendarData; initialNow: number }) {
    const hydrated = useSyncExternalStore(subscribeHydration, clientReady, serverReady);
    const [now, setNow] = useState(initialNow);
    const [filters, setFilters] = useState<AdmissionCalendarFilters>(defaultFilters);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [notice, setNotice] = useState('');
    const reviewRef = useRef<HTMLUListElement>(null);
    const exportHeadingRef = useRef<HTMLHeadingElement>(null);
    const focusAfterRemove = useRef<number | null>(null);
    useEffect(() => {
        const index = focusAfterRemove.current;
        if (index === null) return;
        focusAfterRemove.current = null;
        const buttons = reviewRef.current?.querySelectorAll<HTMLButtonElement>('button');
        if (buttons?.length) buttons[Math.min(index, buttons.length - 1)]?.focus();
        else exportHeadingRef.current?.focus();
    }, [selectedIds]);

    useEffect(() => {
        const tick = window.setInterval(() => setNow(Date.now()), 30_000);
        return () => window.clearInterval(tick);
    }, []);

    const visible = filterAdmissionCalendar(data.events, filters, now);
    const months = admissionCalendarMonths(data.events);
    const visibleIds = new Set(visible.map(event => event.id));
    const selected = data.events.filter((event) => selectedIds.includes(event.id));
    const exportPlan=planAdmissionCalendarExport(selected);
    const occurrencesById=new Map<string, AdmissionCalendarOccurrence[]>();
    for(const {event,occurrence} of exportPlan) { const entries=occurrencesById.get(event.id)??[]; entries.push(occurrence); occurrencesById.set(event.id,entries); }
    const unexportable=selected.length-occurrencesById.size;
    const selectedHidden = selected.filter((event) => !visibleIds.has(event.id)).length;
    const selectedTentative = selected.filter((event) => event.tentative).length;
    const selectedPast = selected.filter((event) => admissionEventStatus(event, now) === 'past').length;
    const upcoming = data.events.filter((event) => admissionEventStatus(event, now) !== 'past').length;
    const tentativeCount = data.events.filter((event) => event.tentative).length;
    const today = indianCalendarDay(now);
    const noteQuery = filters.query.trim().toLowerCase();
    const visibleCycles = data.examCycles.filter((exam) =>
        (filters.category === 'all' || filters.category === exam.category)
        && (!noteQuery || [exam.subject, exam.category, exam.note].join(' ').toLowerCase().includes(noteQuery)));

    function toggleEvent(id: string) {
        setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
        setNotice('');
    }

    function exportSelection() {
        if (!exportPlan.length) return;
        try {
            downloadAdmissionCalendar(selected);
            setNotice(`Calendar file generated on this device: ${exportPlan.length} calendar ${exportPlan.length===1?'entry':'entries'}. Import it manually if you choose. No calendar was connected or reminder scheduled.`);
        } catch {
            setNotice('Could not download the calendar file in this browser. Your selections have not changed.');
        }
    }

    return (
        <div className="min-w-0 space-y-5" aria-busy={!hydrated}>
            <div className="grid grid-cols-3 gap-2 sm:gap-3" aria-label="Reviewed calendar summary">
                {[
                    { label: 'Upcoming / current', value: upcoming, detail: 'According to recorded dates in India time' },
                    { label: 'Tentative', value: tentativeCount, detail: 'Clearly marked, subject to issuer updates' },
                    { label: 'Reviewed dates', value: data.events.length, detail: '2027 exams and AY 2026–27 scholarships' },
                ].map((stat) => (
                    <div key={stat.label} className="min-w-0 rounded-panel border border-line bg-white p-2.5 shadow-card sm:p-4">
                        <p className="break-words text-xs font-bold text-ink-soft">{stat.label}</p>
                        <p className="mt-1 text-2xl font-extrabold tabular-nums text-navy-800 sm:text-3xl">{stat.value}</p>
                        <p className="mt-1 hidden text-xs leading-relaxed text-ink-soft sm:block">{stat.detail}</p>
                    </div>
                ))}
            </div>

            <aside className="rounded-xl border border-navy-100 bg-navy-50 p-4 text-sm leading-relaxed text-navy-800">
                <strong>Reviewed snapshot, not a live deadline guarantee.</strong> Exam source review: {formatAdmissionDate(data.examReviewDate)}.
                Scholarship source review: {formatAdmissionDate(data.scholarshipReviewDate)}. Today in India: {formatAdmissionDate(today)}.
                The 2027 exam/admission cycle includes events that occurred in 2026. Scholarship dates are AY 2026–27 student windows; eligibility, renewal and award decisions are separate.
                Source issuers may revise dates; always verify the latest notice before registering or applying.
            </aside>

            <section className="rounded-panel border border-line bg-white p-4 shadow-card sm:p-5" aria-labelledby="calendar-filters-heading">
                <h2 id="calendar-filters-heading" className="text-lg font-extrabold text-navy-800">Find admission dates</h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                    <label className="min-w-0 text-sm font-bold text-ink">
                        Date view
                        <select disabled={!hydrated} className={`${fieldClass} mt-1.5 font-normal`} value={filters.view}
                            onChange={(event) => setFilters((previous) => ({ ...previous, view: event.target.value as AdmissionCalendarFilters['view'] }))}>
                            <option value="upcoming">Upcoming / current</option>
                            <option value="past">Past recorded dates</option>
                            <option value="all">All reviewed dates</option>
                        </select>
                    </label>
                    <label className="min-w-0 text-sm font-bold text-ink">
                        Category
                        <select disabled={!hydrated} className={`${fieldClass} mt-1.5 font-normal`} value={filters.category}
                            onChange={(event) => setFilters((previous) => ({ ...previous, category: event.target.value as AdmissionCalendarFilters['category'] }))}>
                            <option value="all">All categories</option>
                            {ADMISSION_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
                        </select>
                    </label>
                    <label className="min-w-0 text-sm font-bold text-ink">
                        Source status
                        <select disabled={!hydrated} className={`${fieldClass} mt-1.5 font-normal`} value={filters.confidence}
                            onChange={(event) => setFilters((previous) => ({ ...previous, confidence: event.target.value as AdmissionCalendarFilters['confidence'] }))}>
                            <option value="all">All source statuses</option>
                            <option value="confirmed">Issuer-listed (not tentative)</option>
                            <option value="tentative">Tentative in source</option>
                        </select>
                    </label>
                    <label className="min-w-0 text-sm font-bold text-ink">
                        Recorded month
                        <select disabled={!hydrated} className={`${fieldClass} mt-1.5 font-normal`} value={filters.month ?? 'all'}
                            onChange={event => setFilters(previous => ({ ...previous, month: event.target.value }))}>
                            <option value="all">All reviewed months</option>
                            {months.map(month => <option key={month} value={month}>{formatAdmissionMonth(month)}</option>)}
                        </select>
                        <span className="mt-1 block text-xs font-normal text-ink-soft">Includes source ranges that overlap the month.</span>
                    </label>
                    <label className="min-w-0 text-sm font-bold text-ink">
                        Find exam or scholarship
                        <input type="search" disabled={!hydrated} maxLength={100} value={filters.query} placeholder="e.g. GATE or Pragati"
                            className={`${fieldClass} mt-1.5 font-normal`}
                            onChange={(event) => setFilters((previous) => ({ ...previous, query: event.target.value }))} />
                    </label>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <p role="status" className="text-sm font-medium text-ink-soft">Showing {visible.length} of {data.events.length} reviewed dates</p>
                    <Button type="button" variant="ghost" size="md" disabled={!hydrated} onClick={() => setFilters(defaultFilters)}>Reset filters</Button>
                </div>
                <nav aria-label="Calendar page sections" className="mt-2 flex flex-wrap gap-2">
                    <a href="#reviewed-calendar-dates" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700 hover:bg-navy-50">Reviewed dates · {visible.length} ↓</a>
                    {visibleCycles.length > 0 && <a href="#calendar-cycle-notes-heading" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700 hover:bg-navy-50">Exam cycle notes ↓</a>}
                    <a href="#calendar-export-heading" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700 hover:bg-navy-50">Export selection · {selected.length} ↓</a>
                </nav>
            </section>

            <section aria-labelledby="calendar-export-heading" className="rounded-panel border border-navy-100 bg-navy-50 p-4 sm:p-5">
                <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 basis-56">
                        <h2 ref={exportHeadingRef} tabIndex={-1} id="calendar-export-heading" className="scroll-mt-28 text-lg font-extrabold text-navy-800">Export selected dates · {selected.length}</h2>
                        <p className="mt-1 text-sm leading-relaxed text-navy-800">
                            Choose dates below, then download a local .ics file. Application windows export boundary markers; scholarship selections export the student deadline date. Tentative selections remain clearly marked.
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-navy-700">
                            {selectedHidden > 0 && <span className="font-bold">{selectedHidden} selected outside current filters. </span>}
                            {selectedTentative > 0 && <span className="font-bold">{selectedTentative} tentative selected. </span>}
                            {selectedPast > 0 && <span className="font-bold">{selectedPast} past recorded date{selectedPast === 1 ? '' : 's'} selected. </span>}
                            No account, calendar synchronization or automatic reminders.
                        </p>
                        <p role="status" className="mt-2 text-sm font-bold text-navy-900">File preview: {exportPlan.length} calendar {exportPlan.length===1?'entry':'entries'} from {occurrencesById.size} selected source {occurrencesById.size===1?'record':'records'}.</p>
                        {unexportable>0?<p className="mt-1 text-xs font-semibold text-orange-800">{unexportable} selected source {unexportable===1?'record has':'records have'} no distinct exportable calendar entry.</p>:null}
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button type="button" variant="navy" size="md" disabled={!hydrated || exportPlan.length === 0} onClick={exportSelection}>Download selected (.ics)</Button>
                        <Button type="button" variant="outlineNavy" size="md" disabled={!hydrated || selected.length === 0}
                            onClick={() => { focusAfterRemove.current=0;setSelectedIds([]); setNotice('Selection cleared. No calendar entries remain selected.'); }}>Clear selection</Button>
                    </div>
                </div>
                {selected.length > 0 && <details open className="mt-3 min-w-0 rounded-xl border border-navy-100 bg-white p-3">
                    <summary className="min-h-11 cursor-pointer py-2 text-sm font-bold text-navy-900">Review selected events ({selected.length})</summary>
                    <ul ref={reviewRef} aria-label="Selected events for calendar export" className="divide-y divide-line">
                        {selected.map((event, index) => <li key={event.id} className="flex min-w-0 flex-wrap items-start justify-between gap-2 py-3">
                            <div className="min-w-0 flex-1 basis-40">
                                <p className="break-words text-sm font-bold text-ink">{event.subject}: {event.title}</p>
                                <p className="mt-1 break-words text-sm text-ink-soft">{formatAdmissionRange(event)}</p>
                                <p className="mt-1 text-xs font-semibold text-navy-700">{admissionStatusLabel(event, now)} · {event.tentative ? 'Tentative in source' : 'Issuer-listed date'}{!visibleIds.has(event.id) ? ' · Outside current filters' : ''}</p>
                                <a href={event.sourceUrl} target="_blank" rel="noopener noreferrer" aria-label={`Official date source for ${event.subject}: ${event.title} (opens in a new tab)`} className="inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2">Official date source ↗</a>
                                {occurrencesById.get(event.id)?.length?<ul aria-label={`Calendar file entries for ${event.subject}: ${event.title}`} className="mt-1 grid gap-1">
                                    {occurrencesById.get(event.id)!.map(occurrence=><ExportOccurrencePreview key={occurrence.suffix} occurrence={occurrence}/>)}
                                </ul>:<p className="mt-1 text-xs font-semibold text-orange-800">No exportable entry for this source record.</p>}
                            </div>
                            <Button type="button" variant="outlineNavy" size="md" disabled={!hydrated} onClick={() => { focusAfterRemove.current = index; toggleEvent(event.id); }} aria-label={`Remove ${event.subject}: ${event.title} from export`}>Remove</Button>
                        </li>)}
                    </ul>
                </details>}
                <p role="status" className={notice ? 'mt-3 rounded-lg bg-white p-3 text-sm font-semibold text-navy-800' : 'sr-only'}>{notice}</p>
            </section>

            {visible.length === 0 ? (
                <div id="reviewed-calendar-dates" className="scroll-mt-28 rounded-panel border border-dashed border-navy-200 bg-white p-6 text-center sm:p-8">
                    <h2 className="text-lg font-extrabold text-navy-800">No reviewed dates match this view</h2>
                    <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">Try a different date view, category or search. Some exam cycles do not yet have a verified issuer date in this snapshot.</p>
                    <Button type="button" variant="outlineNavy" size="md" className="mt-4" disabled={!hydrated} onClick={() => setFilters(defaultFilters)}>Reset filters</Button>
                </div>
            ) : (
                <section id="reviewed-calendar-dates" aria-label="Reviewed dates" className="grid min-w-0 scroll-mt-28 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {visible.map((event) => <CalendarEventCard key={event.id} event={event} now={now} selected={selectedIds.includes(event.id)} interactive={hydrated} onSelect={toggleEvent} />)}
                </section>
            )}

            {selected.length > 0 && <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-navy-100 bg-navy-50 p-3 text-sm text-navy-800">
                <span>{selected.length} reviewed date {selected.length === 1 ? 'entry' : 'entries'} selected. Download only when you are ready.</span>
                <a href="#calendar-export-heading" className="inline-flex min-h-11 items-center rounded-xl border border-navy-200 bg-white px-3 font-bold text-navy-700 underline">Review export selection ↑</a>
            </div>}

            {visibleCycles.length > 0 && (
                <section className="rounded-panel border border-line bg-white p-4 shadow-card sm:p-5" aria-labelledby="calendar-cycle-notes-heading">
                    <h2 id="calendar-cycle-notes-heading" className="scroll-mt-28 text-lg font-extrabold text-navy-800">Exam cycle source notes</h2>
                    <p className="mt-1 text-sm leading-relaxed text-ink-soft">Cycle notes are background references filtered by category and search only, not by month, date view or source status. An exam without a verified date cannot be exported. Review the relevant issuer portal for newer notices or a later session.</p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        {visibleCycles.map((exam) => (
                            <details key={exam.subject} className="min-w-0 rounded-xl border border-line px-3">
                                <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold text-navy-800">
                                    {exam.subject} <span className="font-medium text-ink-soft">· {exam.datedCount ? `${exam.datedCount} reviewed date${exam.datedCount === 1 ? '' : 's'}` : 'No verified date'}</span>
                                </summary>
                                <p className="break-words pb-2 text-xs leading-relaxed text-ink-soft">{exam.note}</p>
                                <div className="flex flex-wrap gap-x-3">
                                    <a href={exam.portalUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline">Official portal ↗</a>
                                    {exam.sourceUrl !== exam.portalUrl && <a href={exam.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline">Reviewed source ↗</a>}
                                </div>
                            </details>
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
}
