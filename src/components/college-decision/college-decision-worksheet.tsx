'use client';
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { DecisionCatalogueImport } from './decision-catalogue-import';
import { createDecisionLocalStore } from '@/lib/decision-local-store';
import { downloadDecisionCsv } from '@/lib/college-decision-export';
import {
    DECISION_CRITERIA, DECISION_STORAGE_KEY, MAX_DECISION_CANDIDATES, MAX_DECISION_NAME, MAX_DECISION_NOTE, RATING_OPTIONS, WEIGHT_OPTIONS,
    assessDecisionCandidate, createDecisionCandidate, criterionMap,
    formatDecisionScore, newDecisionId, validateDecisionCandidate, type DecisionCandidate, type DecisionCriterion, type DecisionRating, type DecisionWeight, type DecisionWorksheet,
} from '@/lib/college-decision';

const field = 'min-h-11 min-w-0 w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm text-navy-900 focus-visible:outline-2 focus-visible:outline-navy-600';
const secondary = 'min-h-11 rounded-lg border border-line bg-white px-3 py-2.5 text-sm font-bold text-navy-800 hover:bg-navy-50 disabled:opacity-40';
const primary = 'min-h-11 rounded-lg bg-navy-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-navy-700 disabled:opacity-40';

export function CollegeDecisionWorksheet() {
    const [store] = useState(() => createDecisionLocalStore(() => window.localStorage));
    const { state, persistent: persist } = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
    const [name, setName] = useState('');
    const nameInput = useRef<HTMLInputElement>(null);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [removing, setRemoving] = useState<DecisionCandidate | null>(null);
    useEffect(() => {
        const listener = (event: StorageEvent) => { if (event.key === DECISION_STORAGE_KEY || event.key === null) store.refresh(); };
        window.addEventListener('storage', listener);
        return () => window.removeEventListener('storage', listener);
    }, [store]);

    function update(transform: (current: DecisionWorksheet) => DecisionWorksheet | string) {
        const result = store.mutate(current => {
            const next = transform(current);
            return typeof next === 'string' ? { ok: false, error: next } : { ok: true, state: next };
        });
        setError(result.ok ? '' : result.error);
        return result.ok;
    }
    function add(candidateName: string, slug?: string) {
        if (!update(current => {
            const problem = validateDecisionCandidate(current.candidates, candidateName, slug);
            return problem ?? { ...current, candidates: [...current.candidates, createDecisionCandidate(candidateName, newDecisionId(), slug)] };
        })) return;
        setNotice(candidateName.trim() + ' added.');
        if (!slug) setName('');
    }
    function remove(candidate: DecisionCandidate) {
        if (!removing) return;
        const removed = update(current => {
            const latest = current.candidates.find(row => row.id === candidate.id);
            if (!latest) return 'This college was already removed.';
            if (JSON.stringify(latest) !== JSON.stringify(removing)) return 'This college changed in another tab. Review it before confirming removal again.';
            return { ...current, candidates: current.candidates.filter(row => row.id !== candidate.id) };
        });
        setRemoving(null);
        if (removed) { setNotice(candidate.name + ' removed.'); nameInput.current?.focus(); }
    }
    function addManual(event: FormEvent) { event.preventDefault(); add(name); }
    if (!state) return <p role="status" className="rounded-panel border border-line bg-white p-5 text-sm">Loading your private worksheet…</p>;
    const active = DECISION_CRITERIA.filter(({ id }) => state.weights[id] > 0);
    function changeCandidate(id: string, criterion: DecisionCriterion, field: 'ratings' | 'notes', value: DecisionRating | string) {
        update(current => {
            if (!current.candidates.some(row => row.id === id)) return 'This college is no longer in the worksheet.';
            return { ...current, candidates: current.candidates.map(row => {
                if (row.id !== id) return row;
                return field === 'notes' && typeof value === 'string'
                    ? { ...row, notes: { ...row.notes, [criterion]: value } }
                    : field === 'ratings' && typeof value !== 'string'
                        ? { ...row, ratings: { ...row.ratings, [criterion]: value } }
                        : row;
            }) };
        });
    }
    return <div className="space-y-5">
        <section className="rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
            <h2 className="text-lg font-extrabold text-navy-800">1. Decide what matters to you</h2>
            <p className="mt-1 text-sm text-ink-soft">No priorities or college scores are prefilled. Adjust the importance of each criterion to your goals.</p>
            <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className={secondary} onClick={() => update(current => ({ ...current, weights: criterionMap<DecisionWeight>(1) }))}>Use equal priorities</button>
                <button type="button" className={secondary} onClick={() => update(current => ({ ...current, weights: criterionMap<DecisionWeight>(0) }))}>Clear weights</button>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {DECISION_CRITERIA.map(criterion => <label key={criterion.id} className="min-w-0 space-y-2 rounded-xl border border-line p-3">
                    <span className="block font-bold text-navy-800">{criterion.label}</span>
                    <select aria-label={criterion.label + ' priority'} className={field} value={state.weights[criterion.id]} onChange={event => update(current => ({ ...current, weights: { ...current.weights, [criterion.id]: Number(event.target.value) as DecisionWeight } }))}>
                        {WEIGHT_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                    <span className="block text-xs leading-relaxed text-ink-soft">{criterion.question}</span>
                </label>)}
            </div>
        </section>
        <section className="rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
            <h2 className="text-lg font-extrabold text-navy-800">2. Add your alternatives <span className="text-sm text-ink-soft">({state.candidates.length}/{MAX_DECISION_CANDIDATES})</span></h2>
            <p className="mt-1 text-sm text-ink-soft">Include any institution you are considering, even if it is not in our catalogue.</p>
            <form className="mt-4 flex flex-wrap items-end gap-2" onSubmit={addManual}>
                <label className="min-w-0 flex-[1_1_230px]"><span className="mb-1 block text-sm font-bold text-navy-800">College name</span><input ref={nameInput} className={field} value={name} maxLength={MAX_DECISION_NAME} onChange={event => setName(event.target.value)} placeholder="Enter a college name" /></label>
                <button type="submit" className={primary} disabled={state.candidates.length >= MAX_DECISION_CANDIDATES}>Add college</button>
            </form>
            {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
            <p role="status" className="mt-2 text-sm text-ink-soft">{notice}</p>
            <div className="mt-4"><DecisionCatalogueImport candidates={state.candidates} onAdd={add} /></div>
        </section>
        <section className="space-y-3">
            <div className="rounded-panel border border-line bg-white p-4 sm:p-5">
                <h2 className="text-lg font-extrabold text-navy-800">3. Review evidence, then compare your fit</h2>
                <p className="mt-1 text-sm text-ink-soft">Ratings are your personal judgement. Unknown is never counted as zero or ignored to inflate a score. A weighted fit score appears only when all your active criteria have ratings.</p>
                {active.length === 0 && <p className="mt-3 rounded-lg bg-navy-50 p-3 text-sm text-navy-800">Choose at least one priority to calculate personal fit. You can still record research notes.</p>}
            </div>
            {state.candidates.length === 0 && <p className="rounded-panel border border-dashed border-line bg-white p-5 text-center text-sm text-ink-soft">Your alternatives will appear here. Add a college to start reviewing your priorities.</p>}
            <div className="grid min-w-0 gap-4 lg:grid-cols-2">
                {state.candidates.map(candidate => {
                    const assessment = assessDecisionCandidate(candidate, state.weights);
                    return <article key={candidate.id} className="min-w-0 rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0 flex-1"><h3 className="break-words text-lg font-extrabold text-navy-800">{candidate.name}</h3>{candidate.catalogueSlug && <Link className="text-sm font-semibold text-navy-700 underline" href={'/colleges/' + candidate.catalogueSlug}>Public college profile</Link>}</div>
                            <div className="rounded-lg bg-navy-50 p-3 text-right"><p className="text-xs font-semibold text-ink-soft">Personal fit</p><p className="text-xl font-extrabold text-navy-800">{formatDecisionScore(assessment.score)}</p><p className="text-xs text-ink-soft">{assessment.ratedCount}/{assessment.activeCount} active criteria rated</p></div>
                        </div>
                        <div className="mt-3 space-y-3">
                            {DECISION_CRITERIA.map(criterion => <details key={criterion.id} open={state.weights[criterion.id] > 0} className="rounded-lg border border-line p-3">
                                <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold text-navy-800">{criterion.label} <span className="font-normal text-ink-soft">· {WEIGHT_OPTIONS[state.weights[criterion.id]].label}</span></summary>
                                <p className="mt-2 text-xs text-ink-soft">{criterion.question}</p>
                                <label className="mt-2 block space-y-1"><span className="text-xs font-semibold text-navy-800">Your assessment</span><select className={field} aria-label={candidate.name + ' ' + criterion.label + ' rating'} value={candidate.ratings[criterion.id] ?? ''} onChange={event => changeCandidate(candidate.id, criterion.id, 'ratings', event.target.value ? Number(event.target.value) as DecisionRating : null)}><option value="">Not rated / unknown</option>{RATING_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
                                <label className="mt-2 block space-y-1"><span className="text-xs font-semibold text-navy-800">Evidence or question (optional)</span><textarea aria-label={candidate.name + ' ' + criterion.label + ' notes'} className={field} rows={2} maxLength={MAX_DECISION_NOTE} value={candidate.notes[criterion.id]} onChange={event => changeCandidate(candidate.id, criterion.id, 'notes', event.target.value)} /></label>
                            </details>)}
                        </div>
                        {assessment.missing.length > 0 && <div className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-950"><p className="font-bold">Investigate next</p><ul className="mt-1 list-disc space-y-1 pl-4">{assessment.missing.map(id => <li key={id}>{DECISION_CRITERIA.find(row => row.id === id)?.question}</li>)}</ul></div>}
                        {assessment.tradeOffs.length > 0 && <div className="mt-3 rounded-lg bg-navy-50 p-3 text-sm text-navy-800"><p className="font-bold">Trade-offs you rated low</p><ul className="mt-1 list-disc pl-4">{assessment.tradeOffs.map(id => <li key={id}>{DECISION_CRITERIA.find(row => row.id === id)?.label}</li>)}</ul></div>}
                        <div className="mt-4 flex flex-wrap items-center gap-2">
                            {removing?.id === candidate.id ? <><p className="text-sm text-red-700">Remove this college and its notes?</p><button type="button" className={secondary} onClick={() => setRemoving(null)}>Cancel</button><button type="button" className={secondary} onClick={() => remove(candidate)}>Confirm removal</button></> : <button type="button" className={secondary} onClick={() => setRemoving(candidate)}>Remove {candidate.name}</button>}
                        </div>
                    </article>;
                })}
            </div>
        </section>
        <section className="rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
            <h2 className="text-lg font-extrabold text-navy-800">4. Keep your private decision notes</h2>
            {!persist && <p role="alert" className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">Local storage is unavailable or existing data could not be read. Changes in this session will not be saved. Export before leaving; reload explicitly to retry local storage.</p>}
            <p className="mt-2 text-sm text-ink-soft">Normally saved only in this browser, not your account. Edits read the latest saved worksheet first; simultaneous tab edits may still conflict. Anyone using this browser profile may see your notes. Avoid passwords, ID numbers or sensitive financial details. The CSV includes personal notes; only share it if you choose.</p>
            <button type="button" className={primary + ' mt-4'} disabled={!state.candidates.length} onClick={() => downloadDecisionCsv(store.refresh())}>Download private worksheet (.csv)</button>
        </section>
    </div>;
}
