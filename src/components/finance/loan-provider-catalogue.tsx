'use client';

import { useState } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { Badge, EmptyState } from '@/components/ui/primitives';
import { Field, Input, Select } from '@/components/ui/field';
import { LoanProviderIdentitySource } from './loan-provider-identity-source';
import type { LoanPublicProfile } from '@/lib/finance/loan-public-profile';

export function LoanProviderCatalogue({profiles,available}:{profiles:LoanPublicProfile[];available:boolean}) {
    const [q,setQ]=useState('');
    const [type,setType]=useState('');
    const [scope,setScope]=useState('');
    const types=[...new Set(profiles.map(p=>p.providerType))].sort();
    const query=q.trim().toLocaleLowerCase('en-IN');
    const visible=profiles.filter(p=>(!query||p.name.toLocaleLowerCase('en-IN').includes(query))&&(!type||type===p.providerType)&&
        (!scope||scope==='terms'&&p.hasTerms||scope==='identity'&&!p.hasTerms&&p.evidence||scope==='unrecorded'&&!p.hasTerms&&!p.evidence));
    const reset=()=>{setQ('');setType('');setScope('');};
    return <div className="min-w-0 space-y-4">
        <div className="rounded-xl border border-line bg-muted/30 p-3">
            <div className="grid min-w-0 gap-3 sm:grid-cols-3">
                <Field label="Find a lender by name" htmlFor="loan-provider-search"><Input id="loan-provider-search" type="search" maxLength={80} value={q} onChange={e=>setQ(e.target.value)} placeholder="Lender name" /></Field>
                <Field label="Recorded provider type" htmlFor="loan-provider-type"><Select id="loan-provider-type" value={type} onChange={e=>setType(e.target.value)} options={[{value:'',label:'All types'},...types.map(v=>({value:v,label:v}))]} /></Field>
                <Field label="Recorded information" htmlFor="loan-provider-scope"><Select id="loan-provider-scope" value={scope} onChange={e=>setScope(e.target.value)} options={[
                    {value:'',label:'All profiles'},{value:'terms',label:'Some recorded terms'},{value:'identity',label:'Identity evidence only'},{value:'unrecorded',label:'No terms or identity evidence'},
                ]} /></Field>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <p role="status" className="text-sm text-ink-soft">{visible.length} of {profiles.length} {available?'loaded catalogue profiles':'available partial profiles'} shown. Filters match editorial fields, not eligibility.</p>
                {q||type||scope ? <button type="button" onClick={reset} className="min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-bold text-navy-800">Clear filters</button> : null}
            </div>
        </div>
        {visible.length===0 ? <EmptyState icon="Landmark" title="No loaded profiles match these filters" description="Choose different recorded fields. This does not indicate lender availability or personal eligibility." action={<button type="button" onClick={reset} className="min-h-11 rounded-xl border border-line px-4 text-sm font-bold">Clear filters</button>}/> :
        <ul className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-3">{visible.map(p=><li key={p.slug}>
            <article className="flex h-full min-w-0 flex-col break-words rounded-panel border border-line bg-white p-4 shadow-card">
                <div className="flex flex-wrap gap-2"><Badge tone="navy">{p.providerType}</Badge>{p.featured?<Badge tone="neutral">Featured listing</Badge>:null}</div>
                <h3 className="mt-2 text-base font-extrabold text-ink"><Link href={`/education-loans/${p.slug}`} className="inline-flex min-h-11 items-center hover:underline">{p.name}</Link></h3>
                {p.summary?<p className="line-clamp-3 text-sm text-ink-soft">{p.summary}</p>:null}
                {p.evidence?<LoanProviderIdentitySource evidence={p.evidence} compact/>:null}
                {p.hasTerms?<dl className="my-3 grid gap-3 rounded-xl bg-muted/40 p-3 text-sm sm:grid-cols-2">
                    <div><dt className="text-xs text-ink-soft">Recorded interest (%) · period not recorded</dt><dd className="font-bold text-ink">{p.metrics.rate}</dd></div>
                    <div><dt className="text-xs text-ink-soft">Recorded maximum amount (INR)</dt><dd className="font-bold text-ink">{p.metrics.amount}</dd></div>
                    <div><dt className="text-xs text-ink-soft">Recorded collateral-free limit (INR)</dt><dd className="font-bold text-ink">{p.metrics.collateralFree}</dd></div>
                    <div><dt className="text-xs text-ink-soft">Recorded moratorium</dt><dd className="font-bold text-ink">{p.metrics.moratorium}</dd></div>
                </dl>:<p className="my-3 rounded-xl bg-muted/40 p-3 text-sm text-ink-soft">Financial terms are not recorded. Check the lender’s current written information.</p>}
                <div className="mt-auto"><Link href="/education-loans/calculator" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">Model your own assumptions</Link></div>
            </article>
        </li>)}</ul>}
    </div>;
}
