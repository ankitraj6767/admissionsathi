import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { DataNotice, SectionCard } from '@/components/shared/content-blocks';
import { CourseCollegeOption } from '@/components/courses/course-college-option';
import { CourseSubpage, buildCourseSubpageMetadata } from '@/components/courses/course-subpage';
import { GuideContent, GuideFacts, recordedGuideAmount } from '@/components/shared/guide-content';

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    return buildCourseSubpageMetadata(slug, 'fees');
}

export default async function CourseFeesPage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;

    return (
        <CourseSubpage slug={slug} kind="fees">
            {(detail) => {
                if ('redirectTo' in detail) return null;
                const { course, colleges } = detail;

                return (
                    <>
                        <SectionCard title="Recorded course fee range" icon="IndianRupee" description="Catalogue values are indicative and do not state a current official institutional fee schedule.">
                            <GuideFacts
                                items={[
                                    { label: 'Recorded fee (from)', value: recordedGuideAmount(course.averageFee?.min, course.averageFee?.currency) },
                                    { label: 'Recorded fee (up to)', value: recordedGuideAmount(course.averageFee?.max, course.averageFee?.currency) },
                                    { label: 'Duration', value: course.durationLabel || 'Not recorded' },
                                ]}
                            />
                            <DataNotice className="mt-3" note={course.averageFee?.note} />
                        </SectionCard>

                        <SectionCard title="Recorded fees by college" icon="Building2" description="Up to ten published institution-programme examples. Scalar catalogue amounts are separate from official programme fee schedules; confirm the applicable cycle and category.">
                            {colleges.length === 0 ? (
                                <GuideContent missing="No college-level fee records are published for this course. This is not evidence that fees are zero or that the course is unavailable." />
                            ) : (
                                <div className="grid min-w-0 gap-3 md:grid-cols-2">
                                    {colleges.map((row) => <CourseCollegeOption key={String(row._id)} row={row} showTotalFee />)}
                                </div>
                            )}
                            <Link
                                href={`/colleges/course/${course.slug}`}
                                className="link-more mt-3 inline-flex"
                            >
                                See all colleges →
                            </Link>
                        </SectionCard>

                        <SectionCard title="Financing this course" icon="Landmark">
                            <ul className="list-disc space-y-1.5 pl-5 text-[12.5px] text-ink-soft">
                                <li>
                                    Compare education loans on interest rate, moratorium and collateral limits on the{' '}
                                    <Link href="/education-loans/compare" className="font-semibold text-navy-600 hover:text-orange">
                                        loan comparison page
                                    </Link>
                                    .
                                </li>
                                <li>
                                    Estimate your EMI with the{' '}
                                    <Link href="/education-loans/calculator" className="font-semibold text-navy-600 hover:text-orange">
                                        loan calculator
                                    </Link>
                                    .
                                </li>
                                <li>
                                    Check{' '}
                                    <Link href="/scholarships" className="font-semibold text-navy-600 hover:text-orange">
                                        scholarships
                                    </Link>{' '}
                                    you may be eligible for before taking a loan.
                                </li>
                            </ul>
                        </SectionCard>
                    </>
                );
            }}
        </CourseSubpage>
    );
}
