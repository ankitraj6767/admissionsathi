import type { Metadata } from 'next';
import { PageHeader } from '@/components/shared/page-header';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { AddProgrammeFromComparison } from '@/components/colleges/programme-comparison-selection';
import { ProgrammeComparisonMatrix } from '@/components/colleges/programme-comparison-matrix';
import { parseProgrammeComparisonIds, programmeComparisonHref } from '@/lib/programme-comparison';
import { buildProgrammeComparison } from '@/services/programme-comparison.service';

export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Compare exact college programmes',description:'Compare source-linked programme records, documented fee schedules and scope.',robots:{index:false,follow:true},referrer:'no-referrer'};
export default async function CompareProgrammesPage({searchParams}:{searchParams:Promise<{programmes?:string|string[]}>}){
 const params=await searchParams;
 const ids=parseProgrammeComparisonIds(params.programmes);
 const result=ids?await buildProgrammeComparison(ids):null;
 const records=result?.records??[];
 return <><PageHeader eyebrow="College tools" title="Compare exact programmes" description="Compare up to four source-linked campus programme records, not institution-wide estimates." breadcrumbs={[{label:'Home',href:'/'},{label:'Compare exact programmes'}]}/>
 <div className="shell min-w-0 space-y-4 py-6">
 <aside className="rounded-2xl border border-line bg-navy-50 p-4 text-sm leading-relaxed"><h2 className="font-extrabold">Compare like with like</h2><p>Fee components, years, categories, currencies and payment bases can differ. No cheapest or best programme is ranked and no total is inferred. Only active records matching a reviewed institution and programme source are displayed. Share the page URL to share public programme selections only; private student details are never included.</p></aside>
 {ids===null?<p role="status" className="rounded-xl border border-line p-4">Invalid selection. Choose up to four public programme records from college course pages.</p>:null}
 {result?.unavailable?<p role="status" className="rounded-xl border border-line p-4">Programme catalogue temporarily unavailable. Retry the original link. No missing-programme conclusion was made.</p>:null}
 {result?.missing?<p role="status" className="rounded-xl border border-line p-4">{result.missing} selected records are unavailable or lack matching public source evidence. Their details are withheld.</p>:null}
 {!result?.unavailable&&records.length<2?<p className="text-sm text-ink-soft">Choose at least two programmes to compare. Open the Courses tab of any college and select Compare programme.</p>:null}
 <div className="flex flex-wrap gap-2">{records.length<4&&!result?.unavailable?<AddProgrammeFromComparison ids={records.map(r=>r.id)}/>:null}<Link href="/compare-colleges" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold">Compare whole colleges instead</Link>{result?.missing&&records.length>0?<Link href={programmeComparisonHref(records.map(r=>r.id))} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold">Share available selection only</Link>:null}</div>
 {records.length>0?<ProgrammeComparisonMatrix records={records}/>:null}
 </div></>;
}
