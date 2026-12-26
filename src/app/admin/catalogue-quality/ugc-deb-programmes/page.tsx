import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { SectionCard } from '@/components/shared/content-blocks';
import { requirePermissionPage } from '@/lib/auth/session';
import { canAll, isStaff } from '@/lib/auth/rbac';
import { ugcDebCrosswalkSummary } from '@/lib/admin/ugc-deb-programme-coverage';
import { ugcDebSummary, UGC_DEB_ROUTE, UGC_DEB_SOURCE } from '@/lib/official-ugc-deb-programmes';
import { getUgcDebProgrammeCoverage } from '@/services/admin/ugc-deb-programme-coverage.service';

export const dynamic='force-dynamic';
export const metadata:Metadata={title:'UGC-DEB programme reference coverage'};
const route='/admin/catalogue-quality/ugc-deb-programmes';
const fmt=(n:number)=>n.toLocaleString('en-IN');
function Count({ label, count }: { label:string; count:number }) {
    return <div className="min-w-0 rounded-xl border border-line bg-white p-3">
        <p className="text-xs font-semibold text-ink-soft">{label}</p>
        <p className="mt-1 text-2xl font-extrabold tabular-nums text-navy-800">{fmt(count)}</p>
    </div>;
}
export default async function UgcDebProgrammeCoveragePage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const actor=await requirePermissionPage('college.read');
    if(!isStaff(actor)||!canAll(actor,['college.update','course.read'])) redirect('/403');
    const checked=(await searchParams).check==='1';
    const coverage=checked?await getUgcDebProgrammeCoverage(actor):null;
    const crosswalk=ugcDebCrosswalkSummary;
    return <div className="mx-auto max-w-[1500px] space-y-4">
        <AdminPageHeader title="UGC-DEB programme reference coverage" icon="BookOpenCheck"
            description="Review the dated official online/distance source snapshot and exact canonical identity candidates. No writes or live admission claims."
            breadcrumbs={[{label:'Catalogue quality',href:'/admin/catalogue-quality'},{label:'UGC-DEB programme references'}]}/>
        <SectionCard title="Packaged July 2026–27 references" icon="BookOpenCheck">
            <div className="grid gap-2 sm:grid-cols-3">
                <Count label="Source programme-mode listings" count={ugcDebSummary.references}/>
                <Count label="Institution name/state strings" count={ugcDebSummary.institutionNameStates}/>
                <Count label="Distinct source titles, not degrees" count={ugcDebSummary.sourceProgrammeLabels}/>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink-soft">Repository snapshot reviewed {ugcDebSummary.retrievedOn}. Excludes incomplete identities, the visible test record and duplicate facts. Source visibility does not establish admission availability, current recognition, eligibility, fees or duration; these are unknown in the source snapshot.</p>
            <div className="mt-3 flex flex-wrap gap-x-5">
                <Link href={UGC_DEB_ROUTE} className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Open public source explorer</Link>
                <a href={UGC_DEB_SOURCE} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Official UGC-DEB list (opens in new tab)</a>
            </div>
        </SectionCard>
        <SectionCard title="Reviewed canonical crosswalk (potential links, not stored records)" icon="ShieldCheck">
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                <Count label="Exact canonical institution identities" count={crosswalk.candidateInstitutions}/>
                <Count label="Institution reference candidates" count={crosswalk.institutionCandidateRows}/>
                <Count label="Plain MBA generic degree candidates" count={crosswalk.genericDegreeCandidateRows}/>
                <Count label="Potential institution and generic degree reference" count={crosswalk.bothCandidates}/>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink-soft">Exact name-and-state crosswalk to independently reviewed NIRF/government/issuer evidence. No fuzzy joins. A reviewed MBA link is a generic degree reference only, not a claim that the linked institution runs that course in a particular mode. Other source listings remain source-only. Import requires an independently reviewed current-database preview.</p>
        </SectionCard>
        <SectionCard title="Optional current source registry read" icon="Database">
            <p className="text-sm text-ink-soft">This check reads only the reviewed source IDs in the separate registry collection, compares exact source fields, and counts recorded canonical references without editing anything. It does not revalidate linked target records, inspect an actual deployment, or run the import planner. Missing or conflicting rows are never counted as exact.</p>
            <form method="get" action={route} className="mt-3 flex flex-wrap gap-2">
                <button name="check" value="1" type="submit" className="min-h-11 rounded-lg bg-navy-700 px-4 text-sm font-bold text-white">Check stored source registry</button>
                {checked&&<Link href={route} className="inline-flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-bold text-navy-700">Close live status</Link>}
            </form>
            {coverage?<div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                <Count label="Exact stored source records" count={coverage.exactStored}/>
                <Count label="Missing stored references" count={coverage.missing}/>
                <Count label="Protected conflicts requiring review" count={coverage.protectedConflicts}/>
                <Count label="Stored source-only references" count={coverage.storedSourceOnly}/>
                <Count label="Recorded institution references" count={coverage.storedInstitutionReference}/>
                <Count label="Recorded generic degree references" count={coverage.storedGenericDegreeReference}/>
                <Count label="Both references recorded" count={coverage.storedBothReferences}/>
            </div>:<p role="status" className="mt-3 rounded-xl bg-page p-3 text-sm text-ink-soft">{checked?'Database status unavailable or bounded snapshot incomplete; counts have not been inferred.':'Database not checked. The counts above are source and candidate metadata only.'}</p>}
        </SectionCard>
        <SectionCard title="Review workflow" icon="Info">
            <p className="leading-relaxed text-sm text-ink-soft">Use the exact-digest source registry migration preview. Do not create or overwrite generic Course/CollegeCourse records using this feed: it lacks separate duration and admission URL evidence, and the same programme can be listed in multiple study modes. To publish actual programme relationships, obtain institution-specific admissions and programme details and review canonical identity conflicts first.</p>
            <div className="mt-3 flex flex-wrap gap-x-4"><Link href="/admin/programmes/coverage" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Programme manifest coverage</Link><Link href="/admin/catalogue-quality" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Catalogue quality</Link></div>
        </SectionCard>
    </div>;
}
