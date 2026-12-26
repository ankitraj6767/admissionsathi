'use client';
import { useState } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { CounsellorSummaryCard } from '@/components/counselling/counsellor-summary-card';
import type { CounsellorSummary } from '@/lib/counselling/public-profile';

export function CounsellorDirectory({profiles,unavailable}:{profiles:readonly CounsellorSummary[];unavailable:boolean}) {
    const [query,setQuery]=useState('');
    const [language,setLanguage]=useState('');
    const [specialisation,setSpecialisation]=useState('');
    const [accepting,setAccepting]=useState(false);
    const languages=[...new Set(profiles.flatMap(profile=>profile.languages))].sort((a,b)=>a.localeCompare(b));
    const specialisations=[...new Set(profiles.flatMap(profile=>profile.specializations))].sort((a,b)=>a.localeCompare(b));
    const tokens=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const visible=profiles.filter(profile=>(!language||profile.languages.includes(language))&&(!specialisation||profile.specializations.includes(specialisation))
        &&(!accepting||profile.requestState==='request-preferences')&&tokens.every(token=>[profile.name,profile.designation,...profile.languages,...profile.specializations].join(' ').toLowerCase().includes(token)));
    const reset=()=>{setQuery('');setLanguage('');setSpecialisation('');setAccepting(false);};
    const field='mt-1 block min-h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-navy-500';
    return <section aria-labelledby="counsellor-directory-heading" className="min-w-0 space-y-4">
        <div className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
            <h2 id="counsellor-directory-heading" className="text-lg font-extrabold text-navy-900">Find a listed counsellor</h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">Filter up to 24 published profiles using recorded specialisations and languages. A published or featured profile is not a confirmed appointment.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <label className="min-w-0 text-sm font-bold text-ink">Search profiles<input type="search" maxLength={80} value={query} onChange={event=>setQuery(event.target.value)} className={field} placeholder="Name, topic or language" /></label>
                <label className="min-w-0 text-sm font-bold text-ink">Listed language<select value={language} onChange={event=>setLanguage(event.target.value)} className={field}><option value="">All languages</option>{languages.map(item=><option key={item}>{item}</option>)}</select></label>
                <label className="min-w-0 text-sm font-bold text-ink">Listed specialisation<select value={specialisation} onChange={event=>setSpecialisation(event.target.value)} className={field}><option value="">All specialisations</option>{specialisations.map(item=><option key={item}>{item}</option>)}</select></label>
            </div>
            <label className="mt-3 flex min-h-11 items-center gap-2 text-sm font-semibold text-ink"><input type="checkbox" className="h-5 w-5 shrink-0 accent-navy-700" checked={accepting} onChange={event=>setAccepting(event.target.checked)}/> Show profiles supporting named requests</label>
            <div className="mt-3 flex flex-wrap items-center gap-3">
                <p role="status" className="text-sm text-ink-soft">{unavailable?'Counsellor profiles could not be fully loaded. ':''}Showing {visible.length} of {profiles.length} listed profiles.</p>
                <button type="button" onClick={reset} className="min-h-11 rounded-xl border border-line px-3 text-sm font-bold text-navy-700 focus-visible:outline-2 focus-visible:outline-navy-500">Reset filters</button>
            </div>
        </div>
        {unavailable&&<p role="alert" className="rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm text-ink">The profile directory is incomplete or temporarily unavailable. This does not mean no counsellors are available to request.</p>}
        {visible.length>0?<ul className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-3">{visible.map(profile=><li key={profile.slug} className="min-w-0"><CounsellorSummaryCard profile={profile}/></li>)}</ul>:!unavailable?<div className="rounded-xl border border-dashed border-line bg-white p-5 text-sm text-ink-soft">
            <p className="font-bold text-ink">{profiles.length?'No listed profiles match these filters':'No counsellor profiles are listed right now'}</p>
            <p className="mt-2">Try other profile criteria or request general guidance. The team confirms appointment availability separately.</p>
        </div>:null}
        <Link href="/book-counselling" className="inline-flex min-h-11 items-center rounded-xl bg-navy px-4 py-2 text-sm font-bold text-white">Start a general counselling request →</Link>
    </section>;
}
