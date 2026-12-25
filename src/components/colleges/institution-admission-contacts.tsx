import { SectionCard } from '@/components/shared/content-blocks';
import { SafeLink } from '@/components/shared/safe-link';
import { institutionContactReviewedOn, type InstitutionContactEvidence } from '@/lib/institution-contact-evidence';

export function InstitutionAdmissionContacts({rows}:{rows:readonly InstitutionContactEvidence[]}) {
    if(!rows.length||!institutionContactReviewedOn) return null;
    const sourceOnly=rows.every(row=>row.offices.every(office=>!office.email&&!office.phone));
    const generalOffice=rows.some(row=>row.offices.some(office=>office.label.startsWith('General university')||office.label.startsWith('University enquiry')));
    const title=sourceOnly?'Official admissions source references':generalOffice?'Official institution enquiry contacts':'Official admissions office contacts';
    return (
        <SectionCard title={title} icon="FileText">
            <div className="space-y-3">
                <p className="text-sm leading-relaxed text-ink-soft">
                    Institution-published office contacts and source references, separate from our general contact details. These are not a guarantee of admission, availability or response.
                    Recheck the official source and programme scope before sending personal documents or payments.
                    Reviewed <time dateTime={institutionContactReviewedOn}>{institutionContactReviewedOn}</time>.
                </p>
                <ul className="grid gap-3 sm:grid-cols-2">
                    {rows.flatMap(row=>row.offices.map(o=>(
                        <li key={row.sourceId+o.label} className="min-w-0 rounded-xl border border-line bg-white p-4">
                            <h3 className="text-sm font-extrabold text-ink">{o.label}</h3>
                            {o.cycleLabel?<p className="mt-1 text-xs font-semibold text-navy-700">{o.cycleLabel}</p>:null}
                            <p className="mt-2 text-sm leading-relaxed text-ink-soft">{o.sourceNote}</p>
                            {o.email||o.phone||o.address?<dl className="mt-3 space-y-2 text-sm">
                                {o.email?<div><dt className="font-semibold">Office email</dt><dd><a className="break-all font-semibold text-navy-700 underline underline-offset-2" href={'mailto:'+o.email}>{o.email}</a></dd></div>:null}
                                {o.phone?<div><dt className="font-semibold">Office telephone</dt><dd><a href={'tel:'+o.phone} className="font-semibold text-navy-700 underline underline-offset-2">{o.phone}</a></dd></div>:null}
                                {o.address?<div><dt className="font-semibold">Published office address</dt><dd className="text-ink-soft">{o.address}</dd></div>:null}
                            </dl>:<p className="mt-3 text-xs text-ink-soft">Direct office email and telephone not verified for this source.</p>}
                            <SafeLink href={o.sourceUrl} className="mt-3 inline-flex font-semibold text-navy-700 underline underline-offset-2">{o.email||o.phone?'Check official contact source':'Check official admissions source'}</SafeLink>
                        </li>
                    )))}
                </ul>
            </div>
        </SectionCard>
    );
}
