'use client';

import { useId, useRef, useState } from 'react';
import { Download, Plus } from 'lucide-react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import {
    blankEducationCostYear, calculateEducationCostPlan, downloadEducationCostCsv, educationCostMoney,
    COST_FIELDS, FUND_FIELDS, MAX_STUDY_YEARS, MAX_COST_RUPEES,
    type EducationCostField, type EducationCostYear,
} from '@/lib/finance/education-cost-planner';

type PlanResult = ReturnType<typeof calculateEducationCostPlan>;
const money = (value: number | null) => value === null ? 'Not determined' : educationCostMoney(value);

function CostYearCard({ index, draft, result, update }: {
    index: number; draft: EducationCostYear; result: PlanResult['years'][number];
    update: (field: EducationCostField, value: string) => void;
}) {
    const heading = useId(), prefix = useId();
    function field({ key, label, hint }: { key: EducationCostField; label: string; hint: string }) {
        const id = `${prefix}-${key}`;
        const invalid = result.amounts[key].state === 'invalid';
        return <Field key={key} label={`${label} (₹)`} htmlFor={id} hint={hint}
            error={invalid ? `Enter 0 to ${MAX_COST_RUPEES.toLocaleString('en-IN')} rupees, up to 2 decimal places, or leave blank.` : undefined}>
            <Input id={id} type="text" inputMode="decimal" autoComplete="off" maxLength={16}
                value={draft[key]} onChange={event => update(key, event.target.value)}
                invalid={invalid} aria-describedby={id + (invalid ? '-error' : '-hint')} placeholder="Unknown until entered" />
        </Field>;
    }

    return <article aria-labelledby={heading} className="min-w-0 space-y-4 rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 id={heading} className="text-lg font-extrabold text-navy-900">Study year {index + 1}</h3>
            <span className="rounded-full bg-muted/60 px-3 py-1 text-xs font-bold text-ink">{result.invalid ? 'Check invalid amounts' : result.missing ? `${result.missing} amounts unknown` : 'All amounts entered'}</span>
        </div>
        <fieldset className="min-w-0">
            <legend className="mb-2 text-sm font-bold text-navy-900">Gross costs for this year</legend>
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">{COST_FIELDS.map(field)}</div>
        </fieldset>
        <fieldset className="min-w-0 border-t border-line pt-4">
            <legend className="px-1 text-sm font-bold text-navy-900">Confirmed and available funding</legend>
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">{FUND_FIELDS.map(field)}</div>
        </fieldset>
        <dl className="grid min-w-0 gap-3 rounded-xl bg-navy-50/60 p-3 sm:grid-cols-2">
            {[
                { label: 'Complete cost estimate', value: money(result.costs.completePaise), detail: result.costs.completePaise === null ? result.costs.entered ? `Known entered costs: ${educationCostMoney(result.costs.knownPaise)} (partial)` : 'No cost amounts entered' : 'From your entered costs' },
                { label: 'Complete allocated funding', value: money(result.funding.completePaise), detail: result.funding.completePaise === null ? result.funding.entered ? `Known entered funds: ${educationCostMoney(result.funding.knownPaise)} (partial)` : 'No funding amounts entered' : 'Confirmed aid plus other available funds' },
                { label: 'Uncovered amount', value: money(result.gapPaise), detail: result.gapPaise === null ? 'Complete all costs and funds first' : 'Remaining cost in this study year' },
                { label: 'Unallocated funding', value: money(result.excessPaise), detail: 'Not automatically carried to another year' },
            ].map(fact => <div key={fact.label} className="min-w-0"><dt className="text-xs font-semibold text-ink-soft">{fact.label}</dt>
                <dd className="mt-1 break-words text-lg font-extrabold text-navy-900 tabular-nums">{fact.value}</dd>
                <p className="mt-1 text-xs leading-relaxed text-ink-soft">{fact.detail}</p></div>)}
        </dl>
    </article>;
}

export function EducationCostPlanner() {
    const [drafts, setDrafts] = useState<EducationCostYear[]>(() => [blankEducationCostYear()]);
    const [confirmRemove, setConfirmRemove] = useState(false);
    const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
    const addButton = useRef<HTMLButtonElement>(null);
    const plan = calculateEducationCostPlan(drafts);
    const anyEntered = plan.enteredCosts + plan.enteredFunding > 0;
    const hasLastData = Object.values(drafts[drafts.length - 1]!).some(value => value.trim() !== '');

    function removeLast() {
        setDrafts(previous => previous.length > 1 ? previous.slice(0, -1) : previous);
        setConfirmRemove(false);
        setMessage(null);
        requestAnimationFrame(() => addButton.current?.focus());
    }

    return <div className="min-w-0 space-y-5">
        <section aria-labelledby="cost-summary-heading" className="rounded-2xl bg-navy-900 p-4 text-white shadow-card sm:p-6">
            <h2 id="cost-summary-heading" className="text-xl font-extrabold text-white">Your education cost picture</h2>
            <p className="mt-1 text-sm leading-relaxed text-navy-50">For {drafts.length} study {drafts.length === 1 ? 'year' : 'years'}. Calculated from your manual entries only; we do not independently confirm them and nothing is inferred from the college name, historical placement data or location.</p>
            <div className="mt-4 grid min-w-0 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {[
                    { label: 'Programme cost estimate', value: money(plan.totalCostPaise), help: plan.totalCostPaise === null ? plan.enteredCosts ? `${educationCostMoney(plan.knownCostPaise)} known cost subtotal; incomplete` : 'No costs entered yet' : 'All study-year costs entered' },
                    { label: 'Entered confirmed funds', value: money(plan.totalFundingPaise), help: plan.totalFundingPaise === null ? plan.enteredFunding ? `${educationCostMoney(plan.knownFundingPaise)} known funding subtotal; incomplete` : 'No funds entered yet' : 'All study-year funds entered' },
                    { label: 'Uncovered amount across years', value: money(plan.totalGapPaise), help: 'Sum of each year’s shortfall; no transfers assumed' },
                    { label: 'Unallocated entered funds', value: money(plan.totalExcessPaise), help: 'Sum of each year’s excess; not carried over automatically' },
                ].map(item => <div key={item.label} className="min-w-0 rounded-xl bg-white/10 p-3"><p className="text-xs font-bold text-navy-50">{item.label}</p>
                    <p className="mt-1 break-words text-xl font-extrabold tabular-nums">{item.value}</p>
                    <p className="mt-1 text-xs leading-relaxed text-navy-50">{item.help}</p></div>)}
            </div>
            <p role="status" aria-live="polite" className="mt-3 text-xs font-semibold text-navy-50">{plan.invalid ? `${plan.invalid} invalid amount${plan.invalid === 1 ? '' : 's'}. Correct them to complete the calculation.` : plan.missing ? `${plan.missing} amounts still unknown. Enter confirmed figures or explicit zero if none applies.` : 'All amounts entered. These estimates still need source and payment-timing verification.'}</p>
        </section>

        <aside className="rounded-xl border border-navy-100 bg-navy-50 p-4 text-sm leading-relaxed text-navy-900">
            <strong>Private, temporary planning:</strong> amounts stay in this open browser page; no account save, local storage, analytics values or upload. Closing or reloading clears them. Download a local CSV before leaving if you want a copy; keep the file private.
        </aside>
        <section className="space-y-3" aria-labelledby="study-year-heading">
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div><h2 id="study-year-heading" className="text-xl font-extrabold text-navy-900">Enter expenses and funding by study year</h2>
                    <p className="mt-1 text-sm leading-relaxed text-ink-soft">Use official fee and accommodation notices and your own year-specific estimates. Enter amounts in Indian rupees, not monthly rates; leave unknown values blank. If a fee already excludes aid, do not subtract that aid again.</p></div>
            </div>
            {drafts.map((year, index) => <CostYearCard key={index} index={index} draft={year} result={plan.years[index]!}
                update={(field, value) => { setDrafts(previous => previous.map((row, i) => i === index ? { ...row, [field]: value } : row)); setMessage(null); setConfirmRemove(false); }} />)}
            <div className="flex flex-wrap gap-2">
                <Button ref={addButton} type="button" variant="navy" size="lg" disabled={drafts.length === MAX_STUDY_YEARS} onClick={() => {
                    setDrafts(previous => previous.length < MAX_STUDY_YEARS ? [...previous, blankEducationCostYear()] : previous);
                    setConfirmRemove(false); setMessage(null);
                }}><Plus className="h-4 w-4" aria-hidden /> Add study year</Button>
                {drafts.length > 1 && <Button type="button" variant="outline" size="lg" aria-expanded={confirmRemove} onClick={() => hasLastData ? setConfirmRemove(true) : removeLast()}>Remove year {drafts.length}</Button>}
            </div>
            <p className="text-xs text-ink-soft">Plan up to {MAX_STUDY_YEARS} study years. {drafts.length === MAX_STUDY_YEARS ? 'Year limit reached.' : 'Enter each year separately; future costs are not copied or escalated automatically.'}</p>
            {confirmRemove && <div className="rounded-xl border border-orange-200 bg-orange-50 p-3">
                <p className="text-sm font-bold text-ink">Remove the entered amounts for study year {drafts.length}?</p>
                <div className="mt-2 flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={() => setConfirmRemove(false)}>Keep year</Button>
                    <Button type="button" variant="danger" onClick={removeLast}>Confirm remove year</Button></div>
            </div>}
        </section>

        <section aria-labelledby="cost-download-heading" className="rounded-2xl border border-line bg-white p-4 shadow-card">
            <h2 id="cost-download-heading" className="font-extrabold text-navy-900">Take a private copy</h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">Download the entered numeric amounts and per-year totals as a CSV. Unknown fields and unavailable totals remain blank, not zero. A partial file is marked incomplete.</p>
            <Button type="button" variant="outline" size="lg" className="mt-3" disabled={!anyEntered || plan.invalid > 0} onClick={() => {
                try { downloadEducationCostCsv(drafts); setMessage({ text: 'Local CSV download requested. No information was uploaded.', error: false }); }
                catch { setMessage({ text: 'Could not create the local CSV. Your amounts remain here.', error: true }); }
            }}><Download className="h-4 w-4" aria-hidden /> Download cost plan (.csv)</Button>
            {message && <p role={message.error ? 'alert' : 'status'} className="mt-2 text-sm font-semibold text-ink">{message.text}</p>}
        </section>

        <aside aria-labelledby="verify-cost-heading" className="space-y-2 rounded-2xl border border-line bg-white p-4">
            <h2 id="verify-cost-heading" className="font-extrabold text-navy-900">Before acting on these numbers</h2>
            <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-ink-soft">
                <li>Check the exact campus, programme, fee cycle, mandatory charges, hostel meal terms and refund rules in the issuer’s written notices.</li>
                <li>Check due dates and refundable deposits separately; this is not a monthly cash-flow schedule. Do not count unconfirmed aid, income or loan disbursements.</li>
                <li>An uncovered amount is an amount to research, not a recommendation to borrow, a lender quote or an affordability decision.</li>
            </ul>
            <div className="flex flex-wrap gap-2 pt-2">
                {[
                    { href: '/education-funding', label: 'Official funding resources' },
                    { href: '/scholarship-finder', label: 'Reviewed scholarships' },
                    { href: '/education-loans/calculator', label: 'Model repayments separately' },
                    { href: '/colleges', label: 'Find college fee sources' },
                    { href: '/college-decision', label: 'Compare your priorities' },
                ].map(link => <Link key={link.href} href={link.href} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700 hover:bg-navy-50">{link.label}</Link>)}
            </div>
        </aside>
    </div>;
}
