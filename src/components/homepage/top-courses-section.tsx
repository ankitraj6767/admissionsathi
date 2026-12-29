import { IntentLink as Link } from '@/components/ui/intent-link';
import { Card, EmptyState, SectionHeader, toneStyles } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/icon';
import { HomeArrow } from './home-arrow';
import { cn } from '@/lib/utils';
import type { CourseCategoryDoc } from '@/db/models/course.model';
import type { ResolvedSection } from '@/services/homepage.service';

/** "Explore Top Courses" — category cards driven by the CourseCategory collection. */
export function TopCoursesSection({
    section,
    categories,
}: {
    section: Pick<ResolvedSection, 'heading' | 'ctaLabel' | 'ctaUrl'>;
    categories: Pick<CourseCategoryDoc, 'slug' | 'name' | 'subtitle' | 'themeColor' | 'icon'>[];
}) {
    return (
        <Card as="section" aria-labelledby="top-courses-heading" className="min-w-0 border-navy-100 sm:p-5">
            <SectionHeader
                headingId="top-courses-heading"
                title={section.heading ?? 'Explore Top Courses'}
                ctaLabel={section.ctaLabel}
                ctaUrl={section.ctaUrl}
            />

            {categories.length === 0 ? (
                <EmptyState
                    icon="GraduationCap"
                    title="Course categories are being prepared"
                    description="Browse published courses and check back as the catalogue expands."
                />
            ) : (
                <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                    {categories.map((category) => (
                        <li key={category.slug}>
                            <Link
                                href={`/courses/category/${category.slug}`}
                                className="group flex h-full min-h-[112px] min-w-0 flex-col items-start gap-2 rounded-[14px] border border-line bg-muted/35 px-3 py-3 transition-colors hover:border-navy-300 hover:bg-navy-50"
                            >
                                <span className="flex w-full items-center justify-between gap-1">
                                    <span className={cn(
                                        'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px]',
                                        toneStyles[category.themeColor] ?? toneStyles.navy,
                                    )}
                                >
                                    <Icon name={category.icon} className="h-5 w-5" strokeWidth={2.1} />
                                    </span>
                                    <HomeArrow className="text-navy-600" />
                                </span>
                                <span className="break-words text-sm font-bold leading-tight text-ink [overflow-wrap:anywhere]">{category.name}</span>
                                <span className="break-words text-xs leading-snug text-ink-soft [overflow-wrap:anywhere]">
                                    {category.subtitle && !/^\s*[\d,.]+\s*[KkMm]?\s*\+?\s*colleges?\s*$/i.test(category.subtitle)
                                        ? category.subtitle : 'Explore courses'}
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </Card>
    );
}
