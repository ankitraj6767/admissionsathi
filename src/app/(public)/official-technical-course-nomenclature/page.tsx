import { ArrowUpRight, Search } from 'lucide-react';
import Form from 'next/form';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';
import { AICTE_APH_SOURCE, AICTE_NOMENCLATURE_ROUTE, parseTechnicalFilters, searchTechnicalNomenclature,
    technicalPageHref, technicalSectionLabel, technicalSummary, technicalSections, type TechnicalSection,
} from '@/lib/official-aicte-technical-nomenclature';

export const metadata=buildMetadata({
    title:'Official technical course naming guide | AICTE Handbook 2024–27',
    description:'Explore reviewed engineering and technology course nomenclature at diploma, post diploma, undergraduate and postgraduate levels from selected official AICTE handbook tables.',
    path:AICTE_NOMENCLATURE_ROUTE,
});
const breadcrumbs=[{label:'Home',href:'/'},{label:'Courses',href:'/courses'},{label:'Technical course nomenclature',href:AICTE_NOMENCLATURE_ROUTE}];
const field='mt-1 block min-h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700';
export default async function TechnicalNomenclaturePage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const filters=parseTechnicalFilters(await searchParams), result=searchTechnicalNomenclature(filters);
    return <>
        <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs)}/>
        <PageHeader variant="directory" eyebrow="Official course nomenclature" title="Engineering and technology course names"
            description="Search the exact level-specific names in selected Annexure 11 tables of AICTE’s Approval Process Handbook 2024–2027, with links to the relevant source PDF pages."
            breadcrumbs={breadcrumbs}
            actions={<a href={AICTE_APH_SOURCE+'#page=129'} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2">
                Official AICTE handbook <ArrowUpRight className="h-4 w-4" aria-hidden="true"/><span className="sr-only"> (opens in new tab)</span>
            </a>}/>
        <div className="shell space-y-5 py-6 md:py-8">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {(Object.keys(technicalSectionLabel) as TechnicalSection[]).map(section=><div key={section} className="rounded-2xl border border-line bg-white p-4 shadow-card">
                    <p className="text-2xl font-extrabold text-navy-800">{technicalSummary.countsBySection[section].toLocaleString('en-IN')}</p>
                    <p className="mt-1 text-xs font-semibold text-ink-soft">{technicalSectionLabel[section]} nomenclatures</p>
                </div>)}
            </div>
            <aside className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5" aria-labelledby="aicte-nom-scope">
                <h2 id="aicte-nom-scope" className="font-extrabold text-ink">A naming guide, not a list of available courses</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">This independent review of the official 2024–2027 edition contains {technicalSummary.levelTitleCount.toLocaleString('en-IN')} level-specific entries and {technicalSummary.titleStringCount.toLocaleString('en-IN')} distinct title strings from the selected engineering and technology sections, after removing duplicate title/level cells. It omits mixed-level tables and an inconsistent continuation heading. Titles retain source spelling and footnote markers where present. Reviewed <time dateTime={technicalSummary.retrievedOn}>27 December 2026</time>.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">A nomenclature in this edition does not establish that a college offers it, that the college currently holds approval, that an application is open, or that a candidate qualifies. Check the handbook’s relevant notes and current AICTE approval and institution-specific admissions details. Fees, duration, eligibility, exam requirements and outcomes are not inferred from the naming table.</p>
            </aside>
            <Form key={technicalPageHref(filters,filters.page)} action={AICTE_NOMENCLATURE_ROUTE} prefetch={false} role="search" aria-label="Search technical course nomenclature" className="space-y-3 rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
                <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                    <label className="min-w-0 text-xs font-bold text-ink">Course title
                        <input type="search" name="q" maxLength={160} defaultValue={filters.q} placeholder="e.g. civil or computer science" className={field}/>
                    </label>
                    <label className="min-w-0 text-xs font-bold text-ink">Qualification level
                        <select name="section" defaultValue={filters.section} className={field}>
                            <option value="">All levels</option>{(Object.keys(technicalSectionLabel) as TechnicalSection[]).map(section=><option key={section} value={section}>{technicalSectionLabel[section]}</option>)}
                        </select>
                    </label>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    <button type="submit" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2"><Search className="h-4 w-4" aria-hidden="true"/>Search course names</button>
                    {(filters.q||filters.section)&&<Link href={AICTE_NOMENCLATURE_ROUTE} className="inline-flex min-h-11 items-center text-sm font-semibold text-navy-700 underline">Clear filters</Link>}
                </div>
            </Form>
            <section aria-labelledby="technical-results" className="space-y-4">
                <div><h2 id="technical-results" className="text-xl font-extrabold text-ink">Reviewed course title references</h2>
                    <p role="status" className="mt-1 text-sm text-ink-soft">Showing {result.first.toLocaleString('en-IN')}–{result.last.toLocaleString('en-IN')} of {result.total.toLocaleString('en-IN')} matching level-specific titles.</p>
                </div>
                {!result.rows.length?<p className="rounded-xl border border-dashed border-line bg-white p-5 text-sm text-ink-soft">No matching title in these selected tables. Try a shorter term or remove the level filter; other nomenclatures may exist.</p>:
                    <ul className="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-3">
                        {result.rows.map(row=><li key={row.section+':'+row.title} className="flex min-w-0 flex-col rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
                            <span className="w-fit rounded-full bg-navy-50 px-2.5 py-1 text-xs font-bold text-navy-800">{technicalSectionLabel[row.section]}</span>
                            <h3 className="mt-2 break-words font-extrabold text-ink">{row.title}</h3>
                            <p className="mt-2 break-words text-xs leading-relaxed text-ink-soft">AICTE APH 2024–2027 · Annexure {row.section}: {technicalSections[row.section]}</p>
                            {/[*#]/.test(row.title)&&<p className="mt-2 text-xs font-semibold text-ink-soft">Source marker retained; consult the relevant handbook notes and current restrictions.</p>}
                            <div className="mt-auto flex flex-wrap gap-x-3 pt-3">{row.pdfPages.map(page=><a key={page} href={AICTE_APH_SOURCE+'#page='+page} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2">PDF page {page}<ArrowUpRight className="h-4 w-4" aria-hidden="true"/><span className="sr-only"> (opens in new tab)</span></a>)}</div>
                        </li>)}
                    </ul>}
                {result.pageCount>1&&<nav aria-label="Course nomenclature pagination" className="flex flex-wrap items-center justify-center gap-3">
                    {result.page>1&&<Link href={technicalPageHref(filters,result.page-1)} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-4 text-sm font-bold text-navy-700">Previous</Link>}
                    <span className="text-sm font-semibold text-ink-soft">Page {result.page} of {result.pageCount}</span>
                    {result.page<result.pageCount&&<Link href={technicalPageHref(filters,result.page+1)} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-4 text-sm font-bold text-navy-700">Next</Link>}
                </nav>}
            </section>
            <div className="rounded-2xl border border-line bg-white p-5 shadow-card">
                <h2 className="text-lg font-extrabold text-ink">Find institution-specific evidence next</h2>
                <div className="mt-3 flex flex-wrap gap-3">
                    <Link href="/official-allied-health-degree-nomenclature" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">UGC allied and healthcare degree names</Link>
                    <Link href="/official-historical-degree-nomenclature" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Historical UGC degree nomenclature</Link>
                    <Link href="/official-online-distance-programmes" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Online and distance programme listings (UGC-DEB)</Link>
                    <Link href="/institution-verification" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Official institution verification</Link>
                    <Link href="/courses" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Browse course profiles</Link>
                </div>
            </div>
        </div>
    </>;
}
