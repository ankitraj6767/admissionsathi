import {ArrowUpRight,ShieldCheck} from 'lucide-react';
import {getUgcRegistryIdentityEvidence} from '@/lib/ugc-registry-identity-evidence';
import type {UgcRegistryRecord} from '@/lib/ugc-registry-data';

export function UgcRegistryIdentityEvidence({row,retrievedOn}:{row:Readonly<UgcRegistryRecord>;retrievedOn:unknown}){
    const review=getUgcRegistryIdentityEvidence(row,retrievedOn);
    if(!review)return null;
    return <section className="min-w-0 rounded-panel border border-line bg-white p-4 shadow-card sm:p-6" aria-labelledby="reviewed-university-identity">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-navy-700"><ShieldCheck className="h-4 w-4 shrink-0" aria-hidden/>Issuer identity evidence · reviewed {review.reviewedOn}</p>
        <h2 id="reviewed-university-identity" className="mt-2 text-xl font-extrabold text-navy-900">Reviewed university identity references</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">Independent review of university-issued legal and postal information, separate from the UGC listing above. Postal locality does not establish municipal boundaries. These references are not a published Admissionsathi college profile, current programme approval or open admissions.</p>
        <dl className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2">
            {[['Issuer name',review.name],['University legal type',review.legalType],['Reviewed postal locality',review.postalLocality+', '+review.state],['Reviewed postal PIN',review.pin]].map(([label,value])=><div key={label} className="min-w-0 rounded-xl border border-line p-3"><dt className="text-xs font-semibold text-ink-soft">{label}</dt><dd className="mt-1 break-words text-sm font-bold text-ink">{value}</dd></div>)}
        </dl>
        <div className="mt-3 flex flex-wrap gap-x-5">
            {[['Reviewed official university website',review.website],['Issuer location source',review.location],['Issuer legal type source',review.type]].map(([label,url])=><a key={label} href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 break-words text-sm font-semibold text-navy-700 underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-navy-500">{label}<ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden/><span className="sr-only"> (opens in a new tab)</span></a>)}
        </div>
    </section>;
}
