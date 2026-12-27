import { PageHeader } from '@/components/shared/page-header';
import { SafeLink } from '@/components/shared/safe-link';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { buildMetadata } from '@/lib/seo/metadata';
import { getIgnouPgDiplomaPage, ignouPgDiplomaCatalogueInfo, ignouPgDiplomaPageHref, IGNOU_PG_DIPLOMA_ROUTE } from '@/lib/ignou-pg-diploma-catalogue';

export const metadata=buildMetadata({
    title:'IGNOU official distance postgraduate diploma catalogue | January 2027',
    description:'Browse selected IGNOU postgraduate diploma programme source records with exact codes, study mode, minimum and maximum duration and published entry conditions.',
    path:IGNOU_PG_DIPLOMA_ROUTE,
});
const sourceClass='inline-flex min-h-11 max-w-full items-center break-words text-xs font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2';
export default async function IgnouPgDiplomasPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const data=getIgnouPgDiplomaPage((await searchParams).page);
    const info=ignouPgDiplomaCatalogueInfo;
    return <>
        <PageHeader variant="directory" eyebrow="Official university postgraduate diploma references" title="IGNOU distance postgraduate diploma catalogue"
            description={info.academicCycle+' · 39 reviewed programme codes with official prospectus and ODL catalogue evidence.'}
            breadcrumbs={[{label:'Home',href:'/'},{label:'Courses',href:'/courses'},{label:'Official prospectus details',href:'/official-distance-programme-prospectus'},{label:'IGNOU postgraduate diplomas',href:IGNOU_PG_DIPLOMA_ROUTE}]}/>
        <div className="shell space-y-5 py-6">
            <section aria-labelledby="scope" className="rounded-2xl border border-line bg-white p-4 sm:p-5">
                <h2 id="scope" className="font-extrabold text-ink">What this source covers</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">These are selected postgraduate diploma programme references from the January 2027 IGNOU Common Prospectus, with exact programme codes independently matched against the university’s Open and Distance Learning (ODL) catalogue. These are not canonical course records, additional UGC-DEB recognition records, admissions decisions or proof of current availability, professional recognition or active enrolment. The published minimum and maximum are different completion limits, not different awards. A postgraduate diploma is not a master’s degree.</p>
                <p className="mt-2 text-sm text-ink-soft">Reviewed <time dateTime={info.reviewedOn}>{info.reviewedOn}</time>. Individual admission conditions and availability may change. Verify official source before applying.</p>
                <div className="flex flex-wrap gap-x-4">
                    <SafeLink href={info.prospectusUrl} className={sourceClass}>Official January 2027 prospectus</SafeLink>
                    <SafeLink href={info.odlCatalogueUrl} className={sourceClass}>Official ODL programme catalogue</SafeLink>
                    <Link href="/official-distance-programme-prospectus" className={sourceClass}>Other institution prospectus details</Link>
                    <Link href="/official-distance-programme-prospectus/ignou-certificates" className={sourceClass}>IGNOU certificate references</Link>
                </div>
            </section>
            <section aria-labelledby="programme-list">
                <h2 id="programme-list" className="text-lg font-extrabold text-ink">Reviewed postgraduate diploma references</h2>
                <p className="mt-1 text-sm text-ink-soft">Showing {data.first}–{data.last} of {data.total} source records</p>
                <ul className="mt-3 grid min-w-0 gap-3 md:grid-cols-2">
                    {data.records.map(p=><li key={p.code} className="min-w-0 rounded-xl border border-line bg-white p-4">
                        <div className="flex flex-wrap gap-2 text-xs font-semibold text-navy-700">
                            <span>{p.award} · ODL</span><span className="rounded bg-muted px-2 py-0.5">{p.code}</span>
                        </div>
                        <h3 className="mt-2 break-words font-extrabold text-ink">{p.title}</h3>
                        <p className="mt-1 text-sm leading-relaxed text-ink-soft">Minimum {p.minimumMonths/12} year · Maximum {p.maximumMonths/12} years</p>
                        <dl className="mt-3 space-y-2 text-sm">
                            <div><dt className="font-bold text-ink">Published entry conditions (summary)</dt><dd className="break-words text-ink-soft">{p.eligibilitySummary}</dd></div>
                            <div><dt className="font-bold text-ink">Instruction medium</dt><dd className="break-words text-ink-soft">{p.medium}</dd></div>
                            <div><dt className="font-bold text-ink">Named prospectus sessions</dt><dd className="text-ink-soft">{p.prospectusSessions.join(' and ')} (not a current intake guarantee)</dd></div>
                        </dl>
                        <div className="mt-2 flex flex-wrap gap-x-3">
                            {p.pdfPages.map(page=><SafeLink key={page} href={info.prospectusUrl+'#page='+page} className={sourceClass}>PDF p{page}, row {p.sourceSerial}</SafeLink>)}
                            <SafeLink href={info.odlCatalogueUrl} className={sourceClass}>ODL catalogue (code {p.code})</SafeLink>
                        </div>
                    </li>)}
                </ul>
                <nav aria-label="Postgraduate diploma catalogue pages" className="mt-5 flex flex-wrap items-center gap-2">
                    {Array.from({length:data.pageCount},(_,i)=>i+1).map(page=><Link key={page} href={ignouPgDiplomaPageHref(page)} aria-current={data.page===page?'page':undefined}
                        className={'inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 '+(data.page===page?'border-navy-700 bg-navy-50 text-navy-900':'border-line bg-white text-ink')}>
                            <span className="sr-only">Page </span>{page}
                        </Link>)}
                </nav>
            </section>
        </div>
    </>;
}
