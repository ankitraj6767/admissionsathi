import { MbaHistoricalCapDiscovery } from '@/components/courses/mba-historical-cap-discovery';
import { ClatHistoricalCourseCoverage } from '@/components/courses/clat-historical-course-coverage';
import { NcahpCourseAdvisory } from '@/components/courses/ncahp-course-advisory';
import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { SectionCard } from '@/components/shared/content-blocks';
import { GuideContent } from '@/components/shared/guide-content';
import { CourseOfficialExamContext } from '@/components/courses/course-official-exam-context';
import { CourseProgrammeSourceExamples } from '@/components/courses/course-programme-source-examples';
import { CourseSubpage, buildCourseSubpageMetadata } from '@/components/courses/course-subpage';

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    return buildCourseSubpageMetadata(slug, 'admission');
}

export default async function CourseAdmissionPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;

    return (
        <CourseSubpage slug={slug} kind="admission">
            {(detail) => {
                if ('redirectTo' in detail) return null;
                const { course, colleges } = detail;
                const exams = (course.entranceExams ?? []) as unknown as {
                    _id: string;
                    slug: string;
                    shortName: string;
                    name: string;
                }[];

                return (
                    <>
                        <NcahpCourseAdvisory course={course} />
                        <ClatHistoricalCourseCoverage course={course} />
                        <MbaHistoricalCapDiscovery course={course} />
                        <CourseProgrammeSourceExamples rows={colleges} courseSlug={course.slug} kind="admission" />

                        <SectionCard id="course-eligibility" title="Eligibility" icon="ShieldCheck" description="General course guidance only. Exact entry qualifications and selection criteria depend on the institution and admission cycle.">
                            <GuideContent html={course.eligibility} missing="Eligibility requirements are not recorded. Confirm qualifications, required subjects and category criteria directly with each institution." />
                        </SectionCard>

                        <SectionCard title="Step-by-step admission process" icon="Route">
                            <GuideContent html={course.admissionProcess} missing="Admission steps are not recorded. Check individual institutions for application, selection and counselling routes." />
                        </SectionCard>

                        {exams.length > 0 ? (
                            <SectionCard title="Entrance exams linked in the catalogue" icon="FileText">
                                <ul className="grid gap-2 sm:grid-cols-2">
                                    {exams.map((exam) => (
                                        <li key={String(exam._id)}>
                                            <Link
                                                href={`/exams/${exam.slug}`}
                                                className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-line px-3 py-2.5 transition-colors hover:border-navy-200 hover:bg-muted/60"
                                            >
                                                <span>
                                                    <span className="block text-[13px] font-bold text-ink">{exam.shortName}</span>
                                                    <span className="block text-[11px] text-ink-soft">{exam.name}</span>
                                                </span>
                                                <span className="text-[11.5px] font-bold text-navy-600">Dates & pattern →</span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </SectionCard>
                        ) : null}

                        <CourseOfficialExamContext course={{slug:course.slug,name:course.name,level:course.level}} />

                        <SectionCard title="Find the current official requirements" icon="Landmark" description="Check actual institution notices and designated counselling authorities; a course overview is not an application portal.">
                            <div className="grid gap-2 sm:grid-cols-2">
                                <Link href="/institution-admission-notices" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 py-2 text-sm font-bold text-navy-700">Institution admission notices →</Link>
                                <Link href="/counselling-authorities" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 py-2 text-sm font-bold text-navy-700">Official counselling authorities →</Link>
                                <Link href={`/colleges/course/${course.slug}`} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 py-2 text-sm font-bold text-navy-700">Browse linked colleges →</Link>
                                <Link href="/admission-calendar" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 py-2 text-sm font-bold text-navy-700">Source-linked admission calendar →</Link>
                            </div>
                        </SectionCard>

                        <SectionCard title="General document checklist" icon="FileCheck" description="These are common examples, not institution-specific requirements. Check the official notice before applying.">
                            <ul className="list-disc space-y-1.5 pl-5 text-[12.5px] text-ink-soft">
                                <li>Class 10 and 12 marksheets and passing certificates</li>
                                <li>Entrance exam scorecard and admit card (where applicable)</li>
                                <li>Transfer / migration certificate</li>
                                <li>Category, domicile and income certificates (if claiming reservation or fee concession)</li>
                                <li>Aadhaar or other government photo ID and passport-size photographs</li>
                            </ul>
                        </SectionCard>
                    </>
                );
            }}
        </CourseSubpage>
    );
}
