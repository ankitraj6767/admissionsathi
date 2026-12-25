'use client';
import { useState } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { Field, Select } from '@/components/ui/field';
import { LoanProviderIdentitySource } from './loan-provider-identity-source';
import { LOAN_PROFILE_FIELDS, type LoanPublicProfile } from '@/lib/finance/loan-public-profile';

export function LoanProfileComparison({profiles}:{profiles:LoanPublicProfile[]}) {
    const ordered=[...profiles].sort((a,b)=>a.name.localeCompare(b.name,'en-IN')||a.slug.localeCompare(b.slug));
    const comparable=ordered.filter(p=>p.hasTerms);
    const identityOnly=ordered.filter(p=>!p.hasTerms);
    const [selection,setSelection]=useState<string[]>(()=>[0,1,2].map(i=>comparable[i]?.slug??''));
    const choices=selection.map(slug=>comparable.some(p=>p.slug===slug)?slug:'');
    const selected=choices.map(slug=>comparable.find(p=>p.slug===slug)).filter((p):p is LoanPublicProfile=>Boolean(p));
    const grid=selected.length===3?'sm:grid-cols-3':selected.length===2?'sm:grid-cols-2':'';
    return <div className="min-w-0 space-y-5">
        {comparable.length>0?<section aria-labelledby="choose-lenders" className="rounded-panel border border-line bg-white p-4">
            <h3 id="choose-lenders" className="font-bold text-ink">Choose up to three recorded profiles</h3>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">Initially shows the first profiles in alphabetical order, not recommended or ranked lenders. Select others or clear any selection.</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">{choices.map((slug,i)=><Field key={i} label={`Profile ${i+1}`} htmlFor={`compare-loan-${i}`}>
                <Select id={`compare-loan-${i}`} value={slug} onChange={e=>{const next=e.target.value;setSelection(previous=>next&&(!comparable.some(p=>p.slug===next)||previous.some((v,j)=>j!==i&&v===next))?previous:previous.map((v,j)=>i===j?next:v));}} options={[
                    {value:'',label:'No profile selected'},...comparable.map(p=>({value:p.slug,label:p.name,disabled:p.slug!==slug&&choices.includes(p.slug)})),
                ]}/>
            </Field>)}</div>
            <p role="status" className="mt-3 text-sm text-ink-soft">{selected.length} selected · {comparable.length} loaded profiles with some recorded terms</p>
            {!selected.length?<p className="mt-3 rounded-xl bg-muted/50 p-3 text-sm text-ink-soft">Select a profile to see its recorded fields. No default selection is added back automatically.</p>:<>
                <div className={`mt-3 grid min-w-0 gap-2 ${grid}`}>{selected.map(p=><article key={p.slug} className="min-w-0 break-words rounded-xl border border-line p-3">
                    <Link href={`/education-loans/${p.slug}`} className="inline-flex min-h-11 items-center font-bold text-navy-800 underline">{p.name}</Link>
                    <p className="text-xs text-ink-soft">{p.providerType}</p>
                    {p.evidence?<LoanProviderIdentitySource evidence={p.evidence} compact/>:null}
                </article>)}</div>
                <div className="mt-4 divide-y divide-line rounded-xl border border-line">
                    {LOAN_PROFILE_FIELDS.map(field=><section key={field.key} aria-labelledby={`loan-field-${field.key}`} className="min-w-0 p-3">
                        <h4 id={`loan-field-${field.key}`} className="text-sm font-bold text-ink">{field.label}</h4>
                        <dl className={`mt-2 grid min-w-0 gap-2 ${grid}`}>{selected.map(p=><div key={p.slug} className="min-w-0 break-words rounded-lg bg-muted/40 px-3 py-2">
                            <dt className="text-xs font-semibold text-ink-soft">{p.name}</dt>
                            <dd className="mt-1 text-sm font-bold text-ink">{p.metrics[field.key]}</dd>
                        </div>)}</dl>
                    </section>)}
                </div>
            </>}
        </section>:<p className="rounded-xl border border-line bg-muted/40 p-4 text-sm text-ink-soft">No comparable financial terms are recorded in the loaded lender catalogue.</p>}
        {identityOnly.length>0?<section aria-labelledby="identity-profiles">
            <h3 id="identity-profiles" className="font-bold text-ink">Profiles without recorded financial terms</h3>
            <p className="mt-1 text-sm text-ink-soft">These profiles are listed separately, not counted as comparison offers.</p>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">{identityOnly.map(p=><li key={p.slug} className="min-w-0 break-words rounded-xl border border-line p-3">
                <Link href={`/education-loans/${p.slug}`} className="inline-flex min-h-11 items-center font-bold text-navy-800 underline">{p.name}</Link>
                <p className="text-xs text-ink-soft">{p.providerType} · Terms not recorded</p>
                {p.evidence?<LoanProviderIdentitySource evidence={p.evidence} compact/>:<p className="mt-2 text-xs text-ink-soft">Identity source not recorded.</p>}
            </li>)}</ul>
        </section>:null}
    </div>;
}
