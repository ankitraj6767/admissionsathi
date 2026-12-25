import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { DataNotice, SectionCard } from '@/components/shared/content-blocks';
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

                        <SectionCard title="Recorded fees by college" icon="Building2" description="Catalogue amounts are separate from official programme fee schedules. Select an institution to see its own source-linked notices when available.">
                            {colleges.length === 0 ? (
                                <GuideContent missing="No college-level fee records are published for this course. This is not evidence that fees are zero or that the course is unavailable." />
                            ) : (
                                <ul className="grid gap-3 sm:grid-cols-2">
                                    {colleges.map((row) => (
                                        <li key={String(row._id)} className="min-w-0 rounded-2xl border border-line p-4">
                                            <Link href={`/colleges/${row.collegeSlug}`} className="break-words text-sm font-extrabold text-navy-900 hover:underline">{row.collegeName}</Link>
                                            <GuideFacts className="mt-3" items={[
                                                { label: 'Recorded annual fee', value: recordedGuideAmount(row.annualFee, 'INR') },
                                                { label: 'Recorded total fee', value: recordedGuideAmount(row.totalFee, 'INR') },
                                                { label: 'Seats recorded', value: row.totalSeats ?? 'Not recorded' },
                                            ]} />
                                            <Link href={`/colleges/${row.collegeSlug}/fees`} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-navy-700 underline underline-offset-2">View college fee sources →</Link>
                                        </li>
                                    ))}
                                </ul>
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
