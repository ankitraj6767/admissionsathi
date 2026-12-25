'use client';

import { useId, useState, useSyncExternalStore, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { IntentLink as Link } from '@/components/ui/intent-link';
import type { MatchOptions, MatchPreferences } from '@/lib/college-match';
import { MATCH_MAX_ANNUAL_BUDGET } from '@/lib/college-match';
import { formatCompactINR } from '@/lib/utils';

const STEPS = [
    { label: 'Interests', heading: 'What would you like to study?', detail: 'Choose a discipline you are interested in, or explore every published institution.' },
    { label: 'Location', heading: 'Where would you prefer to study?', detail: 'Narrow the list using the states and cities represented in the published catalogue.' },
    { label: 'Budget', heading: 'What is your annual tuition target?', detail: 'This optional preference prioritises fee ranges only where the catalogue has explicit verified fee evidence.' },
] as const;

const subscribeHydration = () => () => undefined;
const clientReady = () => true;
const serverReady = () => false;

const fieldClass = 'min-h-12 w-full min-w-0 rounded-xl border border-navy-100 bg-white px-3 py-2.5 text-sm text-ink focus:border-navy-500';

export function CollegeMatchWizard({
    options,
    initial,
    submitted,
}: {
    options: MatchOptions;
    initial: MatchPreferences;
    submitted: boolean;
}) {
    const hydrated = useSyncExternalStore(subscribeHydration, clientReady, serverReady);
    const disciplineId = useId();
    const ownershipId = useId();
    const stateId = useId();
    const cityId = useId();
    const budgetId = useId();
    const initialState = options.states.some(({ value }) => value === initial.state) ? initial.state : '';
    const initialCity = options.cities.find(({ value, state }) => value === initial.city && (!initialState || state === initialState))?.value ?? '';
    const [step, setStep] = useState(submitted ? 2 : 0);
    const [discipline, setDiscipline] = useState(options.disciplines.some(({ value }) => value === initial.discipline) ? initial.discipline : '');
    const [ownership, setOwnership] = useState(options.ownership.includes(initial.ownership) ? initial.ownership : '');
    const [state, setState] = useState(initialState);
    const [city, setCity] = useState(initialCity);
    const [budget, setBudget] = useState(initial.annualBudget === null ? '' : String(initial.annualBudget));
    const availableCities = state ? options.cities.filter((choice) => choice.state === state) : options.cities;
    const cityLabel = options.cities.find((choice) => choice.value === city)?.label;
    const stateLabel = options.states.find((choice) => choice.value === state)?.label;
    const disciplineLabel = options.disciplines.find((choice) => choice.value === discipline)?.label;
    const budgetValue = budget !== '' && /^\d+$/.test(budget) && Number(budget) <= MATCH_MAX_ANNUAL_BUDGET ? Number(budget) : null;
    const summaries = [
        { label: 'Discipline', value: disciplineLabel ?? 'Open to all' },
        { label: 'Location', value: [cityLabel, stateLabel].filter(Boolean).join(', ') || 'Anywhere' },
        { label: 'Ownership', value: ownership || 'Any' },
        { label: 'Annual target', value: budgetValue === null ? 'Not specified' : formatCompactINR(budgetValue) },
    ];

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        if (step < STEPS.length - 1) {
            event.preventDefault();
            setStep((current) => current + 1);
        }
    }

    function chooseState(value: string) {
        setState(value);
        if (city && value && !options.cities.some((choice) => choice.value === city && choice.state === value)) setCity('');
    }

    return (
        <section id="match-preferences" aria-label="College match preferences" aria-busy={!hydrated} className="scroll-mt-24 grid min-w-0 gap-4 rounded-panel border border-navy-100 bg-white p-4 shadow-card sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,17rem)]">
            <div className="min-w-0">
                <ol aria-label="Matcher steps" className="grid grid-cols-3 gap-2">
                    {STEPS.map((item, index) => (
                        <li key={item.label} className="min-w-0">
                            <button type="button" disabled={!hydrated} onClick={() => setStep(index)}
                                aria-current={index === step ? 'step' : undefined}
                                className={`flex min-h-12 w-full min-w-0 flex-col items-center justify-center rounded-xl border p-2 text-xs font-bold sm:flex-row sm:gap-2 sm:text-sm ${index === step ? 'border-navy-700 bg-navy-700 text-white' : 'border-line bg-muted text-navy-800 hover:border-navy-200'}`}>
                                <span className="text-[11px] opacity-80">{index + 1}</span> <span className="break-words">{item.label}</span>
                            </button>
                        </li>
                    ))}
                </ol>
                <div className="mt-5" aria-live="polite">
                    <p className="text-xs font-bold uppercase tracking-widest text-navy-600">Step {step + 1} of {STEPS.length}</p>
                    <h2 className="mt-1 text-xl font-extrabold text-navy-800 sm:text-2xl">{STEPS[step].heading}</h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{STEPS[step].detail}</p>
                </div>

                <form method="get" action="/college-match#match-results" onSubmit={handleSubmit} className="mt-5">
                    <input type="hidden" name="run" value="1" />
                    <fieldset disabled={!hydrated} hidden={step !== 0} className="space-y-4">
                        <legend className="sr-only">Study interests and ownership</legend>
                        <div>
                            <label htmlFor={disciplineId} className="mb-1.5 block text-sm font-bold text-ink">Area of interest</label>
                            <select id={disciplineId} name="discipline" value={discipline}
                                onChange={(event) => setDiscipline(event.target.value)} className={fieldClass}>
                                <option value="">Any discipline</option>
                                {options.disciplines.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
                            </select>
                            <p className="mt-1.5 text-xs text-ink-soft">A listed discipline is not proof of a particular programme or admission eligibility.</p>
                        </div>
                        <div>
                            <label htmlFor={ownershipId} className="mb-1.5 block text-sm font-bold text-ink">Institution ownership <span className="font-normal text-ink-soft">(optional)</span></label>
                            <select id={ownershipId} name="ownership" value={ownership}
                                onChange={(event) => setOwnership(event.target.value)} className={fieldClass}>
                                <option value="">Any ownership</option>
                                {options.ownership.map((choice) => <option key={choice} value={choice}>{choice}</option>)}
                            </select>
                        </div>
                    </fieldset>
                    <fieldset disabled={!hydrated} hidden={step !== 1} className={step === 1 ? 'grid gap-4 sm:grid-cols-2' : 'hidden'}>
                        <legend className="sr-only">Preferred location</legend>
                        <div>
                            <label htmlFor={stateId} className="mb-1.5 block text-sm font-bold text-ink">Preferred state</label>
                            <select id={stateId} name="state" value={state} onChange={(event) => chooseState(event.target.value)} className={fieldClass}>
                                <option value="">Any state</option>
                                {options.states.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
                            </select>
                        </div>
                        <div>
                            <label htmlFor={cityId} className="mb-1.5 block text-sm font-bold text-ink">Preferred city <span className="font-normal text-ink-soft">(optional)</span></label>
                            <select id={cityId} name="city" value={city} onChange={(event) => setCity(event.target.value)} className={fieldClass}>
                                <option value="">Any city</option>
                                {availableCities.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}{!state ? `, ${choice.stateLabel}` : ''}</option>)}
                            </select>
                            {state && !availableCities.length && <p className="mt-1.5 text-xs text-ink-soft">No individual city options are recorded for this state.</p>}
                        </div>
                    </fieldset>
                    <fieldset disabled={!hydrated} hidden={step !== 2} className="space-y-3">
                        <legend className="sr-only">Annual tuition preference</legend>
                        <label htmlFor={budgetId} className="block text-sm font-bold text-ink">Maximum annual tuition, ₹ <span className="font-normal text-ink-soft">(optional)</span></label>
                        <input id={budgetId} name="budget" type="number" inputMode="numeric" min="0"
                            max={MATCH_MAX_ANNUAL_BUDGET} step="1" value={budget}
                            onChange={(event) => setBudget(event.target.value)} placeholder="e.g. 150000" className={fieldClass} />
                        <ul className="flex flex-wrap gap-2" aria-label="Suggested annual budgets">
                            {[50000, 100000, 200000, 500000].map((amount) => (
                                <li key={amount}>
                                    <button type="button" aria-pressed={budget === String(amount)} onClick={() => setBudget(String(amount))}
                                        className={`min-h-11 rounded-xl border px-3 text-sm font-semibold ${budget === String(amount) ? 'border-navy-700 bg-navy-700 text-white' : 'border-line bg-muted text-navy-800 hover:border-navy-200'}`}>
                                        {formatCompactINR(amount)}
                                    </button>
                                </li>
                            ))}
                            <li><button type="button" aria-pressed={budget === ''} onClick={() => setBudget('')}
                                className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold text-navy-700 hover:bg-muted">No target</button></li>
                        </ul>
                        <p className="text-xs leading-relaxed text-ink-soft">This is your personal tuition target, not a fee quote. Hostel, travel and other costs are separate. Colleges with unverified fees remain visible.</p>
                    </fieldset>
                    <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                        {step > 0 && <Button type="button" disabled={!hydrated} variant="outline" size="md" onClick={() => setStep((current) => current - 1)}>Back</Button>}
                        {step < STEPS.length - 1 ? (
                            <Button type="button" disabled={!hydrated} variant="navy" size="md" onClick={() => setStep((current) => current + 1)}>Continue →</Button>
                        ) : <Button type="submit" disabled={!hydrated} variant="navy" size="md">Find my matches →</Button>}
                        <Link href="/college-match" className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-navy-700 hover:bg-muted">Reset preferences</Link>
                    </div>
                </form>
                <noscript><p className="mt-3 text-sm text-ink-soft">The interactive wizard needs JavaScript. <Link className="font-bold text-navy-700 underline" href="/colleges">Explore the college directory</Link> instead.</p></noscript>
            </div>
            <aside className="min-w-0 rounded-xl border border-navy-100 bg-navy-50 p-4">
                <h3 className="text-sm font-extrabold text-navy-800">Your preferences at a glance</h3>
                <dl className="mt-3 space-y-3">
                    {summaries.map((summary) => (
                        <div key={summary.label} className="min-w-0 border-b border-navy-100 pb-2 last:border-0">
                            <dt className="text-xs font-semibold text-navy-600">{summary.label}</dt>
                            <dd className="mt-0.5 break-words text-sm font-bold text-navy-800">{summary.value}</dd>
                        </div>
                    ))}
                </dl>
                <p className="mt-4 border-t border-navy-100 pt-3 text-xs leading-relaxed text-navy-700">No account needed. Preferences are used for catalogue filtering, not an admission decision, credit check or probability score.</p>
            </aside>
        </section>
    );
}
