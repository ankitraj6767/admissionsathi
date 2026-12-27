import { UgcRegistryIdentityEvidence } from '@/components/colleges/ugc-registry-identity-evidence';
import { UgcRegistryProgrammeCandidates } from '@/components/colleges/ugc-registry-programme-candidates';
import { UniversityHyderabadRegistryProgrammeReview } from '@/components/colleges/university-hyderabad-programme-review';
import { notFound } from 'next/navigation';
import { ArrowUpRight, ChevronLeft, ShieldCheck } from 'lucide-react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { buildMetadata } from '@/lib/seo/metadata';
import { UGC_REGISTRY_SOURCE, getUgcRegistrySourceRecord, safeUgcListedWebsite, ugcRegistryDetailHref } from '@/lib/ugc-registry-data';

// One on-demand route for all snapshot records. No static-param generation,
// database reads, remote fetch, or client delivery of the registry dataset.
export const dynamic = 'force-dynamic';

type Props = {params: Promise<{kind:string;sourceId:string}>};
const root = '/official-institution-catalogue';
const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 py-2 text-sm font-bold text-navy-700 hover:border-navy-400 focus-visible:ring-2 focus-visible:ring-navy-500';

const missingSections = [
    ['Courses and fees','Individual programme names, awarded qualification, recent fee schedules and fee basis.'],
    ['Admissions','Current application dates, admissions steps, eligibility and seat intake.'],
    ['Cut-offs','Programme, year, category and counselling-round cut-offs.'],
    ['Placements','Exact graduating cohort outcomes and annual salary disclosures.'],
    ['Facilities','Official campus facilities, accommodation and accessibility disclosures.'],
    ['Scholarships','Published scheme terms, awards, eligibility and application deadlines.'],
    ['Gallery','Rights-cleared campus photographs and institution-authorized media references.'],
    ['Reviews','Actual student-submitted reviews and ratings.'],
] as const;

async function resolve({params}:Props) {
    const {kind,sourceId}=await params;
    const row=getUgcRegistrySourceRecord(kind,sourceId);
    if(!row) notFound();
    return row;
}

export async function generateMetadata(props:Props) {
    const row=await resolve(props);
    return buildMetadata({
        title:row.name+' | UGC source record',
        description:'UGC source listing for '+row.name+'. This is a source reference, not a completed college profile or current programme approval.',
        path:ugcRegistryDetailHref(row) ?? root,
        noIndex:true,
    });
}

function Field({label,value}:{label:string;value:string}) {
    return <div className="min-w-0"><dt className="text-xs font-semibold text-ink-soft">{label}</dt><dd className="mt-1 break-words text-sm font-semibold leading-relaxed text-ink">{value||'Not recorded in this listing'}</dd></div>;
}

export default async function SourceInstitutionPage(props:Props) {
    const row=await resolve(props);
    const source=row.kind==='college'?UGC_REGISTRY_SOURCE.sources.collegeTable:UGC_REGISTRY_SOURCE.sources.universityTable;
    const website=row.kind==='university'?safeUgcListedWebsite(row.websiteListed):null;
    return <>
        <section className="bg-linear-to-br from-navy-900 via-navy-800 to-navy-600 text-white">
            <div className="shell min-w-0 py-7 md:py-10">
                <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs font-semibold text-navy-50">
                    <Link href="/">Home</Link><span aria-hidden>›</span><Link href={root}>Official institution catalogue</Link><span aria-hidden>›</span><span aria-current="page">Source record</span>
                </nav>
                <span className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-3 py-1.5 text-xs font-bold"><ShieldCheck className="h-4 w-4" aria-hidden/>UGC {row.kind} listing</span>
                <h1 className="mt-3 max-w-4xl break-words font-display text-[clamp(1.65rem,4vw,3rem)] font-extrabold leading-tight text-white">{row.name}</h1>
                <p className="mt-2 break-words text-sm font-semibold text-navy-50">{row.state}{row.kind==='college'&&row.district?' · District: '+row.district:''}</p>
                <p className="mt-3 max-w-3xl text-sm leading-relaxed text-navy-50">Reference from the University Grants Commission listing retrieved {UGC_REGISTRY_SOURCE.retrievedOn}. This is not an independently completed Admissionsathi college profile.</p>
            </div>
        </section>
        <div className="shell min-w-0 space-y-5 py-6 md:py-8">
            <section className="min-w-0 rounded-panel border border-line bg-white p-4 shadow-card sm:p-6" aria-labelledby="overview-title">
                <h2 id="overview-title" className="text-xl font-extrabold text-navy-900">Source overview</h2>
                <p className="mt-2 text-sm text-ink-soft">Fields below are as recorded by UGC, without inferred approvals or programme relationships.</p>
                <dl className="mt-5 grid min-w-0 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    <Field label="Institution name as listed" value={row.name}/>
                    <Field label="State / UT as listed" value={row.state}/>
                    <Field label="Source listing designation" value={row.status}/>
                    <div className="sm:col-span-2 lg:col-span-3 min-w-0"><Field label="Address as listed" value={row.address}/></div>
                    {row.kind==='college'?<>
                        <Field label="District as listed" value={row.district}/>
                        <Field label="Affiliation as listed" value={row.affiliation}/>
                        <Field label="Management as listed" value={row.management}/>
                        <Field label="Aid as listed" value={row.aid}/>
                        <Field label="Teaching level as listed" value={row.teachingUpTo}/>
                        <Field label="Establishment field as listed" value={row.established}/>
                    </>:<>
                        <Field label="University type as listed" value={row.universityType}/>
                        <Field label="Postal PIN field as listed" value={row.pincode}/>
                        <div className="min-w-0"><dt className="text-xs font-semibold text-ink-soft">Institution website</dt><dd className="mt-1 text-sm leading-relaxed">{website?<a href={website} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 break-all font-semibold text-navy-700 underline focus-visible:ring-2 focus-visible:ring-navy-500">{website}<ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden/></a>:'No secure HTTPS link recorded in this snapshot.'}</dd></div>
                    </>}
                    <Field label={row.kind==='college'?'Source table row (snapshot position)':'Source registry record ID'} value={row.sourceRow}/>
                    <Field label="Snapshot retrieved" value={UGC_REGISTRY_SOURCE.retrievedOn}/>
                </dl>
                <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
                    <a href={source} target="_blank" rel="noopener noreferrer" className={button}>Check UGC listing <ArrowUpRight className="h-4 w-4" aria-hidden/></a>
                    <Link href="/institution-verification" className={button}>Check other official authorities</Link>
                </div>
            </section>
            <UgcRegistryIdentityEvidence row={row} retrievedOn={UGC_REGISTRY_SOURCE.retrievedOn} />
            <UniversityHyderabadRegistryProgrammeReview row={row} retrievedOn={UGC_REGISTRY_SOURCE.retrievedOn} />
            <UgcRegistryProgrammeCandidates row={row} retrievedOn={UGC_REGISTRY_SOURCE.retrievedOn} />
            <section className="min-w-0 rounded-panel border border-line bg-navy-50 p-4 sm:p-6" aria-labelledby="coverage-title">
                <h2 id="coverage-title" className="text-xl font-extrabold text-navy-900">Evidence not included in this source record</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink">The listing does not supply the following detail. This does not establish that these programmes, services or opportunities are absent at the institution. Check the relevant official sources or admissions office.</p>
                <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2">
                    {missingSections.map(([title,description])=><div key={title} className="min-w-0 rounded-xl border border-line bg-white p-3">
                        <h3 className="font-bold text-navy-900">{title}</h3>
                        <p className="mt-1 text-sm font-semibold text-ink-soft">Not verified in this source record</p><p className="mt-1 text-sm leading-relaxed text-ink">{description}</p>
                    </div>)}
                </div>
            </section>
            <section className="rounded-panel border border-line bg-white p-4 sm:p-6">
                <h2 className="font-extrabold text-navy-900">How to use this reference</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink">A listed UGC designation is not a guarantee of current admission, programme approval, course availability or eligibility. This is a source-reference view, not a canonical Admissionsathi profile; similar names cannot establish identity. {row.kind==='college'?'The college table row number is a snapshot position, not an official institution code.':'The listed website, where available, is a source-provided link, not an independent validation of all its content.'}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                    <Link href={root} className={button}><ChevronLeft className="h-4 w-4" aria-hidden/>Back to source catalogue</Link>
                    <Link href="/colleges" className={button}>Explore reviewed college profiles</Link>
                </div>
            </section>
        </div>
    </>;
}
