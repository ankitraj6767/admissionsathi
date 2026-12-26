'use client';

import { useRef, useState, useSyncExternalStore } from 'react';
import { EMPTY_OFFICIAL_RESOURCE_SELECTION, officialResourceSelectionHash, parseOfficialResourceSelection, type OfficialResourceSelection } from '@/lib/official-exam-resource-links';
import {
    EXAM_RESOURCE_AVAILABILITY, EXAM_RESOURCE_EXAMS, EXAM_RESOURCE_KINDS,
    OFFICIAL_EXAM_RESOURCES, examResourceYearLabel, filterOfficialExamResources,
    type ExamResourceExam, type ExamResourceKind, type ExamResourceEdition,
} from '@/config/official-exam-resources';

const subscribe=(listener:()=>void)=>{
    window.addEventListener('hashchange',listener);window.addEventListener('popstate',listener);
    return ()=>{window.removeEventListener('hashchange',listener);window.removeEventListener('popstate',listener);};
};
const readHash=()=>window.location.hash;
const serverHash=()=>'';

const inputClass = 'mt-1 block min-h-11 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700';

export function OfficialExamResourceDirectory() {
    const [query, setQuery] = useState('');
    const searchRef=useRef<HTMLInputElement>(null);
    const hash=useSyncExternalStore(subscribe,readHash,serverHash);
    const {filters,invalid}=parseOfficialResourceSelection(hash);
    const {exam,kind,edition}=filters;
    const resources=invalid?[]:filterOfficialExamResources({query,exam,kind,edition});
    const hasFilters=Boolean(query||exam||kind||edition||invalid);

    function select(next:OfficialResourceSelection){
        const target=officialResourceSelectionHash(next);
        if(target===window.location.hash)return;
        // Only reviewed enum choices enter the share URL. The typed search is
        // kept in component memory and never included in browser history.
        window.history.pushState(window.history.state,'',window.location.pathname+target);
        window.dispatchEvent(new Event('hashchange'));
    }
    function reset(){
        setQuery('');select(EMPTY_OFFICIAL_RESOURCE_SELECTION);searchRef.current?.focus();
    }

    return (
        <section aria-labelledby="exam-resources-heading" className="space-y-5">
            <div className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-6">
                <h2 id="exam-resources-heading" className="text-xl font-extrabold text-ink">Find an official resource</h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
                    <label className="min-w-0 text-xs font-bold text-ink">
                        Search title, exam or year
                        <input ref={searchRef} type="search" value={query} maxLength={160} placeholder="e.g. GATE 2027 mock" onChange={(e) => setQuery(e.target.value)} className={inputClass} />
                    </label>
                    <label className="min-w-0 text-xs font-bold text-ink">
                        Exam
                        <select value={exam} onChange={(e) => select({...filters,exam:e.target.value as ExamResourceExam|''})} className={inputClass}>
                            <option value="">All exams</option>
                            {Object.entries(EXAM_RESOURCE_EXAMS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                        </select>
                    </label>
                    <label className="min-w-0 text-xs font-bold text-ink">
                        Resource type
                        <select value={kind} onChange={(e) => select({...filters,kind:e.target.value as ExamResourceKind|''})} className={inputClass}>
                            <option value="">All types</option>
                            {Object.entries(EXAM_RESOURCE_KINDS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                        </select>
                    </label>
                    <label className="min-w-0 text-xs font-bold text-ink">
                        Cycle
                        <select value={edition} onChange={(e) => select({...filters,edition:e.target.value as ExamResourceEdition|''})} className={inputClass}>
                            <option value="">All cycles</option>
                            <option value="2027">2027 cycle</option>
                            <option value="historical">2026 and earlier</option>
                        </select>
                    </label>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <p role="status" aria-live="polite" className="text-sm text-ink-soft">
                        {invalid ? 'Some linked filters are invalid. Choose valid filters or clear them.' : `Showing ${resources.length} of ${OFFICIAL_EXAM_RESOURCES.length} reviewed sources`}
                    </p>
                    {hasFilters ? <button type="button" onClick={reset} className="min-h-11 rounded-xl border border-line px-4 text-sm font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">Clear filters</button> : null}
                </div>
                <p className="mt-3 text-xs leading-relaxed text-ink-soft">Exam, resource type and cycle can be shared in the page link. Typed search stays in this page only.</p>
            </div>

            {resources.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-line bg-white p-7 text-center">
                    <h3 className="font-bold text-ink">{invalid?'Linked source filters need checking':'No matching official resources reviewed'}</h3>
                    <p className="mt-2 text-sm text-ink-soft">{invalid?'The shared selection is not supported. No wider source search has been substituted.':'Try a different exam, year or resource type. This does not mean the issuer has no resources.'}</p>
                    <button type="button" onClick={reset} className="mt-4 min-h-11 rounded-xl border border-line px-4 py-2 text-sm font-bold text-navy-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">Show all resources</button>
                </div>
            ) : (
                <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {resources.map((resource) => (
                        <li key={resource.id} className="flex min-w-0 flex-col rounded-2xl border border-line bg-white p-5 shadow-card">
                            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                                <span className="rounded-full bg-navy-50 px-2.5 py-1 text-navy-700">{EXAM_RESOURCE_EXAMS[resource.exam]}</span>
                                <span className="rounded-full border border-line px-2.5 py-1 text-ink-soft">{EXAM_RESOURCE_KINDS[resource.kind]}</span>
                                <span className="rounded-full border border-line px-2.5 py-1 text-ink-soft">{examResourceYearLabel(resource)}</span>
                            </div>
                            <h3 className="mt-4 break-words text-base font-extrabold text-ink">{resource.title}</h3>
                            <p className="mt-1 text-xs font-semibold text-ink-soft">{resource.issuer}</p>
                            <p className="mt-3 text-sm leading-relaxed text-ink"><strong>Scope: </strong>{resource.scope}</p>
                            <p className="mt-2 text-sm leading-relaxed text-ink-soft">{resource.detail}</p>
                            <div className="mt-auto pt-4">
                                <p className={'rounded-xl border px-3 py-2 text-xs font-semibold ' + (resource.availability === 'pending' ? 'border-orange-200 bg-orange-50 text-ink' : 'border-line bg-muted/30 text-ink-soft')}>
                                    {EXAM_RESOURCE_AVAILABILITY[resource.availability]}
                                </p>
                                <a href={resource.url} referrerPolicy="no-referrer" className="mt-3 inline-block min-h-11 break-words rounded-xl bg-navy px-4 py-3 text-sm font-bold text-white hover:bg-navy-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" aria-label={`${resource.availability==='pending'?'Check issuer for publication':'Open official source'}: ${resource.title}`}>
                                    {resource.availability==='pending'?'Check issuer for publication':'Open official source'}
                                </a>
                                <p className="mt-3 text-xs text-ink-soft">Reviewed <time dateTime={resource.checkedOn}>{resource.checkedOn}</time></p>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
