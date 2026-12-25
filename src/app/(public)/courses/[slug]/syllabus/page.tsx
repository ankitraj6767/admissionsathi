import type { Metadata } from 'next';
import { SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { GuideContent } from '@/components/shared/guide-content';
import { CourseProgrammeSourceExamples } from '@/components/courses/course-programme-source-examples';
import { CourseSubpage, buildCourseSubpageMetadata } from '@/components/courses/course-subpage';

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    return buildCourseSubpageMetadata(slug, 'syllabus');
}

export default async function CourseSyllabusPage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;

    return (
        <CourseSubpage slug={slug} kind="syllabus">
            {(detail) => {
                if ('redirectTo' in detail) return null;
                const { course, colleges } = detail;

                return (
                    <>
                        <SectionCard title="Curriculum outline" icon="BookOpenCheck">
                            <GuideContent html={course.syllabusHtml} missing="The curriculum is not recorded in this catalogue. Consult your institution’s current official programme handbook." />
                        </SectionCard>

                        <CourseProgrammeSourceExamples rows={colleges} courseSlug={course.slug} kind="syllabus" />

                        {course.skills?.length ? (
                            <SectionCard title="Skills developed" icon="Sparkles">
                                <div className="flex flex-wrap gap-1.5">
                                    {course.skills.map((skill) => (
                                        <Badge key={skill} tone="navy" size="lg">
                                            {skill}
                                        </Badge>
                                    ))}
                                </div>
                            </SectionCard>
                        ) : null}

                        <SectionCard title="Examples of assessment methods" icon="ClipboardList" description="General examples vary by course and institution; these are not the published examination pattern.">
                            <ul className="list-disc space-y-1.5 pl-5 text-[12.5px] text-ink-soft">
                                <li>Internal assessment through assignments, quizzes and mid-term tests</li>
                                <li>End-semester theory and practical examinations</li>
                                <li>Laboratory / clinical work evaluated continuously, where applicable</li>
                                <li>Final-year project, dissertation or internship report</li>
                            </ul>
                        </SectionCard>
                    </>
                );
            }}
        </CourseSubpage>
    );
}
