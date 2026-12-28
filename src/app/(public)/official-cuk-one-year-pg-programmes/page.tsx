import {PageHeader} from '@/components/shared/page-header';
import {SafeLink} from '@/components/shared/safe-link';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {getCukOneYearPgPage,cukOneYearPgInfo,cukOneYearPgPageHref,CUK_ONE_YEAR_PG_ROUTE} from '@/lib/cuk-one-year-pg-programme-catalogue';

export const metadata=buildMetadata({
    title:'Central University of Karnataka one-year postgraduate programme evidence | Historical 2026–27',
    description:'Explore selected Central University of Karnataka historical one-year programme references and their published qualifying exam.',
    path:CUK_ONE_YEAR_PG_ROUTE,
});
const sourceClass='inline-flex min-h-11 max-w-full items-center break-words text-xs font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2';
export default async function CukOneYearPgProgrammesPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const data=getCukOneYearPgPage((await searchParams).page),info=cukOneYearPgInfo;
    return <>
        <PageHeader variant="directory" eyebrow="Official historical university programme evidence" title="Central University of Karnataka one-year PG programme catalogue"
            description="2026–27 historical admission instructions · 14 selected distinct printed programme references."
            breadcrumbs={[{label:'Home',href:'/'},{label:'Courses',href:'/courses'},{label:'CUK one-year programme catalogue',href:CUK_ONE_YEAR_PG_ROUTE}]}/>
        <div className="shell space-y-5 py-6">
            <section aria-labelledby="scope" className="rounded-2xl border border-line bg-white p-4 sm:p-5">
                <h2 id="scope" className="font-extrabold text-ink">What this historical source covers</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">The Central University of Karnataka admission instructions dated 21 May 2026 separately list 15 one-year postgraduate references on PDF pp2–3. This selection retains 14 whose printed award labels are explicit. Geography row 5 lacks a degree label and is therefore withheld; the separate general programme table on pp1–2 has no duration heading and is not treated as a two-year list. Row numbers are source coordinates, not programme codes.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">Each selected row specifies CUET (PG)-2026 as its qualifying examination. The source requires registration through the university admission portal and refers readers to the prospectus for programme-specific eligibility. This is registration-route evidence only, not proof of eligibility, selection, or admission. Its general GATE provision concerns appropriate selected programmes; no GATE route is inferred for these rows.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">These are historical source references, not canonical course records, current 2027 eligibility, a prediction or verified current admission availability. Programme-specific eligibility, CUET paper codes, semester structure, study mode, fees, and campus availability are not established from the reviewed notice. Check the current issuer guidance before applying.</p>
                <div className="flex flex-wrap gap-x-4">
                    <SafeLink href={info.noticeUrl} className={sourceClass}>Official signed five-page admission instructions</SafeLink>
                    <SafeLink href={info.noticeUrl+'#page=2'} className={sourceClass}>One-year table, PDF p2</SafeLink>
                    <SafeLink href={info.noticeUrl+'#page=3'} className={sourceClass}>One-year continuation and registration, PDF p3</SafeLink>
                    <SafeLink href={info.admissionsUrl} className={sourceClass}>Official postgraduate admission information</SafeLink>
                </div>
            </section>
            <section aria-labelledby="programme-list">
                <h2 id="programme-list" className="text-lg font-extrabold text-ink">Reviewed one-year postgraduate references</h2>
                <p className="mt-1 text-sm text-ink-soft">Showing {data.first}–{data.last} of {data.total} source records</p>
                <ul className="mt-3 grid min-w-0 gap-3 md:grid-cols-2">
                    {data.records.map(p=><li key={p.id} className="min-w-0 rounded-xl border border-line bg-white p-4">
                        <span className="text-xs font-semibold text-navy-700">Postgraduate · PDF p{p.sourcePage}, table row {p.sourceRow}</span>
                        <h3 className="mt-2 break-words font-extrabold text-ink">{p.sourceLabel}</h3>
                        <dl className="mt-3 space-y-2 text-sm">
                            <div><dt className="font-bold text-ink">Published duration</dt><dd className="text-ink-soft">{p.durationYears} year</dd></div>
                            <div><dt className="font-bold text-ink">Historical qualifying examination</dt><dd className="text-ink-soft">{p.qualifyingExam}</dd></div>
                            <div><dt className="font-bold text-ink">Programme-specific eligibility and paper code</dt><dd className="text-ink-soft">Not established from this registration notice</dd></div>
                        </dl>
                        <div className="mt-2 flex flex-wrap gap-x-3">
                            <SafeLink href={info.noticeUrl+'#page='+p.sourcePage} className={sourceClass}>Official one-year programme reference, PDF p{p.sourcePage}</SafeLink>
                        </div>
                    </li>)}
                </ul>
                <nav aria-label="Central University of Karnataka programme catalogue pages" className="mt-5 flex flex-wrap items-center gap-2">
                    {Array.from({length:data.pageCount},(_,i)=>i+1).map(page=><Link key={page} href={cukOneYearPgPageHref(page)} aria-current={data.page===page?'page':undefined}
                        className={'inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 '+(data.page===page?'border-navy-700 bg-navy-50 text-navy-900':'border-line bg-white text-ink')}>
                        <span className="sr-only">Page </span>{page}
                    </Link>)}
                </nav>
            </section>
        </div>
    </>;
}
