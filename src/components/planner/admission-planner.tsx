'use client';

import { Suspense, useEffect, useId, useState, type FormEvent } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PlannerCatalogueImportFromLocation, type PlannerAddResult } from '@/components/planner/planner-catalogue-import';
import { calendarEligiblePlans, downloadPlannerCalendar } from '@/lib/planner-calendar';
import {
    createPlan, decodePlans, encodePlans, isActivePlan, isDuplicatePlan, isPastTarget,
    MAX_PLAN_ITEMS, MAX_PLAN_TEXT, PLAN_STATUSES, PLAN_STEPS, PLANNER_STORAGE_KEY,
    sortPlans, todayDate, togglePlanStep, validatePlanInput,
    type PlanInput, type PlanItem, type PlanStatus,
} from '@/lib/admission-planner';

const emptyInput: PlanInput = { college: '', programme: '', targetDate: '' };
const inputClass = 'min-h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-soft focus:border-navy-500';
const primaryButton = 'inline-flex min-h-11 items-center justify-center rounded-xl bg-navy-700 px-4 py-2 text-sm font-bold text-white hover:bg-navy-900 disabled:cursor-not-allowed disabled:opacity-50';
const secondaryButton = 'inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-navy-700 hover:border-navy-300 hover:bg-navy-50';

function PlanFields({
    input,
    onChange,
}: {
    input: PlanInput;
    onChange: (input: PlanInput) => void;
}) {
    const name = useId();
    const programme = useId();
    const date = useId();
    const dateHint = useId();

    return (
        <div className="space-y-3">
            <div>
                <label htmlFor={name} className="mb-1.5 block text-sm font-bold text-ink">College or university</label>
                <input id={name} required maxLength={MAX_PLAN_TEXT} value={input.college}
                    onChange={(event) => onChange({ ...input, college: event.target.value, catalogueSlug: undefined })}
                    className={inputClass} placeholder="Enter college name" />
                {input.catalogueSlug && <p className="mt-1 text-xs text-ink-soft">Changing the college name removes its catalogue profile link.</p>}
            </div>
            <div>
                <label htmlFor={programme} className="mb-1.5 block text-sm font-bold text-ink">Programme <span className="font-normal text-ink-soft">(optional)</span></label>
                <input id={programme} maxLength={MAX_PLAN_TEXT} value={input.programme}
                    onChange={(event) => onChange({ ...input, programme: event.target.value })}
                    className={inputClass} placeholder="e.g. B.Tech Computer Science" />
            </div>
            <div>
                <label htmlFor={date} className="mb-1.5 block text-sm font-bold text-ink">Personal target date <span className="font-normal text-ink-soft">(optional)</span></label>
                <input id={date} type="date" value={input.targetDate} min="1000-01-01" max="9999-12-31"
                    onChange={(event) => onChange({ ...input, targetDate: event.target.value })}
                    aria-describedby={dateHint} className={inputClass} />
                <p id={dateHint} className="mt-1.5 text-xs leading-relaxed text-ink-soft">
                    This is your own target, not an official admission deadline.
                </p>
            </div>
        </div>
    );
}

function displayDate(date: string) {
    const [year, month, day] = date.split('-').map(Number);
    return new Intl.DateTimeFormat('en-IN', {
        dateStyle: 'medium', timeZone: 'UTC',
    }).format(new Date(Date.UTC(year, month - 1, day)));
}

function PlanCard({
    item,
    items,
    today,
    onUpdate,
    onRemove,
}: {
    item: PlanItem;
    items: PlanItem[];
    today: string;
    onUpdate: (item: PlanItem) => void;
    onRemove: () => void;
}) {
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState<PlanInput>(item);
    const [error, setError] = useState('');
    const [confirmRemove, setConfirmRemove] = useState(false);
    const heading = useId();
    const statusLabel = useId();
    const progress = Math.round(item.completed.length / PLAN_STEPS.length * 100);
    const late = isPastTarget(item, today);

    function saveEdit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const validation = validatePlanInput(draft);
        if (validation || isDuplicatePlan(items, draft, item.id)) {
            setError(validation ?? 'This college and programme are already on your plan.');
            return;
        }
        onUpdate({ ...item, college: draft.college.trim(), programme: draft.programme.trim(), targetDate: draft.targetDate, catalogueSlug: draft.catalogueSlug });
        setEditing(false);
        setError('');
    }

    return (
        <article aria-labelledby={heading} className="min-w-0 rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                    <h3 id={heading} className="break-words text-lg font-extrabold text-navy-800">{item.college}</h3>
                    {item.programme && <p className="mt-0.5 break-words text-sm text-ink-soft">{item.programme}</p>}
                    {item.catalogueSlug && <Link href={`/colleges/${encodeURIComponent(item.catalogueSlug)}`} className="inline-flex min-h-11 items-center text-xs font-bold text-navy-700 hover:underline">Catalogue profile →</Link>}
                    <p className="mt-2 text-xs font-semibold text-ink-soft">
                        Personal target: {item.targetDate ? displayDate(item.targetDate) : 'Not set'}
                        {late && <span className="ml-2 inline-block rounded-full bg-orange-50 px-2 py-0.5 font-bold text-orange-700">Target passed</span>}
                    </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                    <button type="button" aria-expanded={editing} className={secondaryButton}
                        onClick={() => {
                            setDraft(item);
                            setEditing(!editing);
                            setError('');
                            setConfirmRemove(false);
                        }}>
                        {editing ? 'Cancel edit' : 'Edit details'}
                    </button>
                </div>
            </div>
            {editing && (
                <form onSubmit={saveEdit} className="mt-4 space-y-3 rounded-xl border border-line bg-muted p-3">
                    <PlanFields input={draft} onChange={(value) => { setDraft(value); setError(''); }} />
                    {error && <p role="alert" className="text-sm font-semibold text-red-alert">{error}</p>}
                    <button className={primaryButton} type="submit">Save details</button>
                </form>
            )}
            <div className="mt-4 grid gap-3 rounded-xl bg-muted p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-end">
                <div>
                    <label htmlFor={statusLabel} className="mb-1.5 block text-xs font-bold text-ink">Application status</label>
                    <select id={statusLabel} value={item.status} className={inputClass}
                        onChange={(event) => onUpdate({ ...item, status: event.target.value as PlanStatus })}>
                        {PLAN_STATUSES.map((status) => <option key={status.id} value={status.id}>{status.label}</option>)}
                    </select>
                </div>
                <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-ink">Checklist progress</span>
                        <span className="font-semibold text-navy-700">{item.completed.length}/{PLAN_STEPS.length} · {progress}%</span>
                    </div>
                    <progress aria-label={`Checklist progress for ${item.college}`} className="mt-1 block h-3 w-full accent-navy-700"
                        value={item.completed.length} max={PLAN_STEPS.length} />
                </div>
            </div>
            <fieldset className="mt-4 min-w-0">
                <legend className="mb-2 text-sm font-bold text-ink">Next steps</legend>
                <ul className="divide-y divide-line">
                    {PLAN_STEPS.map((step) => (
                        <li key={step.id}>
                            <label className="flex min-h-11 cursor-pointer items-center gap-3 py-2 text-sm text-ink hover:text-navy-700">
                                <input type="checkbox" checked={item.completed.includes(step.id)}
                                    onChange={() => onUpdate(togglePlanStep(item, step.id))}
                                    className="h-5 w-5 shrink-0 accent-navy-700" />
                                <span className={item.completed.includes(step.id) ? 'text-ink-soft line-through' : ''}>{step.label}</span>
                            </label>
                        </li>
                    ))}
                </ul>
            </fieldset>
            <div className="mt-3 border-t border-line pt-3">
                {confirmRemove ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-medium">Remove this college and its checklist?</p>
                        <div className="flex flex-wrap gap-2">
                            <button type="button" onClick={() => setConfirmRemove(false)} className={secondaryButton}>Keep it</button>
                            <button type="button" onClick={onRemove} className="min-h-11 rounded-xl bg-red-alert px-3 text-sm font-bold text-white">Remove plan</button>
                        </div>
                    </div>
                ) : (
                    <button type="button" onClick={() => setConfirmRemove(true)} className="min-h-11 rounded-lg px-2 text-sm font-semibold text-red-alert hover:bg-red-50">
                        Remove from planner
                    </button>
                )}
            </div>
        </article>
    );
}

type Filter = 'all' | 'active' | 'past-target' | 'closed';

export function AdmissionPlanner() {
    // Initial render is server-safe and never overwrites storage before hydration.
    const [items, setItems] = useState<PlanItem[] | null>(null);
    const [storageAvailable, setStorageAvailable] = useState(true);
    const [input, setInput] = useState<PlanInput>(emptyInput);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [calendarNotice, setCalendarNotice] = useState('');
    const [filter, setFilter] = useState<Filter>('all');
    const [query, setQuery] = useState('');
    const today = todayDate();

    useEffect(() => {
        function read(raw: string | null) {
            const decoded = decodePlans(raw);
            if (decoded === null) {
                setStorageAvailable(false);
                setItems((previous) => previous ?? []);
            } else {
                setStorageAvailable(true);
                setItems(decoded);
            }
        }

        try {
            read(window.localStorage.getItem(PLANNER_STORAGE_KEY));
        } catch {
            setStorageAvailable(false);
            setItems([]);
        }

        function sync(event: StorageEvent) {
            if (event.key === PLANNER_STORAGE_KEY || event.key === null) read(event.key === null ? null : event.newValue);
        }
        window.addEventListener('storage', sync);
        return () => window.removeEventListener('storage', sync);
    }, []);

    useEffect(() => {
        if (items === null || !storageAvailable) return;
        try {
            window.localStorage.setItem(PLANNER_STORAGE_KEY, encodePlans(items));
        } catch {
            setStorageAvailable(false);
        }
    }, [items, storageAvailable]);

    const all = items ?? [];
    const activeCount = all.filter(isActivePlan).length;
    const calendarCount = calendarEligiblePlans(all).length;
    const pastTargetCount = all.filter((item) => isPastTarget(item, today)).length;
    const submittedCount = all.filter((item) => item.completed.includes('submit') || ['applied', 'counselling', 'offered', 'enrolled'].includes(item.status)).length;
    const visible = sortPlans(all).filter((item) => {
        if (filter === 'active' && !isActivePlan(item)) return false;
        if (filter === 'past-target' && !isPastTarget(item, today)) return false;
        if (filter === 'closed' && isActivePlan(item)) return false;
        return `${item.college} ${item.programme}`.toLowerCase().includes(query.trim().toLowerCase());
    });

    function addNewPlan(candidate: PlanInput): PlannerAddResult {
        if (items === null) return { ok: false, error: 'Wait for your planner to finish loading.' };
        const validation = validatePlanInput(candidate);
        if (validation || isDuplicatePlan(items, candidate)) {
            return { ok: false, error: validation ?? 'This college and programme are already on your plan.' };
        }
        if (items.length >= MAX_PLAN_ITEMS) {
            return { ok: false, error: `You can keep up to ${MAX_PLAN_ITEMS} colleges. Remove a plan to add another.` };
        }
        const id = typeof globalThis.crypto?.randomUUID === 'function'
            ? globalThis.crypto.randomUUID()
            : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
        const item = createPlan(candidate, id);
        // Recheck the latest state so a quick or concurrent add cannot
        // duplicate an imported plan or replace progress in an existing one.
        setItems((previous) => {
            if (previous === null || previous.length >= MAX_PLAN_ITEMS || isDuplicatePlan(previous, candidate)) return previous;
            return [...previous, item];
        });
        setFilter('all');
        setQuery('');
        setNotice(`${item.college} added to your planner.`);
        return { ok: true };
    }

    function onAdd(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const result = addNewPlan(input);
        if (!result.ok) {
            setError(result.error);
            return;
        }
        setInput(emptyInput);
        setError('');
    }

    function onExportCalendar() {
        if (calendarCount === 0) return;
        try {
            downloadPlannerCalendar(all);
            setCalendarNotice('Personal calendar file generated. Import it into your calendar if you choose; no calendar was connected or updated.');
        } catch {
            setCalendarNotice('Could not download the calendar file in this browser. Your planner has not changed.');
        }
    }

    return (
        <div className="space-y-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label="Planner summary">
                {[
                    { label: 'Active plans', value: activeCount, help: 'Your open admission journeys' },
                    { label: 'Submitted', value: submittedCount, help: 'Marked as submitted or applied' },
                    { label: 'Passed targets', value: pastTargetCount, help: 'Personal dates to revisit' },
                ].map((stat) => (
                    <div key={stat.label} className="rounded-panel border border-line bg-white p-4 shadow-card">
                        <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">{stat.label}</p>
                        <p className="mt-1 text-3xl font-extrabold text-navy-800">{items === null ? '–' : stat.value}</p>
                        <p className="mt-1 text-xs text-ink-soft">{stat.help}</p>
                    </div>
                ))}
            </div>

            <div className="rounded-xl border border-navy-100 bg-navy-50 p-3 text-sm leading-relaxed text-navy-800">
                <strong>Saved in this browser.</strong> Your plan stays on this device where possible, not synced to your account.
                Anyone using this browser profile can see it, so keep IDs, payment details and documents off this planner.
                Check official college portals for requirements and dates. This planner does not submit applications or send reminders.
            </div>
            {!storageAvailable && (
                <p role="alert" className="rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm font-medium text-orange-700">
                    Browser storage is unavailable or could not be read. You can still plan in this session, but changes may be lost when you leave.
                </p>
            )}
            <p role="status" className="sr-only">{notice}</p>

            <section className="rounded-panel border border-line bg-white p-4 shadow-card sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-4" aria-labelledby="planner-calendar-heading">
                <div className="min-w-0 flex-1">
                    <h2 id="planner-calendar-heading" className="text-lg font-extrabold text-navy-800">Personal calendar export</h2>
                    <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                        Export {calendarCount} active plan{calendarCount === 1 ? '' : 's'} with your own target dates as an all-day calendar file.
                        These are personal targets, not official deadlines. The file is created locally and nothing is sent or connected automatically.
                    </p>
                </div>
                <button type="button" className={`${secondaryButton} mt-3 sm:mt-0`} disabled={items === null || calendarCount === 0}
                    onClick={onExportCalendar}>Download calendar (.ics)</button>
                <p role="status" className={calendarNotice ? 'mt-3 w-full text-sm font-semibold text-navy-700' : 'sr-only'}>{calendarNotice}</p>
            </section>

            <div id="catalogue-import" className="scroll-mt-24">
                <Suspense fallback={<p role="status" className="rounded-xl bg-white p-4 text-sm text-ink-soft">Loading catalogue import options…</p>}>
                    <PlannerCatalogueImportFromLocation items={all} plannerReady={items !== null} onAdd={addNewPlan} />
                </Suspense>
            </div>

            <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
                <section aria-labelledby="add-plan-heading" className="rounded-panel border border-line bg-white p-4 shadow-card lg:sticky lg:top-24">
                    <h2 id="add-plan-heading" className="text-lg font-extrabold text-navy-800">Add a college</h2>
                    <p className="mb-4 mt-1 text-sm text-ink-soft">Start a separate checklist for each college and programme.</p>
                    <form onSubmit={onAdd} className="space-y-3">
                        <fieldset disabled={items === null} className="space-y-3">
                        <legend className="sr-only">Add a personal college plan</legend>
                        <PlanFields input={input} onChange={(value) => { setInput(value); setError(''); }} />
                        {error && <p role="alert" className="text-sm font-semibold text-red-alert">{error}</p>}
                        <button type="submit" disabled={items === null || all.length >= MAX_PLAN_ITEMS}
                            className={`${primaryButton} w-full`}>
                            <span aria-hidden="true" className="mr-2 text-lg">+</span> Add to my plan
                        </button>
                        <p className="text-right text-xs text-ink-soft">{all.length}/{MAX_PLAN_ITEMS} colleges</p>
                        {all.length >= MAX_PLAN_ITEMS && <p className="text-xs text-ink-soft">Remove a plan to add another college.</p>}
                        </fieldset>
                    </form>
                </section>

                <section className="min-w-0" aria-labelledby="my-plans-heading">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                        <h2 id="my-plans-heading" className="text-xl font-extrabold text-navy-800">My application plans</h2>
                        {all.length > 0 && (
                            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                                <input type="search" aria-label="Find a plan" placeholder="Find a plan" value={query}
                                    onChange={(event) => setQuery(event.target.value)} className={`${inputClass} flex-1 sm:w-48`} />
                                <select aria-label="Filter plans" value={filter} onChange={(event) => setFilter(event.target.value as Filter)}
                                    className={`${inputClass} flex-1 sm:w-40`}>
                                    <option value="all">All plans</option>
                                    <option value="active">Active</option>
                                    <option value="past-target">Passed targets</option>
                                    <option value="closed">Closed</option>
                                </select>
                            </div>
                        )}
                    </div>
                    {items === null ? (
                        <div className="rounded-panel border border-line bg-white p-6 text-sm text-ink-soft" role="status">Loading your planner…</div>
                    ) : visible.length === 0 ? (
                        <div className="rounded-panel border border-dashed border-navy-200 bg-white p-8 text-center shadow-card">
                            <div aria-hidden="true" className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-navy-50 text-2xl text-navy-700">✓</div>
                            <h3 className="mt-3 text-lg font-bold text-navy-800">{all.length ? 'No matching plans' : 'Your next step starts here'}</h3>
                            <p className="mx-auto mt-2 max-w-sm text-sm text-ink-soft">
                                {all.length ? 'Try a different search or filter.' : 'Add a college you are considering to see its checklist, progress and your target date here.'}
                            </p>
                            {all.length > 0 && <button type="button" onClick={() => { setQuery(''); setFilter('all'); }} className={`${secondaryButton} mt-4`}>Show all plans</button>}
                        </div>
                    ) : (
                        <div className="grid gap-3 xl:grid-cols-2">
                            {visible.map((item) => (
                                <PlanCard key={item.id} item={item} today={today} items={all}
                                    onUpdate={(updated) => setItems((previous) => (previous ?? []).map((current) => current.id === item.id ? updated : current))}
                                    onRemove={() => {
                                        setItems((previous) => (previous ?? []).filter((current) => current.id !== item.id));
                                        setNotice(`${item.college} removed from your planner.`);
                                    }} />
                            ))}
                        </div>
                    )}
                </section>
            </div>
        </div>
    );
}
