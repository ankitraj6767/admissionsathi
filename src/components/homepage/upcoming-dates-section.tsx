import { IntentLink as Link } from '@/components/ui/intent-link';
import { CalendarDays } from 'lucide-react';
import { Badge, Card, SectionHeader } from '@/components/ui/primitives';
import { examDateRange, examDateSource } from '@/lib/exam-calendar-display';
import { SafeLink } from '@/components/shared/safe-link';
import type { ExamDateDoc } from '@/db/models/exam.model';
import type { UpcomingDatesConfig } from '@/schemas/homepage.schema';

function recordedRange(row:ExamDateDoc):string {
    const start=row.startDate&&new Date(row.startDate).getTime();
    const end=row.endDate&&new Date(row.endDate).getTime();
    if(typeof start!=='number'||!Number.isFinite(start))return 'Schedule date not recorded';
    if(row.endDate&&(typeof end!=='number'||!Number.isFinite(end)||end<start))return 'Recorded date range is inconsistent; check the issuer';
    return examDateRange(row);
}

/** Cached home cards show recorded schedules, never a relative countdown or a
 * promise of live opening. Tentative status stays visible even when the editor
 * chooses not to show a prominent badge. */
export function UpcomingDatesSection({heading,description,ctaLabel,ctaUrl,dates,config}:{
    heading:string;description?:string;ctaLabel?:string;ctaUrl?:string;dates:ExamDateDoc[];config:UpcomingDatesConfig;
}){
    return <Card as="section" aria-labelledby="upcoming-dates-heading">
        <SectionHeader headingId="upcoming-dates-heading" title={heading} description={description} ctaLabel={ctaLabel} ctaUrl={ctaUrl} compact/>
        {dates.length?<ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {dates.map(row=>{
                const source=examDateSource(row);
                return <li key={String(row._id)} className="min-w-0">
                    <article className="flex h-full min-w-0 gap-3 rounded-xl border border-line bg-muted/40 p-3">
                        <span aria-hidden className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-navy-700"><CalendarDays className="h-4 w-4"/></span>
                        <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-navy-700">
                                <span className="break-words">{row.examShortName}{Number.isInteger(row.examYear)?' · '+row.examYear:''}</span>
                                {row.isTentative===true&&(config.showTentativeBadge?<Badge tone="amber">Tentative</Badge>:<span className="text-orange-700">Tentative</span>)}
                            </div>
                            <h3 className="mt-1 break-words text-sm font-bold leading-snug text-ink">{row.event}</h3>
                            {row.sessionLabel&&<p className="mt-1 break-words text-xs text-ink-soft">{row.sessionLabel}</p>}
                            <p className="mt-2 break-words text-xs font-semibold text-ink">Recorded schedule: {recordedRange(row)}</p>
                            {source?<div className="mt-1 text-xs text-ink-soft"><SafeLink href={source.url} className="min-h-11 font-semibold text-navy-700 underline">Recorded issuer notice</SafeLink><p>Checked {source.reviewed}</p></div>:
                                <p className="mt-2 text-xs text-ink-soft">Issuer source not recorded.</p>}
                        </div>
                    </article>
                </li>;
            })}
        </ul>:<p className="rounded-xl border border-dashed border-line bg-muted/30 p-3 text-sm text-ink-soft">No schedule cards are available here. Explore the reviewed source calendar and institution notices for further information.</p>}
        <p className="mt-3 text-xs leading-relaxed text-ink-soft">Schedules may change. Confirm dates, cutoff times and application availability with the issuing body; these cards are not a live status feed.</p>
        <div className="mt-2 flex flex-wrap gap-2">
            {(!ctaLabel||ctaUrl?.replace(/\/$/,'')!=='/admission-calendar')&&<Link href="/admission-calendar" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-xs font-bold text-navy-700 focus-visible:outline focus-visible:outline-2">Official-source admission calendar</Link>}
            <Link href="/institution-admission-notices" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-xs font-bold text-navy-700 focus-visible:outline focus-visible:outline-2">Institution notices</Link>
        </div>
    </Card>;
}
