import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { Badge } from '@/components/ui/primitives';
import { SafeLink } from '@/components/shared/safe-link';
import { DashboardEmpty, DashboardIntro } from '@/components/dashboard/dashboard-ui';
import { DashboardReadUnavailable } from '@/components/dashboard/dashboard-read-unavailable';
import { ReadinessNoticeCalendarExport } from '@/components/dashboard/readiness-notice-calendar-export';
import { EvidenceRequestPanel } from '@/components/dashboard/evidence-request-panel';
import { ApplicationProgressPanel } from '@/components/dashboard/application-progress-panel';
import { ReadinessNoteEditor } from '@/components/dashboard/readiness-note-editor';
import { requireAuthPage } from '@/lib/auth/session';
import { getApplicationReadiness, type ReadinessCollegeView } from '@/services/application-readiness.service';
import { MILESTONE_PERIOD_LABEL, readinessPage, READINESS_MAX_PAGE } from '@/lib/application-readiness';

export const metadata: Metadata = { title: 'Saved college application readiness', robots: { index: false, follow: false }, referrer: 'no-referrer' };

const sourceLinkClass = 'font-semibold text-navy-700 underline underline-offset-4 break-all';
const navLinkClass = 'inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-4 text-sm font-bold text-navy-800 hover:bg-navy-50';

function CollegeReadinessCard({ item, reviewedOn }: { item: ReadinessCollegeView; reviewedOn?: string }) {
    if (!item.available) return (
        <article className="min-w-0 rounded-2xl border border-line bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
                <h3 className="min-w-0 break-words text-lg font-extrabold text-navy-900">{item.label}</h3>
                <Badge tone="neutral">Public listing unavailable</Badge>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">This is the label from your saved record. No current published college or admission date can be shown. Manage the saved entry from your shortlist.</p>
            {item.note ? <p className="mt-3 whitespace-pre-wrap break-words rounded-xl bg-muted/40 p-3 text-sm"><strong>Previous private next step:</strong> {item.note}</p> : null}
            <ApplicationProgressPanel key={item.id + ":" + (item.applicationProgress?.revision ?? "unavailable")} savedId={item.id} initial={item.applicationProgress} options={[]} />
            <EvidenceRequestPanel key={item.id + ":requests:" + (item.evidenceRequests?.revision ?? "unavailable")} savedId={item.id} initial={item.evidenceRequests} responses={item.evidenceResponses} available={false} />
            <Link href="/dashboard/saved" className="mt-3 inline-flex text-sm font-semibold text-navy-700 underline">Manage saved items</Link>
        </article>
    );

    return (
        <article className="min-w-0 space-y-4 rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                    <Link href={`/colleges/${item.slug}`} className="block break-words text-lg font-extrabold text-navy-900 hover:underline">{item.label}</Link>
                    {item.location ? <p className="mt-1 text-xs text-ink-soft">{item.location}</p> : null}
                </div>
                <Badge tone="neutral">Saved college</Badge>
            </div>
            <div className="flex flex-wrap gap-2">
                <Link href={`/colleges/${item.slug}/admissions`} className={navLinkClass}>Current admissions listing</Link>
                <Link href={`/colleges/${item.slug}/courses`} className={navLinkClass}>Current programmes</Link>
                <SafeLink href={item.website} className={navLinkClass}>Recorded institution website</SafeLink>
            </div>
            <section aria-label="Current catalogue programme records" className="rounded-xl border border-line p-3.5">
                <h4 className="text-sm font-extrabold text-navy-900">Current catalogue programme records</h4>
                <p className="mt-1 text-xs leading-relaxed text-ink-soft">Use the active editor-managed listing and exact issuer notice together. This board does not turn an unsourced catalogue date or status into a verified deadline.</p>
                {item.programmes.length ? (
                    <ul className="mt-2 divide-y divide-line text-sm">
                        {item.programmes.map(programme => (
                            <li key={programme.id} className="flex min-w-0 flex-wrap items-start justify-between gap-2 py-2">
                                <div className="min-w-0 flex-1">
                                    <p className="break-words font-semibold text-ink">{programme.name || 'Programme name not recorded'}</p>
                                    {programme.level ? <p className="text-xs text-ink-soft">{programme.level}</p> : null}
                                </div>
                                <SafeLink href={programme.sourceUrl} className={sourceLinkClass}>Recorded admissions source</SafeLink>
                            </li>
                        ))}
                    </ul>
                ) : <p className="mt-2 text-sm text-ink-soft">No active programme records were found in the current catalogue. This does not establish that the institution offers no programmes.</p>}
                {item.moreProgrammes ? <p className="mt-1 text-xs text-ink-soft">First five active catalogue records shown. Open the current programme listing for more.</p> : null}
            </section>
            <section aria-label="Reviewed issuer admission notices" className="space-y-2">
                <h4 className="text-sm font-extrabold text-navy-900">Reviewed issuer notices</h4>
                <p className="text-xs leading-relaxed text-ink-soft">Independent exact-campus and programme evidence; never a live application status. Later issuer corrections take precedence over the reviewed dates.</p>
                {item.notices.length ? item.notices.map(notice => (
                    <div key={notice.id} className="space-y-2.5 rounded-xl border border-line bg-page/65 p-3.5">
                        <div className="flex flex-wrap gap-2">
                            <Badge tone="navy">{notice.cycle} cycle</Badge>
                            <Badge tone="neutral" className="max-w-full whitespace-normal break-words">{notice.kind}</Badge>
                        </div>
                        <p className="break-words text-sm font-extrabold text-navy-900">{notice.programmes.join(' · ')}</p>
                        <p className="text-sm leading-relaxed text-ink">{notice.summary}</p>
                        {notice.noticeDate ? <p className="text-xs text-ink-soft">Notice dated {notice.noticeDate}</p> : null}
                        {(notice.reviewedOn ?? reviewedOn) ? <p className="text-xs text-ink-soft">Issuer source reviewed {notice.reviewedOn ?? reviewedOn}</p> : null}
                        {notice.milestones.length ? (
                            <ul className="space-y-2">
                                {notice.milestones.map((milestone, index) => (
                                    <li key={`${notice.id}-${index}`} className="min-w-0 space-y-1 rounded-xl bg-white p-3">
                                        <div className="flex flex-wrap gap-1.5">
                                            <Badge tone={milestone.certainty === 'published' ? 'neutral' : 'amber'}>{milestone.certaintyLabel}</Badge>
                                            <Badge tone="neutral">{MILESTONE_PERIOD_LABEL[milestone.period]}</Badge>
                                        </div>
                                        <p className="break-words text-sm font-bold text-ink">{milestone.label}</p>
                                        <p className="text-sm text-ink-soft">{milestone.timingLabel}</p>
                                    </li>
                                ))}
                            </ul>
                        ) : <p className="text-sm text-ink-soft">No exact timeline was stated in this reviewed notice.</p>}
                        <p className="text-xs leading-relaxed text-ink-soft">{notice.limitation}</p>
                        <SafeLink href={notice.sourceUrl} className={sourceLinkClass}>{notice.sourceAccess === 'issuer-indexed' ? 'Open issuer-indexed notice' : 'Read original issuer notice'}</SafeLink>
                    </div>
                )) : <div className="rounded-xl border border-dashed border-line p-3 text-sm leading-relaxed text-ink-soft">No reviewed notice matched this exact current institution. Check its current admissions listing and latest issuer source. Missing evidence is not a closed application.</div>}
            </section>
            <aside className="rounded-xl border border-line p-3.5">
                <h4 className="text-sm font-extrabold text-navy-900">Suggested checks before applying</h4>
                <ul className="mt-2 grid gap-1.5 text-xs leading-relaxed text-ink-soft sm:grid-cols-2">
                    <li>• Match the exact campus, programme and intake cycle.</li>
                    <li>• Confirm eligibility, entrance test and counselling route.</li>
                    <li>• Check the issuer’s latest deadline and required documents.</li>
                    <li>• Verify fees, refund terms and official payment portal.</li>
                </ul>
            </aside>
            <ApplicationProgressPanel key={item.id + ":" + (item.applicationProgress?.revision ?? "unavailable")} savedId={item.id} initial={item.applicationProgress} options={item.progressOptions} />
            <EvidenceRequestPanel key={item.id + ":requests:" + (item.evidenceRequests?.revision ?? "unavailable")} savedId={item.id} initial={item.evidenceRequests} responses={item.evidenceResponses} available options={item.progressOptions} />
            <ReadinessNoteEditor key={`${item.id}:${item.noteRevision}`} savedId={item.id} note={item.note} revision={item.noteRevision}/>
        </article>
    );
}
export default async function ApplicationReadinessPage({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
    const actor = await requireAuthPage();
    const page = readinessPage((await searchParams).page);
    const data = await getApplicationReadiness(actor.id, page, new Date());

    return (
        <div className="min-w-0 space-y-4">
            <DashboardIntro title="Application readiness" description="Review official notices for your saved colleges, track exact programmes with your own application stages and follow-up dates, and keep private next steps across devices. This does not submit an application." actions={[{ label: 'Your saved items', href: '/dashboard/saved' }, { label: 'Official notices', href: '/institution-admission-notices' }, { label: 'Personal planner', href: '/admission-planner' }]}/>
            {data.status === 'unavailable' ? <DashboardReadUnavailable title="Your saved college board is temporarily unavailable" />
            : data.items.length === 0 ? <DashboardEmpty icon="Bookmark" title={page === 1 ? 'Start by saving a college' : 'No saved colleges on this page'} description={page === 1 ? 'Save a published college to your signed-in shortlist. Reviewed issuer notices appear here only when the exact institution matches.' : 'Saved entries may have changed. Return to the first page.'} actions={[{ label: page === 1 ? 'Explore colleges' : 'First page', href: page === 1 ? '/colleges' : '/dashboard/application-readiness' }, { label: 'Your saved items', href: '/dashboard/saved' }]}/>
            : <>
                <section aria-label="Review summary" className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-3">
                    {[
                        { value: data.items.length, label: 'Saved records on this page' },
                        { value: data.futurePublished, label: 'Future-dated published milestones' },
                        { value: data.otherUpcoming, label: 'Other future or in-date-range milestones' },
                    ].map(stat => <div key={stat.label} className="rounded-xl border border-line bg-white p-3.5"><p className="text-2xl font-extrabold text-navy-900">{stat.value}</p><p className="text-xs text-ink-soft">{stat.label}</p></div>)}
                </section>
                <p className="rounded-xl border border-line bg-navy-50/35 p-3 text-xs leading-relaxed text-ink-soft">Calendar day for this review: {data.today} (India). These counts describe only listed, previously reviewed issuer milestones, not applications open now, offers, eligibility or seat availability. Dates without stated time zone are not converted to exact deadlines. No reminders or messages are sent.</p>
                <ReadinessNoticeCalendarExport key={data.page} choices={data.calendarChoices ?? []} today={data.today}/>
                {data.items.map(item => <CollegeReadinessCard key={item.id} item={item} reviewedOn={data.reviewedOn}/>)}
                <nav aria-label="Saved college board pages" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white p-3">
                    {page > 1 ? <Link className={navLinkClass} href={`/dashboard/application-readiness?page=${page - 1}`}>Previous</Link> : <span className="text-xs text-ink-soft">First page</span>}
                    <span className="text-sm font-semibold text-ink">Page {page}</span>
                    {data.hasNext && page < READINESS_MAX_PAGE ? <Link className={navLinkClass} href={`/dashboard/application-readiness?page=${page + 1}`}>Next</Link> : <span className="text-xs text-ink-soft">{data.hasNext ? "Page limit reached; more saved records may exist" : "End of board"}</span>}
                </nav>
            </>}
        </div>
    );
}
