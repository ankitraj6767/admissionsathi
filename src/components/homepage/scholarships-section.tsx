import { AICTE_2026_NSP, verifiedAicteDemoScholarship } from '@/config/aicte-scholarships-2026';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { Award, CalendarClock } from 'lucide-react';
import { Badge, Card, SectionHeader } from '@/components/ui/primitives';
import { SafeLink } from '@/components/shared/safe-link';
import { listedScholarshipAmount, recordedScholarshipDate, scholarshipSource } from '@/lib/scholarship-presentation';
import type { ScholarshipDoc } from '@/db/models/finance.model';

/** Cached scholarship cards distinguish recorded benefits and source dates
 * from live applications, personal eligibility or actual awards. */
export function ScholarshipsSection({heading,description,ctaLabel,ctaUrl,scholarships}:{
    heading:string;description?:string;ctaLabel?:string;ctaUrl?:string;scholarships:ScholarshipDoc[];
}){
    return <Card as="section" aria-labelledby="scholarships-heading">
        <SectionHeader headingId="scholarships-heading" title={heading} description={description} ctaLabel={ctaLabel} ctaUrl={ctaUrl} compact/>
        {scholarships.length?<ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {scholarships.map(scholarship=>{
                const verified=verifiedAicteDemoScholarship(scholarship);
                const source=scholarshipSource(scholarship);
                const href='/scholarships/'+scholarship.slug;
                return <li key={String(scholarship._id)} className="min-w-0">
                    <article className="flex h-full min-w-0 flex-col rounded-2xl border border-line bg-white p-3.5 transition-colors hover:border-navy-200">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span aria-hidden className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-green-50 text-green"><Award className="h-4 w-4"/></span>
                            <span className="flex flex-wrap gap-1.5">{verified?<><Badge tone="navy">Official reference</Badge><Badge tone="neutral">AY {AICTE_2026_NSP.year}</Badge></>:<Badge tone={scholarship.providerType==='Government'?'navy':'purple'}>{scholarship.providerType||'Provider type not recorded'}</Badge>}</span>
                        </div>
                        <h3 className="mt-2 break-words text-sm font-extrabold text-ink"><Link href={href} className="inline-flex min-h-11 items-center hover:underline focus-visible:outline focus-visible:outline-2">{verified?.title??scholarship.name}</Link></h3>
                        <p className="break-words text-xs text-ink-soft">{verified?'AICTE':scholarship.provider||'Provider not recorded'}</p>
                        <dl className="my-3 grid gap-2 rounded-xl bg-muted/40 p-3 text-xs">
                            <div><dt className="text-ink-soft">Listed benefit (not awarded)</dt><dd className="mt-1 break-words font-bold text-ink">{verified?.benefit??listedScholarshipAmount(scholarship)}</dd></div>
                            <div><dt className="flex items-center gap-1 text-ink-soft"><CalendarClock className="h-3 w-3" aria-hidden/>Listed student deadline</dt><dd className="mt-1 break-words font-bold text-ink">{verified?AICTE_2026_NSP.studentDeadline:recordedScholarshipDate(scholarship.applicationDeadline)}</dd></div>
                        </dl>
                        <div className="mt-auto space-y-1">
                            {verified?<SafeLink href={AICTE_2026_NSP.calendarUrl} className="min-h-11 text-xs font-bold text-navy-700 underline">Official NSP calendar</SafeLink>:
                                source.evidenceUrl?<><SafeLink href={source.evidenceUrl} className="min-h-11 text-xs font-bold text-navy-700 underline">Recorded source</SafeLink>{source.checkedOn&&<p className="text-xs text-ink-soft">Source checked {source.checkedOn}</p>}</>:<p className="text-xs text-ink-soft">Source link not recorded.</p>}
                            <Link href={href} className="flex min-h-11 items-center justify-center rounded-xl border border-line px-3 text-xs font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline focus-visible:outline-2" aria-label={`Review listed terms: ${verified?.title??scholarship.name}`}>Review listed terms</Link>
                        </div>
                    </article>
                </li>;
            })}
        </ul>:<p className="rounded-xl border border-dashed border-line bg-muted/30 p-3 text-sm text-ink-soft">No scholarship cards are available here. Reviewed provider and programme references remain available in the scholarship finder.</p>}
        <p className="mt-3 text-xs leading-relaxed text-ink-soft">Confirm the provider’s current cycle, benefit, eligibility and application availability. A listed date or benefit is not an award or an open application.</p>
        <Link href="/scholarship-finder" className="mt-2 inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-xs font-bold text-navy-700 focus-visible:outline focus-visible:outline-2">Explore scholarship finder</Link>
    </Card>;
}
