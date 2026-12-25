import type { Metadata } from 'next';
import { SectionCard } from '@/components/shared/content-blocks';
import { CourseCareerEvidence } from '@/components/courses/course-career-evidence';
import { CourseSubpage, buildCourseSubpageMetadata } from '@/components/courses/course-subpage';

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    return buildCourseSubpageMetadata(slug, 'career');
}

export default async function CourseCareerPage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;

    return (
        <CourseSubpage slug={slug} kind="career">
            {(detail) => {
                if ('redirectTo' in detail) return null;
                const { course } = detail;

                return (
                    <>
                        <SectionCard title="Career guidance and recorded outcomes" icon="Compass" description="Investigate career directions using source-linked information and confirm institution-specific outcomes.">
                            <CourseCareerEvidence course={course} />
                        </SectionCard>

                        <SectionCard title="Questions to investigate next" icon="GraduationCap">
                            <ul className="list-disc space-y-1.5 pl-5 text-[12.5px] text-ink-soft">
                                <li>Which recognised further-study options accept this course?</li>
                                <li>Would supervised work experience or skills training help?</li>
                                <li>Which recruitment or competitive exams actually accept this qualification?</li>
                                <li>Does the intended profession require registration, licensing or additional training?</li>
                            </ul>
                        </SectionCard>
                    </>
                );
            }}
        </CourseSubpage>
    );
}
