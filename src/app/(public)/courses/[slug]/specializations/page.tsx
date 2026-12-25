import type { Metadata } from 'next';
import { SectionCard } from '@/components/shared/content-blocks';
import { EmptyState } from '@/components/ui/primitives';
import { CourseSubpage, buildCourseSubpageMetadata } from '@/components/courses/course-subpage';
import { GuideFacts, recordedGuideAmount } from '@/components/shared/guide-content';

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    return buildCourseSubpageMetadata(slug, 'specializations');
}

export default async function CourseSpecializationsPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;

    return (
        <CourseSubpage slug={slug} kind="specializations">
            {(detail) => {
                if ('redirectTo' in detail) return null;
                const { specializations } = detail;

                return (
                    <SectionCard title="Catalogue specialisations" icon="ListChecks" description="Availability, duration and indicative salaries vary by institution and have not necessarily been verified for every programme.">
                        {specializations.length === 0 ? (
                            <EmptyState icon="ListChecks" title="No specialisations recorded" description="Confirm available specialisations directly with the institution." />
                        ) : (
                            <ul className="grid gap-3 sm:grid-cols-2">
                                {specializations.map((spec) => (
                                    <li key={String(spec._id)} className="rounded-[12px] border border-line p-3.5">
                                        <h3 className="text-[13.5px] font-extrabold text-ink">{spec.name}</h3>
                                        {spec.description ? (
                                            <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">{spec.description}</p>
                                        ) : null}
                                        <GuideFacts
                                            className="mt-3"
                                            items={[
                                                {
                                                    label: 'Duration',
                                                    value: spec.durationMonths != null && spec.durationMonths > 0 ? `${spec.durationMonths} months` : 'Not recorded',
                                                },
                                                {
                                                    label: 'Recorded salary range',
                                                    value: spec.averageSalary?.min != null || spec.averageSalary?.max != null
                                                        ? `${recordedGuideAmount(spec.averageSalary?.min, 'INR')} – ${recordedGuideAmount(spec.averageSalary?.max, 'INR')}`
                                                        : 'Not recorded',
                                                },
                                            ]}
                                        />
                                        {spec.careerScope ? (
                                            <p className="mt-2 text-[11.5px] text-ink-soft">{spec.careerScope}</p>
                                        ) : null}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </SectionCard>
                );
            }}
        </CourseSubpage>
    );
}
