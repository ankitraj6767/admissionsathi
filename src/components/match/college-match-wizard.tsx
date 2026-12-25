'use client';

import { useEffect, useId, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { ArrowRight, Check, ChevronLeft, Compass, MapPin, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { IntentLink as Link } from '@/components/ui/intent-link';
import type { MatchOptions, MatchPreferences } from '@/lib/college-match';
import { MATCH_MAX_ANNUAL_BUDGET } from '@/lib/college-match';
import { formatCompactINR } from '@/lib/utils';
import { exactAnnualRupees, validBudgetDraft } from '@/lib/college-match-presentation';

const STEPS = [
    { label:'Interests', heading:'What would you like to study?', detail:'Choose a discipline and institution type, or leave both open.', icon:Compass },
    { label:'Location', heading:'Where would you prefer to study?', detail:'Choose a state or city represented in the published catalogue.', icon:MapPin },
    { label:'Budget', heading:'What is your annual tuition target?', detail:'Your optional target orders colleges with recorded, explicitly verified tuition ranges. It does not remove colleges.', icon:Wallet },
] as const;
const subscribeHydration = () => () => undefined;
const clientReady = () => true;
const serverReady = () => false;
const fieldClass = 'min-h-12 w-full min-w-0 rounded-xl border border-line bg-white px-3 py-2.5 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600 sm:text-sm';
const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600';

export function CollegeMatchWizard({ options, initial, submitted }: { options: MatchOptions; initial: MatchPreferences; submitted: boolean }) {
    const hydrated = useSyncExternalStore(subscribeHydration, clientReady, serverReady);
    const disciplineId = useId(), ownershipId = useId(), stateId = useId(), cityId = useId(), budgetId = useId();
    const headingRef = useRef<HTMLHeadingElement>(null);
    const budgetRef = useRef<HTMLInputElement>(null);
    const focusStep = useRef(false);
    const initialState = options.states.some(({ value }) => value === initial.state) ? initial.state : '';
    const initialCity = options.cities.find(({ value, state }) => value === initial.city && (!initialState || state === initialState))?.value ?? '';
    const [step, setStep] = useState(submitted ? 2 : 0);
    const [discipline, setDiscipline] = useState(options.disciplines.some(({ value }) => value === initial.discipline) ? initial.discipline : '');
    const [ownership, setOwnership] = useState(options.ownership.includes(initial.ownership) ? initial.ownership : '');
    const [state, setState] = useState(initialState);
    const [city, setCity] = useState(initialCity);
    const [budget, setBudget] = useState(initial.annualBudget === null ? '' : String(initial.annualBudget));
    const [cityNotice, setCityNotice] = useState('');
    const availableCities = state ? options.cities.filter((choice) => choice.state === state) : options.cities;
    const cityChoice = options.cities.find((choice) => choice.value === city);
    const stateLabel = options.states.find((choice) => choice.value === state)?.label ?? cityChoice?.stateLabel;
    const disciplineLabel = options.disciplines.find((choice) => choice.value === discipline)?.label;
    const validBudget = validBudgetDraft(budget);
    const draftChanged = submitted && (discipline !== initial.discipline || state !== initial.state || city !== initial.city || ownership !== initial.ownership
        || budget !== (initial.annualBudget === null ? '' : String(initial.annualBudget)));
    const summaries = [
        { label:'Discipline', value:disciplineLabel ?? 'Any discipline' },
        { label:'Ownership', value:ownership || 'Any ownership' },
        { label:'Location', value:[cityChoice?.label, stateLabel].filter(Boolean).join(', ') || 'Anywhere' },
        { label:'Annual tuition target', value:!validBudget ? 'Invalid — review budget' : budget === '' ? 'No target' : exactAnnualRupees(Number(budget)) },
    ];

    useEffect(() => {
        if (!focusStep.current) return;
        focusStep.current = false;
        headingRef.current?.focus();
    }, [step]);

    function moveStep(next: number) {
        if (next === step) { headingRef.current?.focus(); return; }
        focusStep.current = true;
        setStep(next);
    }
    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        if (step < STEPS.length - 1) {
            event.preventDefault();
            moveStep(step + 1);
        } else if (!validBudget) {
            event.preventDefault();
            budgetRef.current?.focus();
        }
    }
    function chooseState(value: string) {
        setState(value);
        if (city && value && !options.cities.some((choice) => choice.value === city && choice.state === value)) {
            setCity('');
            setCityNotice('The previous city was cleared because it is outside the selected state.');
        } else setCityNotice('');
    }
    const StepIcon = STEPS[step].icon;

    return (
        <section id="match-preferences" aria-labelledby="match-preferences-title" aria-busy={!hydrated}
            className="scroll-mt-28 grid min-w-0 gap-4 rounded-panel border border-navy-100 bg-white p-3 shadow-card sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] lg:p-6">
            <aside className="min-w-0 rounded-2xl border border-navy-100 bg-navy-50 p-3 sm:p-4 lg:col-start-2 lg:row-start-1 lg:self-start">
                <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-2">
                    <h2 id="match-preferences-title" className="text-sm font-extrabold text-navy-900">{submitted ? 'Refine your preferences' : 'Your shortlist preferences'}</h2>
                    {submitted && <a href="#match-results" className={`inline-flex min-h-11 items-center rounded-lg text-xs font-bold text-navy-700 underline ${focus}`}>View results</a>}
                </div>
                <dl className="mt-2 grid min-w-0 grid-cols-2 gap-2 lg:grid-cols-1">
                    {summaries.map(({ label, value }) => <div key={label} className="min-w-0 rounded-xl border border-white bg-white/80 p-2.5">
                        <dt className="break-words text-[11px] font-semibold text-navy-600">{label}</dt>
                        <dd className="mt-0.5 break-words text-sm font-bold leading-tight text-navy-900 [overflow-wrap:anywhere]">{value}</dd>
                    </div>)}
                </dl>
                {draftChanged && <p role="status" className="mt-3 rounded-lg bg-orange-50 p-2 text-xs font-semibold text-orange-800">Draft changed. Run the match again to update your results.</p>}
                <p className="mt-3 text-xs leading-relaxed text-navy-700">No account needed. Your selected preferences appear in the page URL so you can revisit or share the search; your budget target is optional. No admission score is calculated.</p>
            </aside>
            <div className="min-w-0 lg:col-start-1 lg:row-start-1">
                <ol aria-label="Matcher steps" className="grid min-w-0 grid-cols-3 gap-1.5 sm:gap-2">
                    {STEPS.map((item, index) => <li key={item.label} className="min-w-0">
                        <button type="button" disabled={!hydrated} onClick={() => moveStep(index)} aria-current={index === step ? 'step' : undefined}
                            className={`flex min-h-12 w-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl border p-2 text-xs font-bold sm:flex-row sm:gap-2 sm:text-sm ${focus} ${index === step ? 'border-navy-700 bg-navy-700 text-white' : 'border-line bg-white text-navy-800 hover:bg-navy-50'}`}>
                            <span className="text-[11px]" aria-hidden>{index < step ? <Check className="h-4 w-4" /> : index + 1}</span>
                            <span className="min-w-0 break-words"><span className="sr-only">{index + 1} </span>{item.label}</span>
                        </button>
                    </li>)}
                </ol>
                <div className="mt-5 flex min-w-0 items-start gap-3">
                    <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-navy-700"><StepIcon className="h-5 w-5" aria-hidden /></span>
                    <div className="min-w-0">
                        <p className="text-xs font-bold uppercase tracking-wide text-navy-600">Step {step + 1} of {STEPS.length}</p>
                        <h3 ref={headingRef} tabIndex={-1} className="mt-1 text-xl font-extrabold leading-tight text-navy-900 outline-none sm:text-2xl">{STEPS[step].heading}</h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{STEPS[step].detail}</p>
                    </div>
                </div>

                <form method="get" action="/college-match#match-results" noValidate onSubmit={handleSubmit} className="mt-5">
                    <input type="hidden" name="run" value="1" />
                    <fieldset disabled={!hydrated} hidden={step !== 0} className="min-w-0 space-y-4">
                        <legend className="sr-only">Study interests and ownership</legend>
                        <div>
                            <label htmlFor={disciplineId} className="mb-1.5 block text-sm font-bold text-ink">Area of interest</label>
                            <select id={disciplineId} name="discipline" value={discipline} aria-describedby={disciplineId+'-hint'}
                                onChange={(event) => setDiscipline(event.target.value)} className={fieldClass}>
                                <option value="">Any discipline</option>
                                {options.disciplines.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
                            </select>
                            <p id={disciplineId+'-hint'} className="mt-1.5 text-xs text-ink-soft">{options.disciplines.length ? 'A listed discipline does not establish programme availability or eligibility.' : 'No individual discipline options are recorded; you can search all published institutions.'}</p>
                        </div>
                        <div>
                            <label htmlFor={ownershipId} className="mb-1.5 block text-sm font-bold text-ink">Institution ownership <span className="font-normal text-ink-soft">(optional)</span></label>
                            <select id={ownershipId} name="ownership" value={ownership} onChange={(event) => setOwnership(event.target.value)} className={fieldClass}>
                                <option value="">Any ownership</option>
                                {options.ownership.map((choice) => <option key={choice} value={choice}>{choice}</option>)}
                            </select>
                            {!options.ownership.length && <p className="mt-1.5 text-xs text-ink-soft">No individual ownership choices are recorded.</p>}
                        </div>
                    </fieldset>
                    <fieldset disabled={!hydrated} hidden={step !== 1} className={step === 1 ? 'grid min-w-0 gap-4 sm:grid-cols-2' : 'hidden'}>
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
                            <select id={cityId} name="city" value={city} onChange={(event) => {setCity(event.target.value);setCityNotice('');}} className={fieldClass}>
                                <option value="">Any city</option>
                                {availableCities.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}{!state ? `, ${choice.stateLabel}` : ''}</option>)}
                            </select>
                            {!availableCities.length && <p className="mt-1.5 text-xs text-ink-soft">No individual city options are recorded{state ? ' for this state' : ''}.</p>}
                            {cityNotice && <p role="status" className="mt-2 text-xs font-medium text-navy-700">{cityNotice}</p>}
                        </div>
                    </fieldset>
                    <fieldset disabled={!hydrated} hidden={step !== 2} className="min-w-0 space-y-3">
                        <legend className="sr-only">Annual tuition preference</legend>
                        <label htmlFor={budgetId} className="block text-sm font-bold text-ink">Maximum annual tuition, ₹ <span className="font-normal text-ink-soft">(optional)</span></label>
                        <input ref={budgetRef} id={budgetId} name="budget" type="text" inputMode="numeric" maxLength={12}
                            value={budget} onChange={(event) => setBudget(event.target.value)} placeholder="e.g. 150000"
                            aria-invalid={!validBudget || undefined} aria-describedby={budgetId+'-hint'+(!validBudget ? ' '+budgetId+'-error' : '')}
                            className={fieldClass + (!validBudget ? ' border-red-alert' : '')} />
                        {!validBudget && <p id={budgetId+'-error'} role="alert" className="text-xs font-semibold text-red-alert">Enter whole rupees from ₹0 to {exactAnnualRupees(MATCH_MAX_ANNUAL_BUDGET)} without commas or decimals, or clear the target.</p>}
                        <ul className="flex min-w-0 flex-wrap gap-2" aria-label="Suggested annual budgets">
                            {[50000,100000,200000,500000].map((amount) => <li key={amount}>
                                <button type="button" aria-pressed={budget === String(amount)} onClick={() => setBudget(String(amount))}
                                    className={`min-h-11 rounded-xl border px-3 text-sm font-semibold ${focus} ${budget === String(amount) ? 'border-navy-700 bg-navy-700 text-white' : 'border-line bg-white text-navy-800 hover:bg-navy-50'}`}>{formatCompactINR(amount)}</button>
                            </li>)}
                            <li><button type="button" aria-pressed={budget === ''} onClick={() => setBudget('')}
                                className={`min-h-11 rounded-xl border px-3 text-sm font-semibold ${focus} ${budget === '' ? 'border-navy-700 bg-navy-700 text-white' : 'border-line text-navy-700 hover:bg-muted'}`}>No target</button></li>
                        </ul>
                        <p id={budgetId+'-hint'} className="rounded-xl bg-muted p-3 text-xs leading-relaxed text-ink-soft">Annual tuition only, not a fee quote. Hostel, travel and other costs are separate. Colleges with unverified fees and those above your target remain visible.</p>
                    </fieldset>
                    <div className="mt-5 grid min-w-0 grid-cols-2 gap-2 border-t border-line pt-4 sm:flex sm:flex-wrap sm:items-center">
                        {step > 0 && <Button type="button" disabled={!hydrated} variant="outline" size="md" className="min-w-0" onClick={() => moveStep(step-1)}><ChevronLeft className="h-4 w-4" aria-hidden /> Back</Button>}
                        {step < STEPS.length-1
                            ? <Button type="button" disabled={!hydrated} variant="navy" size="md" className={step === 0 ? 'col-span-2 min-w-0' : 'min-w-0'} onClick={() => moveStep(step+1)}>Continue <ArrowRight className="h-4 w-4" aria-hidden /></Button>
                            : <Button type="submit" disabled={!hydrated} variant="navy" size="md" className="min-w-0 whitespace-normal px-3 text-xs sm:text-sm">Find my matches <ArrowRight className="h-4 w-4" aria-hidden /></Button>}
                        <Link href="/college-match" className={`col-span-2 inline-flex min-h-11 items-center justify-center rounded-xl px-3 text-sm font-semibold text-navy-700 hover:bg-muted ${focus}`}>Reset preferences</Link>
                    </div>
                </form>
                <noscript><p className="mt-3 text-sm text-ink-soft">The guided wizard needs JavaScript. <Link className="font-bold text-navy-700 underline" href="/college-match?run=1#match-results">Browse all published matches</Link> or <Link className="font-bold text-navy-700 underline" href="/colleges">explore the college directory</Link>.</p></noscript>
            </div>
        </section>
    );
}
