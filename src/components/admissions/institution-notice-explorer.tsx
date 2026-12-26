'use client';

import { useState } from 'react';
import { InstitutionAdmissionNoticeDirectory } from './institution-admission-notice-directory';
import { RankNeutralAdmissionNoticeDirectory } from './rank-neutral-admission-notice-directory';
import { filterInstitutionAdmissionNotices } from '@/lib/institution-admission-notice-filter';
import { filterRankNeutralAdmissionNotices, type RankNeutralAdmissionNotice } from '@/lib/rank-neutral-admission-notices';
import type { InstitutionAdmissionNotice } from '@/lib/institution-admission-notices';

type PrivateNotice = RankNeutralAdmissionNotice & {ownership:'Private'|'Deemed'};
type TimingRow = {milestones: readonly {timing:{precision:string}}[]};
const options = (values:readonly string[]) => [...new Set(values)].sort((a,b)=>a.localeCompare(b,'en-IN'));
const precisionOptions = [
    ['day','Exact day'],['day-time','Day and stated time'],['day-range','Date range'],
    ['month','Month only'],['approximate','Approximate timing'],['none','No schedule date'],
] as const;
const fieldClass='mt-1 block min-h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700';
function matchesPrecision(row:TimingRow,precision:string){
    return !precision || (precision==='none' ? !row.milestones.length : row.milestones.some(m=>m.timing.precision===precision));
}
export function InstitutionNoticeExplorer({programme,regional,nongovernment,programmeReviewedOn,regionalReviewedOn,nongovernmentReviewedOn}:{
    programme:readonly InstitutionAdmissionNotice[];
    regional:readonly RankNeutralAdmissionNotice[];
    nongovernment:readonly PrivateNotice[];
    programmeReviewedOn?:string;
    regionalReviewedOn?:string;
    nongovernmentReviewedOn?:string;
}){
    const [query,setQuery]=useState('');
    const [region,setRegion]=useState('');
    const [cycle,setCycle]=useState('');
    const [precision,setPrecision]=useState('');
    const [cohort,setCohort]=useState('');
    const [field,setField]=useState('');
    const [kind,setKind]=useState('');
    const all=[...programme,...regional,...nongovernment];
    const compatible=(row:TimingRow&{state:string;cycle:string})=>(!region||row.state===region)&&(!cycle||row.cycle===cycle)&&matchesPrecision(row,precision);
    const programmeMatches=(!cohort||cohort==='programme')?filterInstitutionAdmissionNotices(programme,{query,field,kind}).filter(compatible):[];
    const regionalMatches=(!cohort||cohort==='regional')?filterRankNeutralAdmissionNotices(regional,query,region).filter(compatible):[];
    const privateMatches=(!cohort||cohort==='nongovernment'||cohort==='Private'||cohort==='Deemed')
        ?filterRankNeutralAdmissionNotices(nongovernment.filter(row=>!['Private','Deemed'].includes(cohort)||row.ownership===cohort),query,region).filter(compatible):[];
    const total=programmeMatches.length+regionalMatches.length+privateMatches.length;
    const filtered=Boolean(query||region||cycle||precision||cohort||field||kind);
    const reset=()=>{setQuery('');setRegion('');setCycle('');setPrecision('');setCohort('');setField('');setKind('');};
    const groups=[
        {id:'institution-notices-list',label:'Programme notices',count:programmeMatches.length},
        {id:'regional-admission-notices',label:'Regional government institutions',count:regionalMatches.length},
        {id:'nongovernment-admission-notices',label:'Private & deemed institutions',count:privateMatches.length},
    ];
    return <>
        <section aria-labelledby="notice-explorer-heading" className="rounded-2xl border border-line bg-white p-5 shadow-card">
            <h2 id="notice-explorer-heading" className="text-xl font-extrabold text-ink">Search all reviewed notices</h2>
            <p className="mt-2 text-sm text-ink-soft">Filter the reviewed references across institution groups. Cycle labels and date precision are retained as recorded; matching a notice does not mean applications are open.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <label className="min-w-0 text-xs font-bold text-ink sm:col-span-2 lg:col-span-2">Search all institutions, programmes or dates
                    <input type="search" maxLength={160} value={query} onChange={e=>setQuery(e.target.value)} className={fieldClass} placeholder="Institution, course or date"/>
                </label>
                <label className="min-w-0 text-xs font-bold text-ink">Institution group
                    <select aria-describedby="notice-group-scope" value={cohort} onChange={e=>{setCohort(e.target.value);setField('');setKind('');}} className={fieldClass}>
                        <option value="">All groups</option>
                        <option value="programme">Programme notices</option>
                        <option value="regional">Regional government institutions</option>
                        <option value="nongovernment">Private and deemed institutions</option>
                        {nongovernment.some(row=>row.ownership==='Private')&&<option value="Private">Recorded private university group</option>}
                        {nongovernment.some(row=>row.ownership==='Deemed')&&<option value="Deemed">Recorded deemed university group</option>}
                    </select>
                </label>
                <p id="notice-group-scope" className="-mt-2 text-xs text-ink-soft sm:col-span-2 lg:col-span-3">Ownership choices cover the separate private/deemed reference group only.</p>
                <label className="min-w-0 text-xs font-bold text-ink">State or union territory
                    <select value={region} onChange={e=>setRegion(e.target.value)} className={fieldClass}><option value="">All regions</option>{options(all.map(row=>row.state)).map(value=><option key={value}>{value}</option>)}</select>
                </label>
                <label className="min-w-0 text-xs font-bold text-ink">Recorded admission cycle
                    <select value={cycle} onChange={e=>setCycle(e.target.value)} className={fieldClass}><option value="">All recorded cycles</option>{options(all.map(row=>row.cycle)).map(value=><option key={value}>{value}</option>)}</select>
                </label>
                <label className="min-w-0 text-xs font-bold text-ink">Schedule precision
                    <select value={precision} onChange={e=>setPrecision(e.target.value)} className={fieldClass}><option value="">All timing references</option>{precisionOptions.filter(([value])=>all.some(row=>matchesPrecision(row,value))).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select>
                </label>
                {cohort==='programme'&&<>
                    <label className="text-xs font-bold text-ink">Field<select value={field} onChange={e=>setField(e.target.value)} className={fieldClass}><option value="">All fields</option>{options(programme.map(row=>row.field)).map(value=><option key={value}>{value}</option>)}</select></label>
                    <label className="text-xs font-bold text-ink">Notice type<select value={kind} onChange={e=>setKind(e.target.value)} className={fieldClass}><option value="">All types</option>{options(programme.map(row=>row.kind)).map(value=><option key={value}>{value}</option>)}</select></label>
                </>}
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p role="status" className="text-sm font-semibold text-ink">Matching {total} of {all.length} reviewed references</p>
                {filtered&&<button type="button" onClick={reset} className="min-h-11 rounded-xl border border-line px-4 text-sm font-bold text-navy-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">Clear all filters</button>}
            </div>
            {total>0?<nav aria-label="Jump to matching notice groups" className="mt-3 flex flex-wrap gap-2">{groups.filter(group=>group.count>0).map(group=><a key={group.id} href={'#'+group.id} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-semibold text-navy-700 hover:bg-navy-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">{group.label} ({group.count})</a>)}</nav>:
                <p className="mt-3 rounded-xl bg-muted/30 p-3 text-sm text-ink-soft">{all.length?'No matching reviewed references. Try a different region, cycle or search term. This does not establish that there are no admissions notices.':'No reviewed references are available in this directory. Check the institution’s official admissions site.'}</p>}
        </section>
        {programme.length>0&&(!filtered||programmeMatches.length>0)&&<InstitutionAdmissionNoticeDirectory rows={programmeMatches} reviewedOn={programmeReviewedOn} scopeTotal={programme.length}/>}
        {regional.length>0&&(!filtered||regionalMatches.length>0)&&<RankNeutralAdmissionNoticeDirectory rows={regionalMatches} reviewedOn={regionalReviewedOn} scopeTotal={regional.length}/>}
        {nongovernment.length>0&&(!filtered||privateMatches.length>0)&&<RankNeutralAdmissionNoticeDirectory rows={privateMatches} reviewedOn={nongovernmentReviewedOn} variant="nongovernment" scopeTotal={nongovernment.length}/>}
    </>;
}
