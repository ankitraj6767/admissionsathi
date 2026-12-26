'use client';

import { IntentLink as Link } from '@/components/ui/intent-link';
import { ArrowRight } from 'lucide-react';
import { Badge, IconTile } from '@/components/ui/primitives';
import { recordedCourseFee } from '@/lib/course-directory-query';
import type { CourseCardData } from './course-card';

export function CourseCard({ course }: { course: CourseCardData }) {
    const count = typeof course.collegeCount === 'number' && Number.isSafeInteger(course.collegeCount) && course.collegeCount >= 0 ? course.collegeCount.toLocaleString('en-IN') : null;
    return (
        <article className="flex h-full min-w-0 flex-col rounded-panel border border-line bg-white p-4 shadow-card transition-colors hover:border-navy-200">
            <div className="flex min-w-0 items-start gap-3">
                <IconTile icon={course.icon ?? 'GraduationCap'} tone={course.themeColor ?? 'navy'} />
                <div className="min-w-0 flex-1">
                    <h3 className="break-words text-base font-extrabold leading-snug text-ink [overflow-wrap:anywhere]">
                        <Link href={`/courses/${course.slug}`} className="inline-flex min-h-11 items-center hover:underline focus-visible:outline-2 focus-visible:outline-navy-500">{course.name}</Link>
                    </h3>
                    <p className="mt-1 text-xs text-ink-soft">{course.categoryName || 'Stream not recorded'}</p>
                    {course.isFeatured ? <Badge tone="solidOrange" className="mt-2">Featured</Badge> : null}
                </div>
            </div>
            <dl className="mt-3 grid min-w-0 grid-cols-2 gap-2 rounded-xl bg-muted/40 p-3 text-xs">
                {[
                    {label:'Recorded duration',value:course.durationLabel || 'Not recorded'},
                    {label:'Level',value:course.level || 'Not recorded'},
                    {label:'Recorded fee from',value:recordedCourseFee(course.feeMin,course.feeCurrency)},
                    {label:course.degreeFamilyMatch ? 'Matching institutions' : 'Stored exact-course count',value:course.degreeFamilyMatch ? course.degreeFamilyMatch.total.toLocaleString('en-IN') : count ?? 'Not recorded'},
                ].map(item=><div key={item.label} className="min-w-0">
                    <dt className="break-words text-ink-soft">{item.label}</dt>
                    <dd className="mt-1 break-words font-semibold text-ink [overflow-wrap:anywhere]">{item.value}</dd>
                </div>)}
            </dl>
            {course.degreeFamilyMatch ? <div className="mt-2 rounded-xl border border-navy-100 bg-navy-50 p-2 text-xs leading-relaxed text-navy-800">
                <p className="font-bold">Verified {course.degreeFamilyMatch.label} degree-family matches</p>
                <p>{course.degreeFamilyMatch.active.toLocaleString('en-IN')} active catalogue programme-linked institution{course.degreeFamilyMatch.active===1?'':'s'}{course.degreeFamilyMatch.officialReferences>0?` · ${course.degreeFamilyMatch.officialReferences.toLocaleString('en-IN')} additional JoSAA 2026–27 references`:''}. Not a current seat or admission count.</p>
            </div> : null}
            <p className="mt-2 text-xs leading-relaxed text-ink-soft">{course.degreeFamilyMatch ? 'Recorded indicative cost; degree-family matches are not a current quote or an admission guarantee.' : 'Recorded indicative cost and stored exact-course count, not a current quote or exact count of available programmes.'}</p>
            <div className="mt-auto flex min-w-0 flex-wrap items-center gap-2 border-t border-line pt-3">
                <Link href={`/colleges/course/${course.slug}`} aria-label={`Browse colleges for ${course.name}`} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-xs font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-500">
                    Browse colleges
                </Link>
                <Link href={`/courses/${course.slug}/admission`} aria-label={`Admission guide for ${course.name}`} className="inline-flex min-h-11 items-center gap-1 rounded-xl bg-navy px-3 text-xs font-bold text-white hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-navy-500">
                    Admission guide <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
                </Link>
            </div>
        </article>
    );
}
