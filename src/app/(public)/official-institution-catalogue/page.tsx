import { ugcRegistryProgrammeCandidateLink } from '@/lib/ugc-institution-programme-candidates';
import { universityHyderabadRegistryProgrammeHref } from '@/lib/university-hyderabad-programme-review';
import Form from 'next/form';
import { ShieldCheck, ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd,buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';
import {
    UGC_REGISTRY_SOURCE, UGC_REGISTRY_PAGE_SIZE, ugcRegistryStates, ugcRegistryPage,
    ugcRegistryPageHref, ugcRegistryDetailHref, safeUgcListedWebsite, type UgcRegistryQueryInput, type UgcRegistryRecord,
} from '@/lib/ugc-registry-data';

export const metadata = buildMetadata({
    title:'Official UGC institution catalogue | Explore listed colleges and universities',
    description:'Search source-linked UGC institution references by name, state and institution type. Check the exact listed address, management and statutory listing, independently from programme eligibility.',
    path:'/official-institution-catalogue',
});

const path='/official-institution-catalogue';
const breadcrumbs=[{label:'Home',href:'/'},{label:'Colleges',href:'/colleges'},{label:'Official institution catalogue',href:path}];
const issuer='University Grants Commission (UGC)';
const fieldClass='min-h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-navy-500';
const buttonClass='inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2 text-sm font-bold text-navy-700 hover:border-navy-400 focus-visible:ring-2 focus-visible:ring-navy-500';

function Fact({label,value}:{label:string;value:string}){
    return <div className="min-w-0"><dt className="text-xs font-semibold text-ink-soft">{label}</dt><dd className="mt-0.5 break-words text-sm font-medium text-ink">{value||'Not recorded'}</dd></div>;
}
function InstitutionCard({row}:{row:UgcRegistryRecord}){
    const detailHref=ugcRegistryDetailHref(row);
    const programmeHref=universityHyderabadRegistryProgrammeHref(row,UGC_REGISTRY_SOURCE.retrievedOn);
    const sourceProgrammeLink=ugcRegistryProgrammeCandidateLink(row,UGC_REGISTRY_SOURCE.retrievedOn);
    const website=row.kind==='university'?safeUgcListedWebsite(row.websiteListed):null;
    const source=row.kind==='college'?UGC_REGISTRY_SOURCE.sources.collegeTable:UGC_REGISTRY_SOURCE.sources.universityTable;
    return <article className="min-w-0 rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full bg-navy-50 px-3 py-1.5 text-xs font-bold text-navy-700">{row.kind==='college'?'UGC college entry':'UGC university entry'}</span>
            <span className="text-xs font-semibold text-ink-soft">Source listing: {row.status}</span>
        </div>
        <h2 className="mt-3 break-words text-lg font-extrabold leading-tight text-navy-900">{detailHref?<Link href={detailHref} className="hover:underline focus-visible:ring-2 focus-visible:ring-navy-500">{row.name}</Link>:row.name}</h2>
        <p className="mt-1 break-words text-sm font-semibold text-ink-soft">{row.state}{row.kind==='college'&&row.district?' · District: '+row.district:''}</p>
        <p className="mt-2 break-words text-sm leading-relaxed text-ink">{row.address}</p>
        <dl className="mt-4 grid min-w-0 grid-cols-1 gap-3 border-t border-line pt-3 sm:grid-cols-2">
            {row.kind==='college'?<>
                <Fact label="Affiliation as listed" value={row.affiliation}/>
                <Fact label="Management as listed" value={row.management}/>
                <Fact label="Aid as listed" value={row.aid}/>
                <Fact label="Teaching level as listed" value={row.teachingUpTo}/>
                <Fact label="Establishment year as listed" value={/^\d{4}$/.test(row.established)&&Number(row.established)>=1800&&Number(row.established)<=2026?row.established:''}/>
            </>:<>
                <Fact label="University type as listed" value={row.universityType}/>
                <Fact label="Postal PIN as listed" value={/^\d{6}$/.test(row.pincode)?row.pincode:''}/>
            </>}
            <Fact label={row.kind==='college'?'Source table row (snapshot)':'Source registry record ID'} value={row.sourceRow}/>
        </dl>
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-2">
            {detailHref?<Link className={buttonClass} href={detailHref}>View source record <ChevronRight className="h-4 w-4" aria-hidden/></Link>:null}
            {programmeHref?<Link className={buttonClass} href={programmeHref}>10 reviewed historical programme references <ChevronRight className="h-4 w-4" aria-hidden/></Link>:null}
            {sourceProgrammeLink?<Link className={buttonClass} href={sourceProgrammeLink.href}>{sourceProgrammeLink.count} reviewed programme {sourceProgrammeLink.count===1?"reference":"references"} <ChevronRight className="h-4 w-4" aria-hidden/></Link>:null}
            <a className={buttonClass} href={source} target="_blank" rel="noopener noreferrer">Check UGC listing <ArrowUpRight className="h-4 w-4" aria-hidden/></a>
            {website?<a className={buttonClass} href={website} target="_blank" rel="noopener noreferrer">Website listed by UGC <ArrowUpRight className="h-4 w-4" aria-hidden/></a>:<span className="text-xs text-ink-soft">Secure institution website not recorded in this snapshot.</span>}
        </div>
    </article>;
}

export default async function OfficialInstitutionCataloguePage({searchParams}:{searchParams:Promise<UgcRegistryQueryInput>}){
    const result=ugcRegistryPage(await searchParams);
    const {query,total,pages,rows}=result;
    const start=total?(query.page-1)*UGC_REGISTRY_PAGE_SIZE+1:0;
    return <>
        <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs)}/>
        <section className="bg-linear-to-br from-navy-900 via-navy-800 to-navy-600 text-white">
            <div className="shell py-7 md:py-10">
                <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs font-semibold text-navy-50"><Link href="/">Home</Link><span aria-hidden>›</span><Link href="/colleges">Colleges</Link><span aria-hidden>›</span><span aria-current="page">Official institution catalogue</span></nav>
                <p className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-3 py-1.5 text-xs font-bold"><ShieldCheck className="h-4 w-4" aria-hidden/>Issuer-linked listing snapshot</p>
                <h1 className="mt-3 max-w-4xl font-display text-[clamp(1.9rem,4vw,3.3rem)] font-extrabold leading-tight text-white">Explore official higher-education listings</h1>
                <p className="mt-3 max-w-3xl text-sm leading-relaxed text-navy-50 sm:text-base">Find colleges and universities from the University Grants Commission’s public tables. These are source entries, not independently completed Admissionsathi profiles or a guarantee of current eligibility, programme approval, intake or admission.</p>
                <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3">
                    <div><dt className="text-xs text-navy-100">College source entries</dt><dd className="text-2xl font-extrabold">{UGC_REGISTRY_SOURCE.selectedCounts.colleges.toLocaleString('en-IN')}</dd></div>
                    <div><dt className="text-xs text-navy-100">University source entries</dt><dd className="text-2xl font-extrabold">{UGC_REGISTRY_SOURCE.selectedCounts.universities.toLocaleString('en-IN')}</dd></div>
                    <div><dt className="text-xs text-navy-100">Snapshot retrieved</dt><dd className="text-lg font-extrabold">27 Dec 2026</dd></div>
                </dl>
            </div>
        </section>
        <div className="shell min-w-0 space-y-5 py-6 md:py-8">
            <section className="rounded-panel border border-line bg-white p-4 shadow-card sm:p-5" aria-labelledby="filter-title">
                <h2 id="filter-title" className="text-lg font-extrabold text-navy-900">Search the source catalogue</h2>
                <Form action={path} className="mt-3 grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto] lg:items-end">
                    <label className="min-w-0 text-sm font-bold text-ink" htmlFor="ugc-query">Name or location<input className={'mt-1 '+fieldClass} id="ugc-query" name="q" defaultValue={query.q} maxLength={80} type="search" placeholder="College, university or city"/></label>
                    <label className="min-w-0 text-sm font-bold text-ink" htmlFor="ugc-kind">Institution type<select className={'mt-1 '+fieldClass} id="ugc-kind" name="kind" defaultValue={query.kind}><option value="all">All entries</option><option value="college">Colleges</option><option value="university">Universities</option></select></label>
                    <label className="min-w-0 text-sm font-bold text-ink" htmlFor="ugc-state">State / UT<select className={'mt-1 '+fieldClass} id="ugc-state" name="state" defaultValue={query.state}><option value="">All source states</option>{ugcRegistryStates.map(state=><option key={state} value={state}>{state}</option>)}</select></label>
                    <button type="submit" className="min-h-11 rounded-xl bg-navy px-5 py-2.5 text-sm font-bold text-white hover:bg-navy-800 focus-visible:ring-2 focus-visible:ring-navy-500">Search listings</button>
                </Form>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <p className="font-bold text-navy-900" aria-live="polite">{total?('Showing '+start.toLocaleString('en-IN')+'–'+(start+rows.length-1).toLocaleString('en-IN')+' of '+total.toLocaleString('en-IN')+' source entries'):'No source entries match these filters'}</p>
                    {(query.q||query.kind!=='all'||query.state)?<Link href={path} className={buttonClass}>Clear filters</Link>:null}
                </div>
            </section>
            <section aria-label="Institution source entries" className="grid min-w-0 gap-3 lg:grid-cols-2">
                {rows.map(row=><InstitutionCard key={row.sourceId} row={row}/>)}
                {!rows.length?<div className="rounded-panel border border-line bg-white p-6 lg:col-span-2"><h2 className="font-extrabold text-navy-900">Try a broader search</h2><p className="mt-2 text-sm text-ink-soft">Clear the state or institution type, or search using fewer words. This snapshot is not the complete UGC college table.</p><Link href={path} className={'mt-3 '+buttonClass}>Reset search</Link></div>:null}
            </section>
            <nav aria-label="Catalogue pages" className="flex flex-wrap items-center justify-center gap-2">
                {query.page>1?<Link href={ugcRegistryPageHref(query,query.page-1)} className={buttonClass}><ChevronLeft className="h-4 w-4" aria-hidden/> Previous</Link>:null}
                <span className="rounded-xl border border-line bg-white px-4 py-3 text-center text-sm font-bold text-navy-900">Page {query.page} of {pages}</span>
                {query.page<pages?<Link href={ugcRegistryPageHref(query,query.page+1)} className={buttonClass}>Next <ChevronRight className="h-4 w-4" aria-hidden/></Link>:null}
            </nav>
            <section className="rounded-panel border border-line bg-navy-50 p-4 sm:p-5">
                <h2 className="font-extrabold text-navy-900">What these listings do and do not establish</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink">Source: {issuer}. This selected college extract represents {UGC_REGISTRY_SOURCE.selectedCounts.colleges.toLocaleString('en-IN')} rows from a table with {UGC_REGISTRY_SOURCE.observedSourceCounts.colleges.toLocaleString('en-IN')} observed rows; the university extract retains {UGC_REGISTRY_SOURCE.selectedCounts.universities.toLocaleString('en-IN')} observed source records. A UGC table listing under the printed section designation is not proof that a particular programme, campus, admission cycle or mode is currently approved. Source records can include earlier names or overlapping institutions. College row numbers are snapshot positions, not regulator-issued identity codes. No fees, placement, ratings, media, course links or exam eligibility have been inferred.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                    <a className={buttonClass} href={UGC_REGISTRY_SOURCE.sources.collegeTable} target="_blank" rel="noopener noreferrer">Full UGC college table <ArrowUpRight className="h-4 w-4" aria-hidden/></a>
                    <a className={buttonClass} href={UGC_REGISTRY_SOURCE.sources.universityTable} target="_blank" rel="noopener noreferrer">UGC university table (View All) <ArrowUpRight className="h-4 w-4" aria-hidden/></a>
                    <Link href="/institution-verification" className={buttonClass}>Check other official authorities</Link>
                </div>
            </section>
        </div>
    </>;
}
