'use client';
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { DecisionCatalogueImport } from './decision-catalogue-import';
import { createDecisionLocalStore } from '@/lib/decision-local-store';
import { downloadDecisionCsv } from '@/lib/college-decision-export';
import {
    DECISION_CRITERIA, DECISION_STORAGE_KEY, MAX_DECISION_CANDIDATES, MAX_DECISION_NAME, MAX_DECISION_NOTE, RATING_OPTIONS, WEIGHT_OPTIONS,
    assessDecisionCandidate, createDecisionCandidate, criterionMap, encodeDecisionWorksheet,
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
    const [candidateError,setCandidateError]=useState<{id:string;text:string}|null>(null);
    const [candidateNotice,setCandidateNotice]=useState('');
    const worksheetRef=useRef<HTMLDivElement>(null);
    const reviewHeadingRef=useRef<HTMLHeadingElement>(null);
    const focusAfterCandidate=useRef<{id?:string;action:'cancel'|'remove'|'review'}|null>(null);
    const [exportFeedback,setExportFeedback]=useState<{key:string;kind:'prepared'|'review'|'error';text:string}|null>(null);
    const [exportBlocked,setExportBlocked]=useState(false);
    const [notesReview,setNotesReview]=useState<{key:string}|null>(null);
    const exportFeedbackRef=useRef<HTMLParagraphElement>(null);
    const notesHeadingRef=useRef<HTMLHeadingElement>(null);
    const notesTriggerRef=useRef<HTMLButtonElement>(null);
    const exportFocus=useRef<'feedback'|'notes'|'trigger'|null>(null);
    const worksheetKey=state?encodeDecisionWorksheet(state):'';
    const visibleExportFeedback=exportFeedback?.key===worksheetKey?exportFeedback:null;
    const notesReady=Boolean(notesReview&&notesReview.key===worksheetKey&&!exportBlocked);
    useEffect(() => {
        const listener = (event: StorageEvent) => {
            if(event.key!==DECISION_STORAGE_KEY&&event.key!==null)return;
            const prior=store.getSnapshot().state;
            const focused=document.activeElement;
            const focusedCandidate=focused instanceof HTMLElement?focused.closest<HTMLElement>('[data-decision-card]')?.dataset.decisionCard:undefined;
            const exportHadFocus=focused instanceof HTMLElement&&Boolean(focused.closest('[data-decision-export]'));
            const latest=store.refresh();
            const key=encodeDecisionWorksheet(latest);
            if(prior&&key!==encodeDecisionWorksheet(prior)){
                // A storage event may update the UI before the user reaches
                // Export. Do not silently treat a new-tab revision as reviewed.
                if(exportHadFocus)exportFocus.current='feedback';
                setExportBlocked(true);setNotesReview(null);
                setExportFeedback({key,kind:'review',text:'The worksheet changed in another tab. Review the updated alternatives before downloading.'});
                if(focusedCandidate&&!latest.candidates.some(row=>row.id===focusedCandidate)){
                    focusAfterCandidate.current={action:'review'};
                    setCandidateError({id:focusedCandidate,text:'This college was removed in another tab.'});
                }
            }
        };
        window.addEventListener('storage', listener);
        return () => window.removeEventListener('storage', listener);
    }, [store]);

    // Inline destructive controls take focus only after their replacement
    // has rendered. Keep mobile users at the edited card, not page top.
    useEffect(()=>{
        const intended=focusAfterCandidate.current;
        if(!intended)return;
        focusAfterCandidate.current=null;
        const controls=worksheetRef.current?.querySelectorAll<HTMLButtonElement>('[data-decision-candidate]');
        const target=Array.from(controls??[]).find(control=>control.dataset.decisionCandidate===intended.id&&control.dataset.decisionAction===intended.action);
        (target??(state?.candidates.length?reviewHeadingRef.current:nameInput.current))?.focus();
    },[removing,state]);
    useEffect(()=>{
        const intended=exportFocus.current;
        if(!intended)return;
        exportFocus.current=null;
        (intended==='feedback'?exportFeedbackRef.current:intended==='notes'?notesHeadingRef.current:notesTriggerRef.current)?.focus();
    },[exportFeedback,notesReview,exportBlocked]);

    function update(transform: (current: DecisionWorksheet) => DecisionWorksheet | string, candidateId?:string) {
        const result = store.mutate(current => {
            const next = transform(current);
            return typeof next === 'string' ? { ok: false, error: next } : { ok: true, state: next };
        });
        if(candidateId){
            if(!result.ok&&!store.getSnapshot().state?.candidates.some(row=>row.id===candidateId))focusAfterCandidate.current={action:'review'};
            setCandidateError(result.ok?null:{id:candidateId,text:result.error});
        }
        else setError(result.ok?'':result.error);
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
    function requestRemoval(candidate:DecisionCandidate){
        focusAfterCandidate.current={id:candidate.id,action:'cancel'};
        setCandidateError(null);
        setRemoving(candidate);
    }
    function cancelRemoval(candidate:DecisionCandidate){
        focusAfterCandidate.current={id:candidate.id,action:'remove'};
        setRemoving(null);
    }
    function remove(candidate: DecisionCandidate) {
        if (!removing) return;
        let neighbor:string|undefined;
        const removed = update(current => {
            const index=current.candidates.findIndex(row=>row.id===candidate.id);
            const latest=current.candidates[index];
            if (!latest) return 'This college was already removed.';
            if (JSON.stringify(latest) !== JSON.stringify(removing)) return 'This college changed in another tab. Review it before confirming removal again.';
            neighbor=current.candidates[index+1]?.id??current.candidates[index-1]?.id;
            return { ...current, candidates: current.candidates.filter(row => row.id !== candidate.id) };
        },candidate.id);
        focusAfterCandidate.current={id:removed?neighbor:candidate.id,action:'remove'};
        setRemoving(null);
        if (removed) {setNotice('');setCandidateNotice(candidate.name + ' removed.');}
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
        },id);
    }
    const notes=state.candidates.flatMap(candidate=>DECISION_CRITERIA.flatMap(criterion=>{
        const text=candidate.notes[criterion.id];
        return text.length>0?[{key:candidate.id+':'+criterion.id,candidate:candidate.name,criterion:criterion.label,text}]:[];
    }));
    function feedback(key:string,kind:'prepared'|'review'|'error',text:string){
        if(kind!=='prepared')exportFocus.current='feedback';
        setExportFeedback({key,kind,text});
    }
    function verifyLatest(){
        const latest=store.refresh();
        const key=encodeDecisionWorksheet(latest);
        if(key!==worksheetKey){
            setExportBlocked(true);setNotesReview(null);
            feedback(key,'review',latest.candidates.length?'The worksheet changed since this view. Review the updated alternatives and notes before choosing an export again.':'The worksheet changed and no alternatives remain. Add an alternative before downloading.');
            return null;
        }
        if(!latest.candidates.length){
            feedback(key,'error','No alternatives are available to export. Add a college first.');
            return null;
        }
        return {latest,key};
    }
    function acknowledgeUpdated(){
        const verified=verifyLatest();
        if(!verified)return;
        setExportBlocked(false);setNotesReview(null);
        feedback(verified.key,'review','Updated worksheet reviewed. Choose an export when ready.');
    }
    function reviewNotes(){
        if(exportBlocked)return;
        const verified=verifyLatest();
        if(!verified)return;
        exportFocus.current='notes';
        setNotesReview({key:verified.key});setExportFeedback(null);
    }
    function closeNotesReview(){
        exportFocus.current='trigger';setNotesReview(null);
    }
    function exportFile(includeNotes:boolean){
        if(exportBlocked||(includeNotes&&!notesReady))return;
        const verified=verifyLatest();
        if(!verified)return;
        setExportFeedback(null);
        try{
            downloadDecisionCsv(verified.latest,{includeNotes});
            if(includeNotes){exportFocus.current='trigger';setNotesReview(null);}
            feedback(verified.key,'prepared',`Prepared a private CSV for ${verified.latest.candidates.length} alternative${verified.latest.candidates.length===1?'':'s'} ${includeNotes?'with the reviewed evidence notes':'without evidence notes'}. Your browser controls the download. No data was sent to a server.`);
        }catch{
            feedback(verified.key,'error','Could not prepare the CSV. Your worksheet is unchanged. Review the selection and retry.');
        }
    }
    return <div ref={worksheetRef} className="space-y-5">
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
                <h2 ref={reviewHeadingRef} tabIndex={-1} className="scroll-mt-10 text-lg font-extrabold text-navy-800 focus-visible:outline">3. Review evidence, then compare your fit</h2>
                <p className="mt-1 text-sm text-ink-soft">Ratings are your personal judgement. Unknown is never counted as zero or ignored to inflate a score. A weighted fit score appears only when all your active criteria have ratings.</p>
                {candidateNotice&&<p role="status" className="mt-2 text-sm text-navy-700">{candidateNotice}</p>}
                {candidateError&&!state.candidates.some(row=>row.id===candidateError.id)&&<p role="alert" className="mt-2 text-sm font-semibold text-red-700">{candidateError.text}</p>}
                {active.length === 0 && <p className="mt-3 rounded-lg bg-navy-50 p-3 text-sm text-navy-800">Choose at least one priority to calculate personal fit. You can still record research notes.</p>}
            </div>
            {state.candidates.length === 0 && <p className="rounded-panel border border-dashed border-line bg-white p-5 text-center text-sm text-ink-soft">Your alternatives will appear here. Add a college to start reviewing your priorities.</p>}
            <div className="grid min-w-0 gap-4 lg:grid-cols-2">
                {state.candidates.map(candidate => {
                    const assessment = assessDecisionCandidate(candidate, state.weights);
                    return <article key={candidate.id} data-decision-card={candidate.id} className="min-w-0 rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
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
                            {removing?.id === candidate.id ? <><p id={`confirm-removal-${candidate.id}`} className="text-sm text-red-700">Remove this college and its notes?</p><button type="button" data-decision-candidate={candidate.id} data-decision-action="cancel" aria-describedby={`confirm-removal-${candidate.id}`} className={secondary} onClick={()=>cancelRemoval(candidate)}>Cancel</button><button type="button" aria-describedby={`confirm-removal-${candidate.id}`} className={secondary} onClick={() => remove(candidate)}>Confirm removal</button></> : <button type="button" data-decision-candidate={candidate.id} data-decision-action="remove" className={secondary} onClick={()=>requestRemoval(candidate)}>Remove {candidate.name}</button>}
                        </div>
                        {candidateError?.id===candidate.id&&<p role="alert" className="mt-2 text-sm font-semibold text-red-700">{candidateError.text}</p>}
                    </article>;
                })}
            </div>
        </section>
        <section data-decision-export className="rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
            <h2 className="text-lg font-extrabold text-navy-800">4. Keep your private decision notes</h2>
            {!persist && <p role="alert" className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">Local storage is unavailable or existing data could not be read. Changes in this session will not be saved. Export before leaving; reload explicitly to retry local storage.</p>}
            <p className="mt-2 text-sm text-ink-soft">Normally saved only in this browser, not your account. Edits read the latest saved worksheet first; simultaneous tab edits may still conflict. Anyone using this browser profile may see your notes. Avoid passwords, ID numbers or sensitive financial details.</p>
            <div className="mt-4 space-y-3 rounded-xl border border-line bg-navy-50/40 p-3 sm:p-4">
                <h3 className="text-base font-bold text-navy-900">Choose what to include in your local CSV</h3>
                <p id="decision-export-scope" className="text-sm leading-relaxed text-ink-soft">Both files include your chosen college names, public slugs when selected, priorities and subjective ratings. Neither is a public-share-safe comparison. The default export omits all evidence notes, including notes on inactive criteria.</p>
                <p className="text-xs font-semibold text-navy-800">{state.candidates.length} alternatives · {notes.length} nonempty evidence {notes.length===1?'note':'notes'}</p>
                {exportBlocked&&<div className="rounded-xl border border-orange-200 bg-orange-50 p-3">
                    <p className="text-sm font-semibold text-navy-900">Review the updated worksheet above before downloading.</p>
                    <button type="button" disabled={!state.candidates.length} className={secondary+' mt-2'} onClick={acknowledgeUpdated}>Review updated worksheet</button>
                </div>}
                <div className="flex flex-wrap gap-2">
                    <button type="button" className={primary} aria-describedby="decision-export-scope" disabled={!state.candidates.length||exportBlocked} onClick={()=>exportFile(false)}>Download private worksheet without notes (.csv)</button>
                    <button ref={notesTriggerRef} type="button" className={secondary} aria-describedby="decision-export-scope" aria-expanded={Boolean(notesReview)} aria-controls={notesReview?'decision-notes-review':undefined} disabled={!state.candidates.length||exportBlocked} onClick={notesReview?closeNotesReview:reviewNotes}>{notesReview?'Close evidence note review':'Review export with evidence notes'}</button>
                </div>
                {notesReview&&<section id="decision-notes-review" aria-labelledby="decision-notes-heading" className="rounded-xl border border-line bg-white p-3">
                    <h4 ref={notesHeadingRef} tabIndex={-1} id="decision-notes-heading" className="font-bold text-navy-900 focus-visible:outline">Private evidence notes review</h4>
                    <p className="mt-1 text-xs leading-relaxed text-ink-soft">The selected full CSV would include all of these notes, even on zero-weight criteria. Review before including them. They remain local to this browser and the downloaded file.</p>
                    {notes.length?<ul aria-label="Notes included only in the full private export" tabIndex={0} className="mt-3 max-h-72 space-y-2 overflow-y-auto rounded-lg border border-line p-2 focus-visible:outline focus-visible:outline-2">
                        {notes.map(note=><li key={note.key} className="rounded-lg bg-muted/40 p-2"><p className="break-words text-xs font-bold text-navy-800">{note.candidate} · {note.criterion}</p><p className="mt-1 whitespace-pre-wrap break-words text-sm text-ink-soft">{note.text.trim()?note.text:'(Whitespace-only note)'}</p></li>)}
                    </ul>:<p className="mt-2 text-sm text-ink-soft">No evidence notes are recorded.</p>}
                    {!notesReady&&<p role="status" className="mt-3 text-sm text-orange-700">The worksheet changed after this review. Check the current notes and explicitly review the updated snapshot.</p>}
                    <div className="mt-3 flex flex-wrap gap-2">
                        {!notesReady&&<button type="button" className={secondary} disabled={exportBlocked||!state.candidates.length} onClick={reviewNotes}>Review updated evidence notes</button>}
                        <button type="button" className={primary} disabled={!notesReady||!state.candidates.length} onClick={()=>exportFile(true)}>Download private worksheet with notes (.csv)</button>
                        <button type="button" className={secondary} onClick={closeNotesReview}>Cancel note export</button>
                    </div>
                </section>}
                {visibleExportFeedback&&<p ref={exportFeedbackRef} tabIndex={-1} role={visibleExportFeedback.kind==='error'?'alert':'status'} className={visibleExportFeedback.kind==='error'?'text-sm font-semibold text-red-700':'text-sm font-semibold text-navy-800'}>{visibleExportFeedback.text}</p>}
            </div>
        </section>
    </div>;
}
