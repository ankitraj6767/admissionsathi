import {PageHeader} from '@/components/shared/page-header';
import {SafeLink} from '@/components/shared/safe-link';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {getJnuPgProgrammePage,jnuPgCatalogueInfo,jnuPgPageHref,JNU_PG_PROGRAMME_ROUTE} from '@/lib/jnu-pg-programme-catalogue';

export const metadata=buildMetadata({
    title:'JNU postgraduate programme source catalogue | Historical 2026–27',
    description:'Explore selected official Jawaharlal Nehru University historical postgraduate subject codes, published durations and CUET-PG test-paper mappings.',
    path:JNU_PG_PROGRAMME_ROUTE,
});
const sourceClass='inline-flex min-h-11 max-w-full items-center break-words text-xs font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2';
export default async function JnuPgProgrammesPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const data=getJnuPgProgrammePage((await searchParams).page),info=jnuPgCatalogueInfo;
    return <>
        <PageHeader variant="directory" eyebrow="Official historical university programme evidence" title="JNU postgraduate programme catalogue"
            description="2026–27 historical e-prospectus · 42 selected distinct institution subject codes across JNU schools and centres."
            breadcrumbs={[{label:'Home',href:'/'},{label:'Courses',href:'/courses'},{label:'JNU PG programme catalogue',href:JNU_PG_PROGRAMME_ROUTE}]}/>
        <div className="shell space-y-5 py-6">
            <section aria-labelledby="scope" className="rounded-2xl border border-line bg-white p-4 sm:p-5">
                <h2 id="scope" className="font-extrabold text-ink">What this historical source covers</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">JNU’s 2026–27 e-prospectus distinguishes institutional subject codes and their numbers from NTA CUET-PG test-paper codes. Some programmes accept multiple papers; these are alternatives under one institution code, not separate programmes. Duration is shown in years or semesters only where stated by the issuer. Two curriculum references are separately dated and linked; neither curriculum page establishes current admission eligibility. One source code appears with no numeric counterpart. No number is invented. One-year M.Sc. (Research) degrees have distinct award names, requirements and codes; exit-only PG diplomas and other same-award alternative pathways are not counted separately in this selection. The separately admitted Big Data Analytics postgraduate diploma and Urdu Mass Media ADOP have their own published admission codes.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">These are historical source references, not canonical course records, a prediction, current 2027 eligibility or verified current availability. This selection only covers reviewed CUET-PG programmes. The issuer describes separate GAT-B, CAT and CCMT routes for other programmes; those are not interchangeable. Programme delivery mode and campus, fee or seat facts are not inferred.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">The historical Language School table also restricts applicants who have previously pursued B.A. (Hons.) or M.A. language programmes in two or more centres of the school. Review the exact published conditions, test-paper choice and the issuer’s latest admission notice.</p>
                <div className="flex flex-wrap gap-x-4">
                    <SafeLink href={info.prospectusUrl} className={sourceClass}>Official 2026–27 e-prospectus</SafeLink>
                    <SafeLink href={info.prospectusUrl+'#page=2'} className={sourceClass}>Historical admission routes, PDF p2</SafeLink>
                    <SafeLink href={info.prospectusUrl+'#page=15'} className={sourceClass}>Language School conditions, PDF p15</SafeLink>
                    <SafeLink href={info.admissionsUrl} className={sourceClass}>Check current JNU admission information</SafeLink>
                </div>
            </section>
            <section aria-labelledby="programme-list">
                <h2 id="programme-list" className="text-lg font-extrabold text-ink">Reviewed postgraduate programme references</h2>
                <p className="mt-1 text-sm text-ink-soft">Showing {data.first}–{data.last} of {data.total} source records</p>
                <ul className="mt-3 grid min-w-0 gap-3 md:grid-cols-2">
                    {data.records.map(p=><li key={p.code} className="min-w-0 rounded-xl border border-line bg-white p-4">
                        <div className="flex flex-wrap gap-2 text-xs font-semibold text-navy-700">
                            <span>{p.level}</span><span className="rounded bg-muted px-2 py-0.5">JNU {p.code}{p.codeNumber!==null?' ('+p.codeNumber+')':' · numeric code not listed'}</span>
                        </div>
                        <h3 className="mt-2 break-words font-extrabold text-ink">{p.title}</h3>
                        <p className="mt-1 text-sm leading-relaxed text-ink-soft">{p.school}{p.centre&&' · '+p.centre}</p>
                        <dl className="mt-3 space-y-2 text-sm">
                            <div><dt className="font-bold text-ink">Published duration</dt><dd className="text-ink-soft">{p.durationYears!==null? p.durationYears+' '+(p.durationYears===1?'year':'years'):''}{p.durationYears!==null&&p.durationSemesters!==null?' · ':''}{p.durationSemesters!==null?p.durationSemesters+' semesters':''}</dd></div>
                            <div><dt className="font-bold text-ink">Historical NTA CUET-PG paper {p.cuetPgPaperCodes.length>1?'options':'code'}</dt><dd className="break-words text-ink-soft">{p.cuetPgPaperCodes.join(' / ')}</dd></div>
                            {'historicalSchedule' in p&&p.historicalSchedule&&<div><dt className="font-bold text-ink">Historical study schedule</dt><dd className="text-ink-soft">{p.historicalSchedule}</dd></div>}
                            <div><dt className="font-bold text-ink">Delivery mode</dt><dd className="text-ink-soft">Not verified for this programme reference</dd></div>
                            <div><dt className="font-bold text-ink">Historical eligibility summary</dt><dd className="break-words text-ink-soft">{p.eligibilityReference}</dd></div>
                        </dl>
                        <div className="mt-2 flex flex-wrap gap-x-3">
                            <SafeLink href={info.prospectusUrl+'#page='+p.tablePage} className={sourceClass}>Subject code and eligibility, PDF p{p.tablePage}</SafeLink>
                            {p.durationPage!==null&&p.durationPage!==p.tablePage&&<SafeLink href={info.prospectusUrl+'#page='+p.durationPage} className={sourceClass}>Duration source, PDF p{p.durationPage}</SafeLink>}
                            {'durationSource' in p&&p.durationSource&&<SafeLink href={p.durationSource.url} className={sourceClass}>Duration curriculum: {p.durationSource.label} · updated {p.durationSource.lastUpdated}</SafeLink>}
                        </div>
                    </li>)}
                </ul>
                <nav aria-label="JNU programme catalogue pages" className="mt-5 flex flex-wrap items-center gap-2">
                    {Array.from({length:data.pageCount},(_,i)=>i+1).map(page=><Link key={page} href={jnuPgPageHref(page)} aria-current={data.page===page?'page':undefined}
                        className={'inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 '+(data.page===page?'border-navy-700 bg-navy-50 text-navy-900':'border-line bg-white text-ink')}>
                        <span className="sr-only">Page </span>{page}
                    </Link>)}
                </nav>
            </section>
        </div>
    </>;
}
