import { SectionCard } from '@/components/shared/content-blocks';
import { nirfStudentStrengthReviewedOn,type NirfStudentStrengthEvidence } from '@/lib/nirf-student-strength-evidence';

const numberFormat=new Intl.NumberFormat('en-IN',{maximumFractionDigits:0});

export function NirfStudentStrengthPanel({evidence,view='overview'}:{evidence:NirfStudentStrengthEvidence|null;view?:'overview'|'scholarships'}){
    if(!evidence)return null;
    const scholarship=view==='scholarships';
    return <SectionCard
        title={scholarship?'Historical full tuition reimbursement disclosures':'Historical student-strength disclosures'}
        icon={scholarship?'Award':'Users'}
        description={`Institution-submitted NIRF ${evidence.submissionEdition} · ${evidence.sourceCategory} · ${evidence.strengthScope}`}
    >
        <p className="text-sm leading-relaxed text-ink-soft">
            {scholarship?'The institution recorded numbers of students receiving full tuition reimbursement from the specified funding sources in its NIRF submission. These are historical reported counts, not named scholarship schemes, award amounts, available places, applicant eligibility or a current application window.':'These are historical student counts for the printed programme groups, not a current enrolment total or intake capacity.'}
            {' '}The strength table does not print a separate academic-year label.
        </p>
        <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2">
            {evidence.groups.map(row=><article key={row.programmeGroup} className="min-w-0 rounded-xl border border-line bg-white p-3">
                <h3 className="break-words text-sm font-extrabold text-navy-900">{row.programmeGroup}</h3>
                {/^PG-Integrated$/.test(row.programmeGroup)?<p className="mt-1 text-xs text-ink-soft">Duration not printed in this source group.</p>:null}
                <dl className="mt-3 grid min-w-0 grid-cols-1 gap-2">
                    <div className="rounded-lg bg-muted/40 p-2.5"><dt className="text-xs font-semibold text-ink-soft">Students as reported in this group</dt><dd className="mt-1 text-base font-extrabold tabular-nums text-ink">{numberFormat.format(row.totalStudents)}</dd></div>
                    {scholarship?[
                        ['State and Central Government',row.fullTuitionReimbursementGovernment],
                        ['Institution funds',row.fullTuitionReimbursementInstitution],
                        ['Private bodies',row.fullTuitionReimbursementPrivateBodies],
                    ].map(([label,count])=><div key={label} className="rounded-lg bg-muted/20 p-2.5"><dt className="text-xs font-semibold text-ink-soft">Full tuition reimbursement · {label}</dt><dd className="mt-1 text-sm font-bold tabular-nums text-ink">{numberFormat.format(Number(count))} reported</dd></div>):null}
                </dl>
            </article>)}
        </div>
        <div className="mt-4 rounded-xl border border-line bg-navy-50 p-3 text-xs leading-relaxed text-ink-soft">
            <p>{scholarship?'Do not add these funding categories or derive a participation rate: the source does not establish mutually exclusive beneficiaries or scheme eligibility. Zero means the source reported zero in that category, not that the institution offers no scholarships.':'Separate programme-group values may have different scopes. No institution-wide total, present-day enrolment or student-faculty ratio is derived from these rows.'}</p>
            <p className="mt-2">Reviewed {nirfStudentStrengthReviewedOn} · Source ID: {evidence.sourceId}</p>
            <a className="mt-2 inline-flex min-h-11 items-center break-words text-sm font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2" href={evidence.sourceUrl} target="_blank" rel="noopener noreferrer">Open official NIRF student-strength disclosure (PDF)</a>
        </div>
    </SectionCard>;
}
