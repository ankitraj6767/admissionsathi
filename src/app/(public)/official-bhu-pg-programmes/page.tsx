import { PageHeader } from '@/components/shared/page-header';
import { SafeLink } from '@/components/shared/safe-link';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { buildMetadata } from '@/lib/seo/metadata';
import { getBhuPgProgrammePage, bhuPgCatalogueInfo, bhuPgPageHref, BHU_PG_PROGRAMME_ROUTE } from '@/lib/bhu-pg-programme-catalogue';

export const metadata=buildMetadata({
    title:'BHU postgraduate programme source catalogue | Historical 2026–27',
    description:'Explore selected official Banaras Hindu University postgraduate programme codes, published durations and historical CUET-PG test-paper mappings.',
    path:BHU_PG_PROGRAMME_ROUTE,
});
const sourceClass='inline-flex min-h-11 max-w-full items-center break-words text-xs font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2';
export default async function BhuPgProgrammesPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const data=getBhuPgProgrammePage((await searchParams).page);
    const info=bhuPgCatalogueInfo;
    return <>
        <PageHeader variant="directory" eyebrow="Official historical university programme evidence" title="BHU postgraduate programme catalogue"
            description="2026–27 historical bulletin · 115 reviewed programme codes across selected Science, Agriculture, Arts, Commerce, Education, Management, Medical Sciences, Performing Arts, Social Sciences, Visual Arts, Vocational and Acharya sections."
            breadcrumbs={[{label:'Home',href:'/'},{label:'Courses',href:'/courses'},{label:'BHU PG programme catalogue',href:BHU_PG_PROGRAMME_ROUTE}]}/>
        <div className="shell space-y-5 py-6">
            <section aria-labelledby="scope" className="rounded-2xl border border-line bg-white p-4 sm:p-5">
                <h2 id="scope" className="font-extrabold text-ink">What this historical source covers</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">The 2026–27 BHU postgraduate admission bulletin names these programmes, durations, institutional programme codes and NTA CUET-PG test-paper codes. The bulletin contains regular-student admission guidance, but programme-level delivery modes are not stated in the reviewed rows. General, Special, Professional, Special Fee and Vocational are the issuer’s programme types, not delivery modes. Multiple degree alternatives under one code are kept as one source record; campus, seat-category, fee and placement facts are not inferred.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">Not canonical course records, current 2027 eligibility, a prediction or a claim of current admission availability. For regular Indian applicants, the historical bulletin describes programme-specific CUET-PG papers and BHU’s separate CAP-PG process. The foreign-student route is separate and the 2026 bulletin states foreign nationals are exempt from CUET-PG. Confirm the current edition, specific entry conditions and location/preference table before applying.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">Acharya award names and Shastri entry pathways are shown as the 2026–27 issuer published them; no equivalence to another degree is inferred. One Puranetihas programme code is withheld because its published NEP and non-NEP subject clauses name different disciplines. Verify the issuer’s clarification rather than infer eligibility.</p>
                <div className="flex flex-wrap gap-x-4">
                    <SafeLink href={info.prospectusUrl} className={sourceClass}>Official 2026–27 bulletin</SafeLink>
                    <SafeLink href={info.prospectusUrl+'#page=15'} className={sourceClass}>Historical admission instructions, PDF p15</SafeLink>
                    <SafeLink href={info.prospectusUrl+'#page=104'} className={sourceClass}>Puranetihas source, PDF p104</SafeLink>
                    <SafeLink href={info.prospectusUrl+'#page=105'} className={sourceClass}>Puranetihas continuation, PDF p105</SafeLink>
                    <SafeLink href={info.admissionsUrl} className={sourceClass}>Check current BHU admission information</SafeLink>
                </div>
            </section>
            <section aria-labelledby="programme-list">
                <h2 id="programme-list" className="text-lg font-extrabold text-ink">Reviewed postgraduate programme references</h2>
                <p className="mt-1 text-sm text-ink-soft">Showing {data.first}–{data.last} of {data.total} source records</p>
                <ul className="mt-3 grid min-w-0 gap-3 md:grid-cols-2">
                    {data.records.map(p=><li key={p.code} className="min-w-0 rounded-xl border border-line bg-white p-4">
                        <div className="flex flex-wrap gap-2 text-xs font-semibold text-navy-700">
                            <span>{p.level} · {p.programmeType}</span><span className="rounded bg-muted px-2 py-0.5">BHU {p.code}</span>
                        </div>
                        <h3 className="mt-2 break-words font-extrabold text-ink">{p.title}</h3>
                        <p className="mt-1 text-sm leading-relaxed text-ink-soft">{p.department} · {p.durationYears} years ({p.durationSemesters} semesters)</p>
                        <dl className="mt-3 space-y-2 text-sm">
                            <div><dt className="font-bold text-ink">Historical NTA CUET-PG paper code{p.cuetPgPaperCodes.length>1?'s':''}</dt><dd className="break-words text-ink-soft">{p.cuetPgPaperCodes.join(' / ')}</dd></div>
                            <div><dt className="font-bold text-ink">Delivery mode</dt><dd className="text-ink-soft">Not verified from programme row</dd></div>
                            <div><dt className="font-bold text-ink">Published eligibility</dt><dd className="break-words text-ink-soft">{p.eligibilityReference}</dd></div>
                            {p.additionalSelection&&<div><dt className="font-bold text-ink">Additional historical selection</dt><dd className="text-ink-soft">{p.additionalSelection}</dd></div>}
                        </dl>
                        <p className="mt-2 text-xs text-ink-soft">Historical source section {p.section}; check preference/location table for specific campus or college choices.</p>
                        <div className="flex flex-wrap gap-x-3">
                            {p.pdfPages.map(page=><SafeLink key={page} href={info.prospectusUrl+'#page='+page} className={sourceClass}>Bulletin PDF p{page}</SafeLink>)}
                        </div>
                    </li>)}
                </ul>
                <nav aria-label="BHU programme catalogue pages" className="mt-5 flex flex-wrap items-center gap-2">
                    {Array.from({length:data.pageCount},(_,i)=>i+1).map(page=><Link key={page} href={bhuPgPageHref(page)} aria-current={data.page===page?'page':undefined}
                        className={'inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 '+(data.page===page?'border-navy-700 bg-navy-50 text-navy-900':'border-line bg-white text-ink')}>
                            <span className="sr-only">Page </span>{page}
                        </Link>)}
                </nav>
            </section>
        </div>
    </>;
}
