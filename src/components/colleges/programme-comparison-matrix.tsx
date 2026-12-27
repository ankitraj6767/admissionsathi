import { IntentLink as Link } from '@/components/ui/intent-link';
import { SafeLink } from '@/components/shared/safe-link';
import { FEE_BASIS_LABELS, feeEvidenceNotice, formatFeeEvidenceAmount } from '@/lib/programme-fee-evidence';
import type { ProgrammeComparisonRecord } from '@/services/programme-comparison.service';
import { RemoveComparedProgramme } from './programme-comparison-selection';
import { ProgrammeComparisonSummary, programmeComparisonDetailsId } from './programme-comparison-summary';

export function ProgrammeComparisonMatrix({ records }: {records:ProgrammeComparisonRecord[]}) {
 const ids=records.map(row=>row.id);
 return <><ProgrammeComparisonSummary records={records}/><section aria-label="Programme comparison" className="grid min-w-0 gap-4 xl:grid-cols-2">
 {records.map(row=><article key={row.id} id={programmeComparisonDetailsId(row)} tabIndex={-1} className="min-w-0 scroll-mt-28 focus-visible:outline-2 focus-visible:outline-navy-600 space-y-3 rounded-2xl border border-line bg-card p-4 shadow-card sm:p-5">
   <header><p className="text-xs font-bold text-navy-700">{row.institution}</p><h2 className="mt-1 break-words text-lg font-extrabold">{row.programme}</h2><RemoveComparedProgramme ids={ids} id={row.id} programmeName={row.programme} institutionName={row.institution}/></header>
   <dl className="grid gap-2 rounded-xl bg-muted/40 p-3 sm:grid-cols-3">{([['Recorded level',row.level],['Recorded duration',row.duration],['Recorded mode',row.mode]] as const).map(([label,value])=><div key={label}><dt className="text-xs font-semibold text-ink-soft">{label}</dt><dd className="font-bold break-words">{value??'Not recorded'}</dd></div>)}</dl>
   <div className="flex flex-wrap gap-3 text-xs font-bold">
     <SafeLink href={row.programmeSource} className="min-h-11 underline">Official programme source</SafeLink>
     {row.admissionsSource?<SafeLink href={row.admissionsSource} className="min-h-11 underline">Official admissions source</SafeLink>:<span>Admissions source not recorded</span>}
     <Link href={`/colleges/${row.collegeSlug}/courses#programme-${row.id}`} className="min-h-11 underline">Exact college programme record</Link>
   </div>
   <p className="text-xs text-ink-soft">Programme source reviewed {row.reviewedOn}. Confirm the current cycle with the institution.</p>
   <section aria-label="Source-linked fee schedules" className="space-y-3"><h3 className="font-extrabold">Source-linked fee schedules</h3>
   {row.schedules.length>0?<p className="rounded-lg bg-navy-50 p-2 text-xs text-navy-800">{row.feeSnapshot?'Reviewed official source snapshot · not a stored programme fee record.':'Stored source-linked programme fee records.'} The stated cycle and category still apply.</p>:null}
   {row.schedules.length===0?<p className="rounded-xl border border-dashed border-line p-3 text-sm text-ink-soft">No matching source-linked fee schedule. This does not mean fees are zero. Institution-level fee estimates are not substituted.</p>:row.schedules.slice(0,3).map(({schedule,reviewed})=><div key={schedule.evidenceId} className="min-w-0 rounded-xl border border-line p-3">
     <p className="font-extrabold">Academic cycle {schedule.academicCycle}</p>
     <p className="text-xs text-ink-soft">{schedule.historical?'Historical · ':''}{reviewed?'Reviewed source':'Recorded issuer-linked source; not independently matched to reviewed evidence'}{schedule.campus?' · '+schedule.campus:''}. {schedule.sourceSection}</p>
     <SafeLink href={schedule.sourceUrl} className="min-h-11 text-xs font-bold underline">Fee document · retrieved {schedule.retrievedOn}</SafeLink>
     <ul className="mt-1 space-y-1 rounded-lg bg-orange-50 p-2 text-xs text-orange-800">{feeEvidenceNotice(schedule).map(notice=><li key={notice}>{notice}</li>)}</ul>
     <p className="text-xs text-ink-soft">Excerpt only. Components may overlap; never add or annualise these amounts.</p><ul className="mt-2 space-y-2">{schedule.fees.slice(0,8).map((fact,index)=><li className="rounded-xl bg-muted/40 p-3 text-sm" key={index}>
       <p className="font-bold">{fact.feeType}: {formatFeeEvidenceAmount(fact)}</p>
       <p className="text-xs text-ink-soft">{FEE_BASIS_LABELS[fact.basis]} · {fact.currency} · {fact.applicableCategory}{fact.provisional?' · Provisional':''}</p>
       {fact.appliesToYears?.length?<p className="text-xs">Years: {fact.appliesToYears.join(', ')}</p>:null}
       {fact.appliesToCourseYears?.length?<p className="text-xs">Programme years: {fact.appliesToCourseYears.join(', ')}</p>:null}
       {fact.refundable!==undefined?<p className="text-xs">{fact.refundable?'Refundable, subject to terms':'Non-refundable as published'}</p>:null}
       {fact.installments!=null?<p className="text-xs">Instalments stated: {fact.installments}</p>:null}
       {([['Includes',fact.includes],['Excludes',fact.excludes],['Waiver',fact.waiver],['Source note',fact.note]] as const).filter(([,value])=>Boolean(value)).map(([label,value])=><p key={label} className="break-words text-xs text-ink-soft"><strong>{label}:</strong> {value}</p>)}
     </li>)}</ul>
     {schedule.fees.length>8?<p className="mt-2 text-xs">First 8 published components shown; see the full fee schedule for all components.</p>:null}
     {schedule.sourceNotes.length?<div className="mt-2 space-y-1 text-xs text-ink-soft"><p className="font-bold">Important source conditions:</p>{schedule.sourceNotes.slice(0,3).map((note,index)=><p key={index} className="break-words">{note}</p>)}{schedule.sourceNotes.length>3?<p>Additional conditions in the full fee schedule.</p>:null}</div>:null}
   </div>)}
   {row.schedules.length>3?<p className="text-xs">First three schedules shown; see all on the college fees page.</p>:null}
   {row.schedules.length>0?<Link href={`/colleges/${row.collegeSlug}/fees#programme-fees-${row.id}`} className="inline-flex min-h-11 items-center text-sm font-bold underline">Full programme fee evidence</Link>:<Link href={`/colleges/${row.collegeSlug}/fees`} className="inline-flex min-h-11 items-center text-sm font-bold underline">Other institution fee references — no matching programme schedule</Link>}
   </section>
   <p className="text-xs leading-relaxed text-ink-soft">No programme-level placement, eligibility or admission outcome is inferred; check the linked institution and programme sources.</p>
 </article>)}
 </section></>;
}
