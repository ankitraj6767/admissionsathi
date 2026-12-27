import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { Icon } from '@/components/ui/icon';
import { Badge } from '@/components/ui/primitives';
import { SectionCard } from '@/components/shared/content-blocks';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import {
    QUALITY_FLAGS, QUALITY_REVIEW_PAGE_SIZE, QUALITY_SCOPES,
    catalogueQualityHref, parseCatalogueQualityQuery,
    type CatalogueQualityQuery,
} from '@/lib/catalogue-quality';
import { can, canAll } from '@/lib/auth/rbac';
import { requirePermissionPage } from '@/lib/auth/session';
import { getCatalogueQuality, type CatalogueQualityReport, type CatalogueQualityRow } from '@/services/admin/catalogue-quality.service';
import { formatDate } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Catalogue quality' };

const formatCount = (number: number) => number.toLocaleString('en-IN');

function EvidenceLink({ href, children }: { href: string; children: React.ReactNode }) {
    return (
        <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 break-all font-semibold text-navy-700 underline decoration-navy-200 underline-offset-2 focus-visible:outline-2 focus-visible:outline-navy-600">
            {children}<Icon name="ExternalLink" className="h-3.5 w-3.5" />
        </a>
    );
}

function QualityRecord({ row, editable, canReviewRankings }: { row: CatalogueQualityRow; editable: boolean; canReviewRankings: boolean }) {
    const flagged = QUALITY_FLAGS.filter(({ key }) => row.flags[key]);
    return (
        <li className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                    <h3 className="break-words text-base font-extrabold text-navy-800">{row.name}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                        {[row.cityName, row.stateName].filter(Boolean).join(', ') || 'Location not recorded'} · Updated {formatDate(row.updatedAt)}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                        <Badge tone="navy">{row.status.replace(/_/g, ' ')}</Badge>
                        {row.flags.sampleMarked ? <Badge tone="red">Demonstration record</Badge> : null}
                        {row.isVerified ? <Badge tone="neutral">Marked verified in CMS</Badge> : null}
                    </div>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Link href={'/admin/colleges/' + row.id} className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl border border-line px-3 text-sm font-bold text-navy-700 hover:border-navy-300 focus-visible:outline-2 focus-visible:outline-navy-600">
                        {editable ? 'Review record' : 'View record'} <Icon name="ChevronRight" />
                    </Link>
                    <Link href={'/admin/programmes?college=' + encodeURIComponent(row.slug)} className="inline-flex min-h-10 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700 hover:border-navy-300 focus-visible:outline-2 focus-visible:outline-navy-600">
                        Programme evidence
                    </Link>
                </div>
            </div>
            <div className="mt-4 grid gap-3 lg:grid-cols-2">
                <div className="rounded-xl bg-page p-3">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-ink-soft">Review indicators</h4>
                    {flagged.length ? (
                        <ul className="mt-2 flex flex-wrap gap-2">
                            {flagged.map(({ key, label }) => (
                                <li key={key}><Badge tone={key === 'sampleMarked' ? 'red' : 'amber'}>{label}</Badge></li>
                            ))}
                        </ul>
                    ) : <p className="mt-2 text-sm font-semibold text-ink">No gaps detected by this checklist.</p>}
                    <p className="mt-2 text-xs leading-relaxed text-ink-soft">A missing value is not a zero. A complete checklist does not independently verify the profile.</p>
                </div>
                <div className="min-w-0 rounded-xl bg-page p-3">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-ink-soft">Source links on record</h4>
                    {row.website ? <p className="mt-1 text-sm"><EvidenceLink href={row.website}>Institution website</EvidenceLink></p> : <p className="mt-2 text-xs text-ink-soft">No usable HTTPS institution website recorded.</p>}
                    {row.references.length ? (
                        <ul className="mt-1 space-y-1">
                            {row.references.map(({ url, recognisedAuthority }) => (
                                <li key={url} className="flex flex-wrap items-center gap-2 text-xs">
                                    <EvidenceLink href={url}>{new URL(url).hostname}</EvidenceLink>
                                    {recognisedAuthority ? <Badge tone="blue">Authority reference</Badge> : <Badge tone="neutral">Other reference</Badge>}
                                </li>
                            ))}
                        </ul>
                    ) : <p className="mt-1 text-xs text-ink-soft">No usable source links in the note.</p>}
                    <details className="mt-2">
                        <summary className="cursor-pointer py-2 text-xs font-bold text-navy-700">Read recorded source note</summary>
                        <p className="break-words whitespace-pre-wrap text-xs leading-relaxed text-ink-soft">{row.dataSourceNote?.trim() || 'No source note recorded.'}</p>
                    </details>
                </div>
            </div>
            {canReviewRankings ? (
                <details className="mt-3 rounded-xl border border-line px-3">
                    <summary className="cursor-pointer py-3 text-sm font-bold text-navy-700">Linked ranking evidence (up to five latest active rows)</summary>
                    {row.rankingEvidence?.length ? (
                        <ul className="divide-y divide-line pb-2">
                            {row.rankingEvidence.map((ranking, index) => (
                                <li key={index} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs text-ink">
                                    <span className="font-semibold">{[ranking.publisher, ranking.year, ranking.categoryName, typeof ranking.rank === 'number' ? '#' + ranking.rank : undefined].filter(Boolean).join(' · ') || 'Ranking details incomplete'}</span>
                                    {ranking.sourceUrl ? (
                                        <span className="flex flex-wrap items-center gap-2">
                                            <EvidenceLink href={ranking.sourceUrl}>Source</EvidenceLink>
                                            {ranking.recognisedAuthority ? <Badge tone="blue">Authority reference</Badge> : <Badge tone="neutral">Other reference</Badge>}
                                        </span>
                                    ) : <span className="text-ink-soft">Source link unavailable</span>}
                                </li>
                            ))}
                        </ul>
                    ) : <p className="pb-3 text-xs text-ink-soft">No active ranking rows are linked to this record.</p>}
                </details>
            ) : null}
        </li>
    );
}

function QualitySummary({ report, query }: { report: CatalogueQualityReport; query: CatalogueQualityQuery }) {
    const { counts } = report;
    const authorityCount = counts.total - counts.missingAuthorityReference;
    const authorityPercentage = counts.total ? Math.round(authorityCount * 100 / counts.total) : 0;
    return (
        <>
            <section aria-labelledby="quality-overview" className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-line bg-white p-5 shadow-card">
                    <h2 id="quality-overview" className="text-sm font-bold text-ink-soft">Records in scope</h2>
                    <p className="mt-2 text-3xl font-extrabold tabular-nums text-navy-800">{formatCount(counts.total)}</p>
                    <Link href={catalogueQualityHref(query, { filter: 'all', page: 1 })} className="mt-2 inline-flex min-h-9 items-center gap-2 text-sm font-semibold text-navy-700">View all records <Icon name="ChevronRight" /></Link>
                </div>
                <div className="rounded-2xl border border-line bg-white p-5 shadow-card">
                    <h2 className="text-sm font-bold text-ink-soft">Records with checklist gaps</h2>
                    <p className="mt-2 text-3xl font-extrabold tabular-nums text-navy-800">{formatCount(counts.needsReview)}</p>
                    <Link href={catalogueQualityHref(query, { filter: 'needs-review', page: 1 })} className="mt-2 inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-navy-700">Open review queue <Icon name="ChevronRight" /></Link>
                </div>
                <div className="rounded-2xl border border-line bg-white p-5 shadow-card">
                    <h2 className="text-sm font-bold text-ink-soft">Recognised authority references</h2>
                    {counts.total ? (
                        <>
                            <p className="mt-2 text-3xl font-extrabold tabular-nums text-navy-800">{authorityPercentage}%</p>
                            <div role="progressbar" aria-label="Records with recognised authority links in source notes" aria-valuenow={authorityPercentage} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-2 overflow-hidden rounded-full bg-navy-100">
                                <div className="h-full rounded-full bg-navy-700" style={{ width: authorityPercentage + '%' }} />
                            </div>
                            <p className="mt-2 text-xs text-ink-soft">{formatCount(authorityCount)} of {formatCount(counts.total)} records have a link in their source note. This is provenance coverage, not a verified accuracy score.</p>
                        </>
                    ) : <p className="mt-2 text-sm text-ink-soft">No records in scope.</p>}
                </div>
            </section>
            <SectionCard title="Inspect data gaps" icon="ShieldCheck" description="Click an indicator to focus the review queue. Counts overlap and reflect the current status and search filters.">
                <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    {QUALITY_FLAGS.map(({ key, label, description }) => (
                        <li key={key}>
                            <Link
                                href={catalogueQualityHref(query, { filter: key, page: 1 })}
                                aria-current={query.filter === key ? 'true' : undefined}
                                className={'flex min-h-16 items-center justify-between gap-3 rounded-xl border p-3 text-left hover:border-navy-300 focus-visible:outline-2 focus-visible:outline-navy-600 ' + (query.filter === key ? 'border-navy-400 bg-navy-50' : 'border-line bg-white')}
                            >
                                <span className="min-w-0">
                                    <span className="block text-sm font-bold text-ink">{label}</span>
                                    <span className="mt-1 block text-xs leading-relaxed text-ink-soft">{description}</span>
                                </span>
                                <span className="shrink-0 text-lg font-extrabold tabular-nums text-navy-800">{formatCount(counts[key])}</span>
                            </Link>
                        </li>
                    ))}
                </ul>
            </SectionCard>
        </>
    );
}

export default async function CatalogueQualityPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const actor = await requirePermissionPage('college.read');
    const query = parseCatalogueQualityQuery(await searchParams);
    const editable = can(actor, 'college.update');
    const report = await getCatalogueQuality(actor, query).catch(() => null);
    const pages = report ? Math.ceil(report.matches / QUALITY_REVIEW_PAGE_SIZE) : 0;
    const rangeStart = report && report.rows.length ? (query.page - 1) * QUALITY_REVIEW_PAGE_SIZE + 1 : 0;
    const rangeEnd = rangeStart + (report?.rows.length ?? 0) - (rangeStart ? 1 : 0);

    return (
        <div className="mx-auto max-w-[1500px] space-y-5">
            <AdminPageHeader title="Catalogue quality" icon="ShieldCheck" description="Review evidence, identify missing student-critical data and prepare careful editorial corrections." breadcrumbs={[{ label: 'Colleges', href: '/admin/colleges' }, { label: 'Catalogue quality' }]} />
            {editable ? <Link href="/admin/catalogue-quality/evidence-requests" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-bold text-navy-700 shadow-card">Aggregate public evidence requests <Icon name="ChevronRight" /></Link> : null}
            <Link href="/admin/catalogue-quality/inventory" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-bold text-navy-700 shadow-card hover:border-navy-300 focus-visible:outline-2 focus-visible:outline-navy-600">
                <Icon name="ShieldCheck" /> Cross-catalogue evidence inventory <Icon name="ChevronRight" />
            </Link>
            {can(actor, 'college.create') ? <Link href="/admin/catalogue-quality/ugc-intake" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-bold text-navy-700 shadow-card hover:border-navy-300 focus-visible:outline-2 focus-visible:outline-navy-600">UGC one-source intake preview <Icon name="ChevronRight" /></Link> : null}
            <Link href="/admin/catalogue-quality/imports" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-bold text-navy-700 shadow-card hover:border-navy-300 focus-visible:outline-2 focus-visible:outline-navy-600">
                <Icon name="BookOpenCheck" /> Verified-source import review <Icon name="ChevronRight" />
            </Link>
            {canAll(actor, ['college.update', 'ranking.manage']) ? <Link href="/admin/catalogue-quality/coverage" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-bold text-navy-700 shadow-card hover:border-navy-300 focus-visible:outline-2 focus-visible:outline-navy-600">
                <Icon name="ShieldCheck" /> Seven-cohort manifest coverage <Icon name="ChevronRight" />
            </Link> : null}
            {canAll(actor, ['college.update', 'course.read']) ? <Link href="/admin/catalogue-quality/ugc-deb-programmes" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-bold text-navy-700 shadow-card hover:border-navy-300 focus-visible:outline-2 focus-visible:outline-navy-600">
                <Icon name="BookOpenCheck" /> UGC-DEB programme reference coverage <Icon name="ChevronRight" />
            </Link> : null}
            <Link href="/admin/catalogue-quality/freshness" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-bold text-navy-700 shadow-card hover:border-navy-300 focus-visible:outline-2 focus-visible:outline-navy-600">
                <Icon name="CalendarDays" /> Source freshness review <Icon name="ChevronRight" />
            </Link>
            <SectionCard title="Evidence-first editorial workflow" icon="BookOpenCheck">
                <div className="grid gap-3 md:grid-cols-3">
                    {[
                        ['1. Inspect gaps', 'Use the queue to find missing source notes, unsafe URLs or absent admissions, fee and placement data.'],
                        ['2. Review the issuer', 'Open recorded links and confirm values at the original regulator or institution, including the correct admission year.'],
                        ['3. Correct the CMS', 'Use the college record editor to add sourced fields. Do not replace unknown values with estimates. Keep sample records out of publication.'],
                    ].map(([label, detail]) => (
                        <div key={label} className="rounded-xl border border-line bg-page p-3">
                            <p className="text-sm font-bold text-navy-800">{label}</p><p className="mt-1 text-xs leading-relaxed text-ink-soft">{detail}</p>
                        </div>
                    ))}
                </div>
                <p className="mt-3 text-xs leading-relaxed text-ink-soft">
                    This workspace is read-only. The verification flag and source presence are editorial signals, not a guarantee of accreditation or current eligibility. Recognised source domains include NIRF, UGC, AICTE and other listed admission authorities; links are not fetched or verified automatically.
                </p>
            </SectionCard>

            <form action="/admin/catalogue-quality" method="get" className="grid gap-3 rounded-2xl border border-line bg-white p-4 shadow-card sm:grid-cols-2 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.2fr)_auto] xl:items-end">
                <label className="min-w-0 text-sm font-semibold text-ink">
                    Find a college
                    <input type="search" name="q" defaultValue={query.q} maxLength={100} placeholder="Name, city or state" className="mt-1 block h-11 w-full rounded-xl border border-line bg-white px-3 text-sm outline-none focus:border-navy-400 focus:ring-2 focus:ring-navy-100" />
                </label>
                <label className="min-w-0 text-sm font-semibold text-ink">
                    Publication status
                    <select name="scope" defaultValue={query.scope} className="mt-1 block h-11 w-full rounded-xl border border-line bg-white px-3 text-sm outline-none focus:border-navy-400 focus:ring-2 focus:ring-navy-100">
                        {QUALITY_SCOPES.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
                    </select>
                </label>
                <label className="min-w-0 text-sm font-semibold text-ink">
                    Review queue
                    <select name="filter" defaultValue={query.filter} className="mt-1 block h-11 w-full rounded-xl border border-line bg-white px-3 text-sm outline-none focus:border-navy-400 focus:ring-2 focus:ring-navy-100">
                        <option value="needs-review">Any checklist gap</option>
                        <option value="all">All records</option>
                        {QUALITY_FLAGS.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
                    </select>
                </label>
                <div className="flex flex-wrap gap-2">
                    <button type="submit" className="min-h-11 rounded-xl bg-navy-800 px-4 text-sm font-bold text-white hover:bg-navy-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">Apply filters</button>
                    <Link href="/admin/catalogue-quality" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">Reset</Link>
                </div>
            </form>

            {report ? (
                <>
                    <QualitySummary report={report} query={query} />
                    <section aria-labelledby="quality-queue" className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h2 id="quality-queue" className="font-display text-lg font-extrabold text-navy-800">Review queue</h2>
                            <p className="text-xs text-ink-soft">{rangeStart > 0 ? formatCount(rangeStart) + '–' + formatCount(rangeEnd) + ' of ' : ''}{formatCount(report.matches)} matching records</p>
                        </div>
                        {report.rows.length ? (
                            <ul className="space-y-3">
                                {report.rows.map((row) => <QualityRecord key={row.id} row={row} editable={editable} canReviewRankings={report.canReviewRankings} />)}
                            </ul>
                        ) : <p className="rounded-2xl border border-line bg-white p-6 text-sm text-ink-soft">No records match this page and filter. Try another queue or clear filters.</p>}
                        {pages > 1 || query.page > 1 ? (
                            <nav aria-label="Review queue pagination" className="flex flex-wrap items-center justify-between gap-2 pt-2">
                                {query.page > 1 ? <Link href={catalogueQualityHref(query, { page: query.page - 1 })} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-4 text-sm font-bold text-navy-700">Previous page</Link> : <span />}
                                <span className="text-xs text-ink-soft">Page {query.page} of {Math.max(1, pages)}</span>
                                {query.page < pages && query.page < 1000 ? <Link href={catalogueQualityHref(query, { page: query.page + 1 })} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-4 text-sm font-bold text-navy-700">Next page</Link> : <span />}
                            </nav>
                        ) : null}
                    </section>
                </>
            ) : (
                <SectionCard title="Catalogue quality unavailable" icon="Info">
                    <p role="status" className="rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm text-orange-700">The catalogue could not be read. No coverage counts are being reported. Check database connectivity and refresh this page.</p>
                </SectionCard>
            )}
        </div>
    );
}
