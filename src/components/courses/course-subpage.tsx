import { IntentLink as Link } from '@/components/ui/intent-link';
import { notFound, redirect } from 'next/navigation';
import { PageHeader } from '@/components/shared/page-header';
import { CourseTabs } from '@/components/courses/course-tabs';
import { CtaBanner } from '@/components/shared/content-blocks';
import { getCourseSection } from '@/services/course.service';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';
import type { Metadata } from 'next';

import type { CourseSection as CourseSubpageKind } from '@/db/repositories/course.repository';
export type { CourseSubpageKind };

const LABELS: Record<CourseSubpageKind, { title: string; description: string }> = {
    specializations: {
        title: 'Specialisations',
        description: 'Catalogue specialisations, focus areas and recorded salary ranges.',
    },
    admission: {
        title: 'Admission process',
        description: 'Eligibility, accepted entrance exams and the step-by-step admission route.',
    },
    syllabus: {
        title: 'Syllabus',
        description: 'Curriculum outline and skills where recorded; confirm the institution handbook.',
    },
    career: {
        title: 'Career & scope',
        description: 'Recorded career information and source-linked pathways to investigate; no salary or job guarantees.',
    },
    fees: {
        title: 'Fees',
        description: 'Recorded indicative amounts and institution-specific fee checks.',
    },
};

export async function buildCourseSubpageMetadata(
    slug: string,
    kind: CourseSubpageKind,
): Promise<Metadata> {
    const detail = await getCourseSection(slug, kind);
    if (!detail || 'redirectTo' in detail) {
        return buildMetadata({ title: 'Not found', path: `/courses/${slug}/${kind}`, noIndex: true });
    }
    const { course } = detail;
    return buildMetadata({
        title: `${course.name} ${LABELS[kind].title}`,
        description: `${course.name}: ${LABELS[kind].description}`,
        path: `/courses/${course.slug}/${kind}`,
    });
}

/** Shared shell for the course detail sub-routes. */
export async function CourseSubpage({
    slug,
    kind,
    children,
}: {
    slug: string;
    kind: CourseSubpageKind;
    children: (detail: NonNullable<Awaited<ReturnType<typeof getCourseSection>>>) => React.ReactNode;
}) {
    const detail = await getCourseSection(slug, kind);
    if (!detail) notFound();
    if ('redirectTo' in detail) redirect(`/courses/${detail.redirectTo}/${kind}`);

    const { course } = detail;
    const meta = LABELS[kind];

    return (
        <>
            <JsonLd
                data={buildBreadcrumbJsonLd([
                    { label: 'Home', href: '/' },
                    { label: 'Courses', href: '/courses' },
                    { label: course.name, href: `/courses/${course.slug}` },
                    { label: meta.title, href: `/courses/${course.slug}/${kind}` },
                ])}
            />

            <PageHeader
                variant="directory"
                eyebrow={course.categoryName || "Course guide"}
                title={`${course.name} — ${meta.title}`}
                description={meta.description}
                breadcrumbs={[
                    { label: 'Home', href: '/' },
                    { label: 'Courses', href: '/courses' },
                    { label: course.shortName ?? course.name, href: `/courses/${course.slug}` },
                    { label: meta.title },
                ]}
                actions={
                    <Link
                        href="/admission-planner"
                        className="inline-flex min-h-11 items-center rounded-xl bg-navy px-4 text-sm font-bold text-white hover:bg-navy-800"
                    >
                        Open admission planner
                    </Link>
                }
            >
                <CourseTabs slug={course.slug} />
            </PageHeader>

            <div className="shell min-w-0 space-y-5 py-6">
                {children(detail)}

                <CtaBanner
                    title="Still deciding?"
                    description="Talk to a counsellor for a free shortlist based on your marks, budget and location."
                    ctaLabel="Book free counselling"
                    ctaUrl={`/book-counselling?course=${course.slug}`}
                />
            </div>
        </>
    );
}
