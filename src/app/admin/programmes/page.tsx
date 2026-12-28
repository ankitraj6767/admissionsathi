import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { can } from '@/lib/auth/rbac';
import { requirePermissionPage } from '@/lib/auth/session';
import { formatDate } from '@/lib/utils';
import { listProgrammeEvidence, parseProgrammeReviewQuery, programmeReviewHref, canEditProgrammeEvidence } from '@/services/admin/programme-evidence.service';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Programme evidence' };

export default async function AdminProgrammesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const actor = await requirePermissionPage('college.read');
    const query = parseProgrammeReviewQuery(await searchParams);
    if (!query) return (
        <div className="mx-auto max-w-[1500px] space-y-4">
            <AdminPageHeader title="Programme evidence" icon="GraduationCap" description="Review source-linked college programme records and student-facing admissions information." breadcrumbs={[{ label: 'Programme evidence' }]} />
            <SectionCard title="Invalid programme review filters" icon="Info">
                <p role="alert" className="text-sm leading-relaxed text-ink-soft">Choose one valid institution, record status, admission state and page. No programme records were read for the invalid selection.</p>
                <Link href="/admin/programmes" className="mt-3 inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-semibold text-navy-700">Reset filters</Link>
            </SectionCard>
        </div>
    );
    const editable = canEditProgrammeEvidence(actor);
    const report = await listProgrammeEvidence(actor, query).catch(() => null);
    const pages = report ? Math.ceil(report.total / report.pageSize) : 0;

    return (
        <div className="mx-auto max-w-[1500px] space-y-4">
            <AdminPageHeader title="Programme evidence" icon="GraduationCap" description="Review source-linked college programme records and student-facing admissions information. Unknown admissions stay unknown, never assumed open." breadcrumbs={[{ label: 'Programme evidence' }]} actions={<><Link href="/admin/catalogue-quality" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-semibold text-navy-700">Catalogue quality</Link>{editable && can(actor, 'course.read') ? <Link href="/admin/programmes/coverage" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-semibold text-navy-700">Source manifest coverage</Link> : null}</>} />
            <SectionCard title="Review official programme sources" icon="ShieldCheck">
                <p className="text-sm leading-relaxed text-ink-soft">Open a programme to review its recorded official programme and admissions links, retrieved date, study mode and admission status. The evidence editor preserves other programme details and imported source identity. {editable ? 'You can make evidence corrections within your college editing permissions.' : 'Your role has read-only access to this workspace.'}</p>
            </SectionCard>
            <form method="get" action="/admin/programmes" className="grid gap-3 rounded-2xl border border-line bg-white p-4 shadow-card sm:grid-cols-2 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_auto] xl:items-end">
                {query.college ? <input type="hidden" name="college" value={query.college} /> : null}
                <label className="min-w-0 text-sm font-semibold text-ink">
                    Search programmes
                    <input type="search" name="q" defaultValue={query.q} maxLength={100} placeholder="College, course or specialisation" className="mt-1 block h-11 w-full rounded-xl border border-line px-3 text-sm outline-none focus:border-navy-400 focus:ring-2 focus:ring-navy-100" />
                </label>
                <label className="min-w-0 text-sm font-semibold text-ink">
                    Record status
                    <select name="status" defaultValue={query.status} className="mt-1 block h-11 w-full rounded-xl border border-line px-3 text-sm outline-none focus:border-navy-400 focus:ring-2 focus:ring-navy-100">
                        <option value="active">Active</option><option value="inactive">Inactive</option><option value="archived">Archived</option><option value="all">All records</option>
                    </select>
                </label>
                <label className="min-w-0 text-sm font-semibold text-ink">
                    Admission status
                    <select name="admission" defaultValue={query.admission} className="mt-1 block h-11 w-full rounded-xl border border-line px-3 text-sm outline-none focus:border-navy-400 focus:ring-2 focus:ring-navy-100">
                        <option value="all">All states</option><option value="unknown">Unknown</option><option value="open">Open</option><option value="closed">Closed</option>
                    </select>
                </label>
                <div className="flex flex-wrap gap-2"><button type="submit" className="min-h-11 rounded-xl bg-navy-800 px-4 text-sm font-bold text-white hover:bg-navy-700">Apply filters</button><Link href="/admin/programmes" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">Reset</Link></div>
            </form>
            {query.college ? <p className="text-sm text-ink-soft">College filter: <strong className="text-ink">{query.college}</strong></p> : null}
            {report ? (
                <section aria-labelledby="programmes-heading" className="space-y-3">
                    <div className="flex flex-wrap justify-between gap-2"><h2 id="programmes-heading" className="font-display text-lg font-extrabold text-navy-800">Programme records</h2><p className="text-xs text-ink-soft">{report.total.toLocaleString('en-IN')} matching records</p></div>
                    {report.rows.length ? (
                        <ul className="space-y-3">
                            {report.rows.map((row) => (
                                <li key={row.id} className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-line bg-white p-4 shadow-card">
                                    <div className="min-w-0 flex-1">
                                        <h3 className="break-words text-base font-extrabold text-navy-800">{row.courseName}{row.specializationName ? ' — ' + row.specializationName : ''}</h3>
                                        <p className="mt-1 break-words text-sm text-ink-soft">{row.collegeName} · {row.status}</p>
                                        <div className="mt-2 flex flex-wrap items-center gap-2">
                                            <Badge tone={row.admissionStatus === 'open' && row.provenance ? 'green' : row.admissionStatus === 'closed' && row.provenance ? 'red' : 'neutral'}>
                                                {row.admissionStatus === 'unknown' ? 'Admission unknown' : row.provenance ? 'Admission marked ' + row.admissionStatus : 'Unsourced ' + row.admissionStatus + ' flag'}
                                            </Badge>
                                            <Badge tone="neutral">{row.studyMode === 'unknown' ? 'Study mode unknown' : row.studyMode}</Badge>
                                            {row.provenance ? <span className="text-xs text-ink-soft">Source reviewed: {formatDate(row.provenance.retrievedOn)}</span> : <span className="text-xs text-ink-soft">No source record</span>}
                                        </div>
                                    </div>
                                    <Link href={'/admin/programmes/' + row.id} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700 hover:border-navy-300 focus-visible:outline-2 focus-visible:outline-navy-600">{editable ? 'Review evidence' : 'View evidence'}</Link>
                                </li>
                            ))}
                        </ul>
                    ) : <p className="rounded-2xl border border-line bg-white p-5 text-sm text-ink-soft">No programmes match these filters.</p>}
                    {pages > 1 || query.page > 1 ? <nav aria-label="Programme pagination" className="flex flex-wrap justify-between gap-2 pt-2">
                        {query.page > 1 ? <Link href={programmeReviewHref(query, { page: query.page - 1 })} className="inline-flex min-h-11 rounded-xl border border-line bg-white px-4 py-3 text-sm font-bold text-navy-700">Previous page</Link> : <span />}
                        <span className="self-center text-xs text-ink-soft">Page {query.page} of {Math.max(1, pages)}</span>
                        {query.page < pages && query.page < 1000 ? <Link href={programmeReviewHref(query, { page: query.page + 1 })} className="inline-flex min-h-11 rounded-xl border border-line bg-white px-4 py-3 text-sm font-bold text-navy-700">Next page</Link> : <span />}
                    </nav> : null}
                </section>
            ) : <SectionCard title="Programme data unavailable" icon="Info"><p role="status" className="text-sm text-ink-soft">The programme catalogue could not be read. Retry rather than interpreting unavailable data as empty.</p></SectionCard>}
        </div>
    );
}
