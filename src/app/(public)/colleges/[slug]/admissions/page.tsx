import { IntentLink as Link } from '@/components/ui/intent-link';
import { notFound } from 'next/navigation';
import { CtaBanner, RichText, SectionCard } from '@/components/shared/content-blocks';
import { getCollegeDetail, getCollegeDetailCourses, getCollegeExamLinks } from '@/services/college.service';
import { formatDate } from '@/lib/utils';
import { SafeLink } from '@/components/shared/safe-link';
import { InstitutionAdmissionContacts } from '@/components/colleges/institution-admission-contacts';
import { getInstitutionContactEvidence } from '@/lib/institution-contact-evidence';

export default async function CollegeAdmissionsPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;
    const detail = await getCollegeDetail(slug);
    if (!detail || 'redirectTo' in detail) notFound();

    const { college } = detail;
    const institutionContacts = getInstitutionContactEvidence(college);
    const [courses, exams] = await Promise.all([
        getCollegeDetailCourses(String(college._id)),
        getCollegeExamLinks((college.examsAccepted ?? []).map(String)),
    ]);

    return (
        <div className="space-y-4">
            <SectionCard title="Admission process" icon="Route">
                {college.admissionsHtml ? <RichText html={college.admissionsHtml} /> : <p className="text-sm text-ink-soft">The current admission process is not independently verified. Follow the institution’s official admissions information before applying.</p>}
                <SafeLink href={college.contact?.website} className="mt-3 font-semibold text-navy-700 underline underline-offset-2">Official institution website</SafeLink>
            </SectionCard>

            <InstitutionAdmissionContacts rows={institutionContacts} />

            <SectionCard title="Eligibility" icon="ShieldCheck">
                {college.eligibilityHtml ? <RichText html={college.eligibilityHtml} /> : <p className="text-sm text-ink-soft">Programme-specific eligibility is not yet verified. Confirm requirements with the institution.</p>}
            </SectionCard>

            {exams.length > 0 ? (
                <SectionCard title="Entrance exams accepted" icon="FileText">
                    <ul className="grid gap-2 sm:grid-cols-2">
                        {exams.map((exam) => (
                            <li key={exam.id}>
                                <Link
                                    href={`/exams/${exam.slug}`}
                                    className="flex items-center justify-between rounded-[10px] border border-line px-3 py-2.5 transition-colors hover:border-navy-200 hover:bg-muted/60"
                                >
                                    <span>
                                        <span className="block text-[13px] font-bold text-ink">{exam.shortName}</span>
                                        <span className="block text-[11px] text-ink-soft">{exam.name}</span>
                                    </span>
                                    <span className="text-[11.5px] font-bold text-navy-600">Details →</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </SectionCard>
            ) : null}

            <SectionCard title="Application deadlines" icon="CalendarDays">
                {courses.length === 0 ? <p className="text-sm text-ink-soft">No verified programme application dates are available yet.</p> : <div className="overflow-x-auto">
                    <table className="w-full text-left text-[12.5px]">
                        <thead>
                            <tr className="border-b border-line text-[10.5px] uppercase tracking-wide text-ink-soft">
                                <th className="py-2 pr-3">Programme</th>
                                <th className="py-2 pr-3">Admission status</th>
                                <th className="py-2 pr-3">Last date</th>
                                <th className="py-2">Official admissions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {courses.map((row) => (
                                <tr key={String(row._id)} className="border-b border-line/70 last:border-0">
                                    <td className="py-2.5 pr-3 font-semibold text-ink">{row.courseName}</td>
                                    <td className="py-2.5 pr-3">
                                        <span
                                            className={`rounded-pill px-2 py-0.5 text-[10.5px] font-bold ${row.admissionOpen === true ? 'bg-green-50 text-green' : 'bg-muted text-ink-soft'
                                                }`}
                                        >
                                            {row.admissionOpen === true ? 'Open' : row.admissionOpen === false ? 'Closed' : 'Not verified'}
                                        </span>
                                    </td>
                                    <td className="py-2.5 pr-3 text-ink-soft">{row.applicationDeadline ? formatDate(row.applicationDeadline) : 'Not verified'}</td>
                                    <td className="py-2.5 text-ink-soft"><SafeLink href={row.provenance?.admissionsUrl || college.contact?.website} className="font-semibold text-navy-700 underline underline-offset-2" fallback={<span>Not recorded</span>}>Official information</SafeLink></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>}
            </SectionCard>

            <CtaBanner
                title="Get help with the application"
                description="Our counsellors walk you through document verification, choice filling and fee payment."
                ctaLabel="Book free counselling"
                ctaUrl={`/book-counselling?college=${college.slug}`}
            />
        </div>
    );
}
