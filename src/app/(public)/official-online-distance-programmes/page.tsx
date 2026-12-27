import Form from 'next/form';
import { ArrowUpRight, BookOpen, CheckCircle2, Search } from 'lucide-react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';
import {
    parseUgcDebFilters, searchUgcDebProgrammes, ugcDebPageHref, ugcDebLevelLabel, ugcDebModeLabel,
    ugcDebRegions, ugcDebSummary, UGC_DEB_FAQ, UGC_DEB_INSTRUCTIONS, UGC_DEB_PROHIBITED, UGC_DEB_ROUTE, UGC_DEB_SOURCE,
} from '@/lib/official-ugc-deb-programmes';

export const metadata = buildMetadata({
    title: 'Official online and distance learning programme listings | UGC-DEB 2026–27',
    description: 'Explore July 2026–27 UGC-DEB programme listings by institution, region, mode and level. Check the original regulator listing before applying.',
    path: UGC_DEB_ROUTE,
});
const breadcrumbs = [
    { label: 'Home', href: '/' },
    { label: 'Courses', href: '/courses' },
    { label: 'Online and distance programme references', href: UGC_DEB_ROUTE },
];
const inputClass = 'mt-1 block min-h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700';

function OfficialLink({ href, children }: { href: string; children: React.ReactNode }) {
    return <a href={href} target="_blank" rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2">
        {children}<ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true"/><span className="sr-only"> (opens in new tab)</span>
    </a>;
}

export default async function OfficialOnlineDistanceProgrammesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const filters = parseUgcDebFilters(await searchParams);
    const result = searchUgcDebProgrammes(filters);
    const filterActive = Boolean(filters.q || filters.state || filters.mode || filters.level);
    return <>
        <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs)} />
        <PageHeader variant="directory" eyebrow="Official programme evidence" title="Online and distance learning programme explorer"
            description="Explore UGC Distance Education Bureau's July 2026–27 listings by subject, institution, study mode and region, with direct access to the original regulator table."
            breadcrumbs={breadcrumbs}
            actions={<a href={UGC_DEB_SOURCE} target="_blank" rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy-700 px-4 py-2 text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2">
                UGC-DEB original list <ArrowUpRight className="h-4 w-4" aria-hidden="true"/><span className="sr-only"> (opens in new tab)</span>
            </a>} />
        <div className="shell space-y-5 py-6 md:py-8">
            <section aria-label="Reviewed source scope" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {[[ugcDebSummary.references, 'Programme-mode listings'],[ugcDebSummary.institutionNameStates,'Institution name and state pairs'],[ugcDebSummary.sourceProgrammeLabels,'Distinct source title strings']].map(([count,label])=>
                    <div key={label} className="min-w-0 rounded-2xl border border-line bg-white p-4 shadow-card">
                        <p className="text-2xl font-extrabold text-navy-800">{Number(count).toLocaleString('en-IN')}</p>
                        <p className="mt-1 break-words text-xs font-semibold text-ink-soft">{label}</p>
                    </div>
                )}
            </section>
            <aside className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5" aria-labelledby="official-deb-scope">
                <div className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-navy-700" aria-hidden="true"/><h2 id="official-deb-scope" className="font-extrabold text-ink">What these listings mean</h2></div>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">This independent snapshot records the programme title, institution name, state, institution type, study mode and UG/PG value listed on the UGC-DEB public table for the July session of 2026–27, reviewed <time dateTime={ugcDebSummary.retrievedOn}>27 December 2026</time>. Duplicate facts, incomplete institution identities and an apparent test record were excluded. Distinct titles include variations in source wording; they are not a count of different academic qualifications.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">A listing is not proof that admissions are currently open, that an individual applicant is eligible, or that recognition applies to every session or location. Check the live regulator list, current restrictions and the institution’s official admissions information before applying. Fees, seats, examination requirements and duration are not supplied as separate fields in this reviewed table and are not inferred here.</p>
                <div className="mt-2 flex flex-wrap gap-x-5">
                    <OfficialLink href={UGC_DEB_SOURCE}>Original programme list</OfficialLink>
                    <OfficialLink href={UGC_DEB_FAQ}>Recognition FAQ</OfficialLink>
                    <OfficialLink href={UGC_DEB_PROHIBITED}>Prohibited programmes</OfficialLink>
                    <OfficialLink href={UGC_DEB_INSTRUCTIONS}>Regulatory instructions</OfficialLink>
                </div>
            </aside>
            {/* Native GET fallback and server filters stay unchanged; URL-keyed controls reset on Back/Clear. */}
            <Form key={ugcDebPageHref(filters, filters.page)} action={UGC_DEB_ROUTE} prefetch={false} role="search" aria-label="Search official programme listings"
                className="space-y-3 rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
                <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <label className="min-w-0 text-xs font-bold text-ink">Programme or institution
                        <input name="q" type="search" defaultValue={filters.q} maxLength={160} placeholder="e.g. English or Indira Gandhi" className={inputClass}/>
                    </label>
                    <label className="min-w-0 text-xs font-bold text-ink">State or union territory
                        <select name="state" defaultValue={filters.state} className={inputClass}>
                            <option value="">All regions</option>{ugcDebRegions.map(state=><option key={state} value={state}>{state}</option>)}
                        </select>
                    </label>
                    <label className="min-w-0 text-xs font-bold text-ink">Study mode
                        <select name="mode" defaultValue={filters.mode} className={inputClass}>
                            <option value="">All modes</option><option value="online">Online (OL)</option><option value="odl">Open and distance learning</option>
                        </select>
                    </label>
                    <label className="min-w-0 text-xs font-bold text-ink">Level
                        <select name="level" defaultValue={filters.level} className={inputClass}>
                            <option value="">All levels</option><option value="ug">Undergraduate</option><option value="pg">Postgraduate</option><option value="not-reported">Not stated</option>
                        </select>
                    </label>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    <button type="submit" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy-700 px-4 py-2 text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2">
                        <Search className="h-4 w-4" aria-hidden="true"/>Search listings
                    </button>
                    {filterActive && <Link href={UGC_DEB_ROUTE} className="inline-flex min-h-11 items-center text-sm font-semibold text-navy-700 underline focus-visible:outline-2 focus-visible:outline-offset-2">Clear filters</Link>}
                </div>
            </Form>
            <section aria-labelledby="official-deb-results" className="space-y-4">
                <div>
                    <h2 id="official-deb-results" className="text-xl font-extrabold text-ink">Reviewed programme listings</h2>
                    <p role="status" className="mt-1 text-sm text-ink-soft">Showing {result.first.toLocaleString('en-IN')}–{result.last.toLocaleString('en-IN')} of {result.total.toLocaleString('en-IN')} matching source listings.</p>
                </div>
                {!result.rows.length ? <p className="rounded-xl border border-dashed border-line bg-white p-5 text-sm text-ink-soft">No matching references in this snapshot. Try a shorter subject or institution name or remove a filter. Other programmes may exist.</p> :
                    <ul className="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-3">
                        {result.rows.map(row=><li key={row.sourceRows[0]} className="flex min-w-0 flex-col rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
                            <div className="flex flex-wrap gap-2 text-xs font-bold">
                                <span className="rounded-full bg-navy-50 px-2.5 py-1 text-navy-800">{ugcDebModeLabel(row.mode)}</span>
                                <span className="rounded-full border border-line px-2.5 py-1 text-ink-soft">{ugcDebLevelLabel(row.level)}</span>
                            </div>
                            <h3 className="mt-3 break-words text-sm font-extrabold leading-snug text-ink sm:text-base">{row.programme}</h3>
                            <p className="mt-2 break-words text-sm font-bold text-navy-800">{row.institution}</p>
                            <p className="mt-1 break-words text-xs text-ink-soft">{row.state} · {row.institutionType}</p>
                            <p className="mt-2 text-xs leading-relaxed text-ink-soft">July 2026–27 · Source mode: {row.mode} · Snapshot row {row.sourceRows.join(', ')}</p>
                            <div className="mt-auto flex flex-wrap gap-x-4 pt-2">
                                <OfficialLink href={UGC_DEB_SOURCE}>Check official listing</OfficialLink>
                                <Link href={'/search?q='+encodeURIComponent(row.institution)} className="inline-flex min-h-11 items-center text-xs font-semibold text-navy-700 underline focus-visible:outline-2 focus-visible:outline-offset-2">Search Admissionsathi</Link>
                            </div>
                        </li>)}
                    </ul>}
                {result.pageCount > 1 && <nav aria-label="Programme listing pagination" className="flex min-w-0 flex-wrap items-center justify-center gap-3">
                    {result.page>1 && <Link href={ugcDebPageHref(filters,result.page-1)} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-4 text-sm font-bold text-navy-700 focus-visible:outline-2 focus-visible:outline-offset-2">Previous</Link>}
                    <span className="text-sm font-semibold text-ink-soft">Page {result.page} of {result.pageCount}</span>
                    {result.page<result.pageCount && <Link href={ugcDebPageHref(filters,result.page+1)} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-4 text-sm font-bold text-navy-700 focus-visible:outline-2 focus-visible:outline-offset-2">Next</Link>}
                </nav>}
            </section>
            <div className="rounded-2xl border border-line bg-white p-5 shadow-card">
                <h2 className="flex items-center gap-2 text-lg font-extrabold text-ink"><BookOpen className="h-5 w-5 text-navy-700" aria-hidden="true"/>Keep researching</h2>
                <p className="mt-2 text-sm text-ink-soft">Use the institution verification guide before enrolling and explore other course pathways.</p>
                <div className="mt-3 flex flex-wrap gap-3">
                    <Link href="/institution-verification" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Verify institution</Link>
                    <Link href="/courses" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Browse courses</Link>
                    <Link href="/admission-planner" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Plan applications</Link>
                </div>
            </div>
        </div>
    </>;
}
