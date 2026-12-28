import type {Metadata} from 'next';
import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {DuCuetScoreRows} from '@/components/predictors/du-cuet-score-rows';
import {buildMetadata} from '@/lib/seo/metadata';
import {
    DU_ROUND_ONE_CATEGORIES,DU_ROUND_ONE_COLLEGES,DU_ROUND_ONE_PROGRAMMES,
    DU_ROUND_ONE_COUNTS,DU_ROUND_ONE_SOURCE,DU_ROUND_ONE_REVIEWED,
    parseDuFilters,queryDuScores,duScoresHref,
} from '@/lib/du-cuet-historical-scores';

export const metadata:Metadata=buildMetadata({
    title:'Delhi University CUET UG Historical Scores | 2026 Round I',
    description:'Explore official Delhi University 2026–27 Round I minimum allocation scores by college, exact programme and category. Historical evidence, not a national CUET rank or admission forecast.',
    path:'/du-cuet-historical-scores',
});

const format=(n:number)=>n.toLocaleString('en-IN');
export default async function DuCuetHistoricalScoresPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
    const filters=parseDuFilters(await searchParams);
    const result=filters.invalid?null:queryDuScores(filters);
    return <>
        <PageHeader eyebrow="Official counselling score evidence" title="Delhi University CUET UG historical scores"
            description="2026–27 academic cycle · First Round of Allocation and Admissions · Programme-specific minimum allocation score"
            breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'CUET UG historical scores'}]} />
        <div className="shell space-y-5 py-6">
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-label="Source and scope">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[[DU_ROUND_ONE_COUNTS.rows,'College/programme rows'],[DU_ROUND_ONE_COUNTS.colleges,'College labels'],[DU_ROUND_ONE_COUNTS.programmeLabels,'Programme labels'],[DU_ROUND_ONE_COUNTS.scores,'Listed category scores']].map(([count,label])=><div key={label} className="rounded-xl bg-muted p-3">
                        <p className="text-xl font-extrabold text-ink">{format(Number(count))}</p>
                        <p className="mt-1 text-xs font-semibold text-ink-soft">{label}</p>
                    </div>)}
                </div>
                <p className="mt-4 text-sm leading-relaxed text-ink-soft">Source: University of Delhi Admission Branch. Category labels and decimal scores are reproduced from the issuer’s Round I table, with blank cells left as “Not listed.” Allocations also depended on programme eligibility, merit, social category, seats and tie-breaking. This is not a 2027 prediction, offer, general cut-off across all programmes or national CUET rank.</p>
                <a href={DU_ROUND_ONE_SOURCE} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Open official 58-page source PDF ↗</a>
                <p className="text-xs text-ink-soft">Reviewed {DU_ROUND_ONE_REVIEWED} IST · {format(DU_ROUND_ONE_COUNTS.blanks)} unlisted cells retained as blank evidence.</p>
            </section>

            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="du-filters-heading">
                <h2 id="du-filters-heading" className="text-lg font-extrabold text-ink">Filter official scores</h2>
                <form action="/du-cuet-historical-scores" method="get" className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <label className="min-w-0 text-sm font-bold text-ink" htmlFor="du-college">College
                        <select id="du-college" name="college" defaultValue={filters.college} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-2 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-navy-500">
                            <option value="">All listed colleges</option>
                            {DU_ROUND_ONE_COLLEGES.map(name=><option key={name} value={name}>{name}</option>)}
                        </select>
                    </label>
                    <label className="min-w-0 text-sm font-bold text-ink" htmlFor="du-programme">Exact programme
                        <select id="du-programme" name="programme" defaultValue={filters.programme} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-2 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-navy-500">
                            <option value="">All programmes (no score comparison)</option>
                            {DU_ROUND_ONE_PROGRAMMES.map(name=><option key={name} value={name}>{name}</option>)}
                        </select>
                    </label>
                    <label className="text-sm font-bold text-ink" htmlFor="du-category">Issuer category
                        <select id="du-category" name="category" defaultValue={filters.category} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-2 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-navy-500">
                            {DU_ROUND_ONE_CATEGORIES.map(cat=><option key={cat} value={cat}>{cat}</option>)}
                        </select>
                    </label>
                    <label className="text-sm font-bold text-ink" htmlFor="du-sort">Sort (within one programme)
                        <select id="du-sort" name="sort" defaultValue={filters.sort} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-2 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-navy-500">
                            <option value="issuer">Issuer row order</option>
                            <option value="score-desc">Listed score high to low</option>
                            <option value="score-asc">Listed score low to high</option>
                        </select>
                    </label>
                    <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
                        <button type="submit" className="min-h-11 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white">Apply filters</button>
                        <Link href="/du-cuet-historical-scores" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Reset filters</Link>
                    </div>
                </form>
            </section>

            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="du-results-heading">
                <h2 id="du-results-heading" className="text-lg font-extrabold text-ink">Historical allocation records</h2>
                {!result ? <p role="alert" className="mt-3 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">An unrecognised or repeated filter was supplied. Reset filters or choose an exact listed value.</p> :
                    result.total===0 ? <p role="status" className="mt-3 rounded-xl bg-muted p-3 text-sm text-ink-soft">No college/programme records match those exact filters. Select a different college or programme.</p> : <>
                        <p role="status" className="mb-4 mt-2 text-sm text-ink-soft">{format(result.total)} matching college/programme rows · {format(result.listed)} listed {filters.category} scores · page {result.page} of {result.pageCount}</p>
                        {!filters.programme && filters.sort!=='issuer' && <p className="mb-4 text-xs text-ink-soft">Issuer order is retained until you select one exact programme; scores across different programme bases are not ranked together.</p>}
                        <DuCuetScoreRows key={filters.programme+'|'+filters.category} rows={result.rows} category={filters.category} programme={filters.programme} sourceUrl={DU_ROUND_ONE_SOURCE} sourceTotal={result.total} collegeFilter={filters.college}/>
                        {result.pageCount>1 && <nav aria-label="Historical records pages" className="mt-4 flex items-center justify-between gap-3">
                            {result.page>1?<Link href={duScoresHref(filters,result.page-1)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">← Previous</Link>:<span/>}
                            <span className="text-xs text-ink-soft">Page {result.page} of {result.pageCount}</span>
                            {result.page<result.pageCount?<Link href={duScoresHref(filters,result.page+1)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">Next →</Link>:<span/>}
                        </nav>}
                    </>}
            </section>
            <Link href="/du-cuet-economics-yearly-evidence" className="mr-4 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Compare exact DU Economics UR scores published in 2025 and 2026 →</Link>
            <Link href="/bhu-cuet-historical-scores" className="mr-4 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Explore official BHU 2026 Regular Round-1 minimum scores →</Link>
            <Link href="/allahabad-cuet-law-historical-scores" className="mr-4 inline-flex min-h-11 items-center font-bold text-navy-700 underline">University of Allahabad CUET BA LL.B. historical cut-off notices →</Link>
            <Link href="/du-cuet-spot-historical-scores" className="mr-4 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Explore separate official DU Spot Round historical scores →</Link>
            <Link href="/du-cuet-round2-historical-scores" className="mr-4 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Explore separate official DU Regular Round II historical scores →</Link>
            <Link href="/cujammu-cuet-historical-scores" className="mr-4 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Central University of Jammu official CUET cut-off notices →</Link>
            <Link href="/rank-evidence" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Back to official rank and score evidence →</Link>
        </div>
    </>;
}
