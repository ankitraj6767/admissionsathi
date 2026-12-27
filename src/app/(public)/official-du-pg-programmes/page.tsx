import {PageHeader} from '@/components/shared/page-header';
import {SafeLink} from '@/components/shared/safe-link';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {getDuPgProgrammePage,duPgProgrammeInfo,duPgProgrammePageHref,DU_PG_PROGRAMME_ROUTE} from '@/lib/du-pg-programme-catalogue';

export const metadata=buildMetadata({
    title:'Delhi University postgraduate programme source catalogue | Historical 2026–27',
    description:'Explore selected original University of Delhi 2026–27 two-year M.A. programme titles, historical CUET-PG papers and programme-specific eligibility routes.',
    path:DU_PG_PROGRAMME_ROUTE,
});
const sourceClass='inline-flex min-h-11 max-w-full items-center break-words text-xs font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2';
export default async function DuPgProgrammesPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const data=getDuPgProgrammePage((await searchParams).page), info=duPgProgrammeInfo;
    return <>
        <PageHeader variant="directory" eyebrow="Official historical university programme evidence" title="Delhi University postgraduate programme catalogue"
            description="2026–27 original two-year PG bulletin · 35 selected M.A. programme titles across Arts and Social Science."
            breadcrumbs={[{label:'Home',href:'/'},{label:'Courses',href:'/courses'},{label:'DU PG programme catalogue',href:DU_PG_PROGRAMME_ROUTE}]}/>
        <div className="shell space-y-5 py-6">
            <section aria-labelledby="scope" className="rounded-2xl border border-line bg-white p-4 sm:p-5">
                <h2 id="scope" className="font-extrabold text-ink">What this historical source covers</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">The original University of Delhi Two-Year Postgraduate Bulletin of Information for 2026–27 lists these distinct M.A. programme titles under Arts and Social Science and specifies CUET-PG test papers. The paper code is not an institutional programme code. Different degrees can share the same paper, and no separate institution programme code is stated in the reviewed tables. The two-year duration is taken from the issuer programme list.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">C1 and C2 are published programme-specific eligibility pathways, not reservation categories. For C2, the 2026 bulletin considers Delhi University students according to the programme requirements. The bulletin also states minimum aggregate marks of 50% for UR/OBC-NCL/EWS and 45% for SC/ST/PwBD, subject to applicable regulatory-body requirements. Review the precise qualification, credit, category and other conditions in the official table rather than infer eligibility from a short summary.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">These are historical source references, not canonical course records, current 2027 eligibility, guaranteed admission or verified current availability. The 2026 process included CUET-PG and a separate DU CSAS application; SOL and foreign-national routes are separate. No campus offering, seat count, fee or programme delivery mode is inferred, and this original bulletin may have been amended later.</p>
                <div className="flex flex-wrap gap-x-4">
                    <SafeLink href={info.prospectusUrl} className={sourceClass}>Official original 2026–27 bulletin</SafeLink>
                    <SafeLink href={info.prospectusUrl+'#page=12'} className={sourceClass}>Historical admission and C2 guidance, PDF p12</SafeLink>
                    <SafeLink href={info.prospectusUrl+'#page=18'} className={sourceClass}>Historical minimum eligibility, PDF p18</SafeLink>
                    <SafeLink href={info.admissionsUrl} className={sourceClass}>Check current DU admission information</SafeLink>
                </div>
            </section>
            <section aria-labelledby="programme-list">
                <h2 id="programme-list" className="text-lg font-extrabold text-ink">Reviewed postgraduate programme references</h2>
                <p className="mt-1 text-sm text-ink-soft">Showing {data.first}–{data.last} of {data.total} source records</p>
                <ul className="mt-3 grid min-w-0 gap-3 md:grid-cols-2">
                    {data.records.map(p=><li key={p.id} className="min-w-0 rounded-xl border border-line bg-white p-4">
                        <span className="text-xs font-semibold text-navy-700">{p.level} · {p.faculty}</span>
                        <h3 className="mt-2 break-words font-extrabold text-ink">{p.title}</h3>
                        <dl className="mt-3 space-y-2 text-sm">
                            <div><dt className="font-bold text-ink">Published duration</dt><dd className="text-ink-soft">{p.durationYears} years</dd></div>
                            <div><dt className="font-bold text-ink">Historical NTA CUET-PG paper code</dt><dd className="break-words text-ink-soft">{p.cuetPgPaperCode}</dd></div>
                            <div><dt className="font-bold text-ink">Institution programme code</dt><dd className="text-ink-soft">Not stated in reviewed table</dd></div>
                            <div><dt className="font-bold text-ink">Delivery mode</dt><dd className="text-ink-soft">Not verified from programme reference</dd></div>
                            <div><dt className="font-bold text-ink">Historical C1 eligibility summary</dt><dd className="break-words text-ink-soft">{p.programmeSpecificEligibility.C1}</dd></div>
                            <div><dt className="font-bold text-ink">Historical C2 eligibility summary</dt><dd className="break-words text-ink-soft">{p.programmeSpecificEligibility.C2??'Not listed for this programme in the reviewed table'}</dd></div>
                        </dl>
                        <div className="mt-2 flex flex-wrap gap-x-3">
                            <SafeLink href={info.prospectusUrl+'#page='+p.durationPage} className={sourceClass}>Two-year programme list, PDF p{p.durationPage}</SafeLink>
                            {p.eligibilityPages.map(page=><SafeLink key={page} href={info.prospectusUrl+'#page='+page} className={sourceClass}>Eligibility and paper table, PDF p{page}</SafeLink>)}
                        </div>
                    </li>)}
                </ul>
                <nav aria-label="DU programme catalogue pages" className="mt-5 flex flex-wrap items-center gap-2">
                    {Array.from({length:data.pageCount},(_,i)=>i+1).map(page=><Link key={page} href={duPgProgrammePageHref(page)} aria-current={data.page===page?'page':undefined}
                        className={'inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 '+(data.page===page?'border-navy-700 bg-navy-50 text-navy-900':'border-line bg-white text-ink')}>
                        <span className="sr-only">Page </span>{page}
                    </Link>)}
                </nav>
            </section>
        </div>
    </>;
}
