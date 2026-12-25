import type { Metadata } from 'next';
import { SectionCard } from '@/components/shared/content-blocks';
import { EmptyState } from '@/components/ui/primitives';
import { CourseSubpage, buildCourseSubpageMetadata } from '@/components/courses/course-subpage';
import { GuideFacts, recordedGuideAmount } from '@/components/shared/guide-content';
import { specializationCareerEvidence } from '@/lib/course-career-evidence';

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
                const { course, specializations } = detail;

                return (
                    <SectionCard title="Catalogue specialisations" icon="ListChecks" description="Confirm available specialisations, duration and outcomes with individual institutions. Catalogue salary fields do not have structured source, currency or pay-period metadata.">
                        {specializations.length === 0 ? (
                            <EmptyState icon="ListChecks" title="No specialisations recorded" description="Confirm available specialisations directly with the institution." />
                        ) : (
                            <ul className="grid gap-3 sm:grid-cols-2">
                                {specializations.map((spec) => {
                                    const evidence = specializationCareerEvidence(course, spec);
                                    return (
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
                                                    label: evidence.salary ? 'Recorded salary (source not supplied)' : 'Salary information',
                                                    value: evidence.salary ? `${recordedGuideAmount(evidence.salary.min)} – ${recordedGuideAmount(evidence.salary.max)}` : 'Not recorded',
                                                },
                                            ]}
                                        />
                                        {evidence.careerScope ? (
                                            <p className="mt-2 text-[11.5px] text-ink-soft">{evidence.careerScope}</p>
                                        ) : null}
                                    </li>
                                    );
                                })}
                            </ul>
                        )}
                    </SectionCard>
                );
            }}
        </CourseSubpage>
    );
}
