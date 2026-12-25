import { IntentLink as Link } from '@/components/ui/intent-link';
import { GuideContent, GuideFacts, recordedGuideAmount } from '@/components/shared/guide-content';
import { Badge } from '@/components/ui/primitives';
import { courseCareerEvidence, type CareerInput } from '@/lib/course-career-evidence';

export function CourseCareerEvidence({ course }: { course: CareerInput }) {
    const evidence = courseCareerEvidence(course);
    const salary = evidence.salary;
    return (
        <div className="space-y-4">
            <div className="rounded-xl border border-line bg-muted/30 p-3.5">
                <h3 className="text-sm font-extrabold text-ink">Salary information</h3>
                {salary ? (
                    <>
                        <p className="mt-1 text-xs font-semibold text-ink-soft">{salary.sourceLabel}. Currency and pay period are not structured catalogue fields; confirm them with the cited institution or employer.</p>
                        <GuideFacts className="mt-3" items={[
                            { label: 'Recorded figure (from)', value: recordedGuideAmount(salary.min) },
                            { label: 'Recorded figure (up to)', value: recordedGuideAmount(salary.max) },
                        ]} />
                        {salary.note ? <p className="mt-2 break-words text-xs leading-relaxed text-ink-soft"><strong>Editor note: </strong>{salary.note}</p> : null}
                    </>
                ) : <p className="mt-1 text-sm leading-relaxed text-ink-soft">No usable salary range is recorded here. Ask individual institutions for published outcome data and salary context.</p>}
                <p className="mt-2 text-xs leading-relaxed text-ink-soft">No salary, placement or job is guaranteed by completing a course.</p>
            </div>
            <div>
                <h3 className="mb-2 text-sm font-extrabold text-ink">Recorded career guidance</h3>
                <GuideContent html={evidence.careerHtml} missing="Course-specific career guidance is not recorded. Explore source-linked pathways and confirm the latest institution requirements." />
            </div>
            {evidence.jobRoles.length ? (
                <div>
                    <h3 className="mb-1.5 text-sm font-extrabold text-ink">Recorded example roles</h3>
                    <p className="mb-2 text-xs text-ink-soft">Ideas for further research, not employment or professional eligibility claims.</p>
                    <div className="flex flex-wrap gap-1.5">{evidence.jobRoles.map((role) => <Badge key={role} tone="navy" size="lg">{role}</Badge>)}</div>
                </div>
            ) : null}
            {evidence.recruiters.length ? (
                <div>
                    <h3 className="mb-1.5 text-sm font-extrabold text-ink">Recorded organisation names</h3>
                    <p className="mb-2 text-xs text-ink-soft">Source not supplied in this field. These are not confirmed recruiters, partnerships or active vacancies.</p>
                    <div className="flex flex-wrap gap-1.5">{evidence.recruiters.map((recruiter) => <Badge key={recruiter} tone="neutral" size="lg">{recruiter}</Badge>)}</div>
                </div>
            ) : null}
            <div className="rounded-xl border border-navy-100 bg-navy-50/50 p-4">
                <h3 className="text-sm font-extrabold text-navy-900">Explore real career pathways</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">Compare practical learning activities, education routes and official Indian career sources before deciding.</p>
                <Link href="/career-explorer" className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-navy-700 px-4 text-sm font-bold text-white hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2">Open career explorer</Link>
            </div>
        </div>
    );
}
