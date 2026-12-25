import { SectionCard } from '@/components/shared/content-blocks';
import { SafeLink } from '@/components/shared/safe-link';
import { curriculumReviewedOn, type ProgrammeCurriculumSource } from '@/lib/programme-curriculum-sources';

export function ProgrammeCurriculumSources({ rows, sourceOnly = false }: { rows: readonly ProgrammeCurriculumSource[]; sourceOnly?: boolean }) {
    if (!rows.length || !curriculumReviewedOn) return null;
    return (
        <SectionCard title="Official curriculum & syllabus references" icon="BookOpen" description="Open the institution’s own academic resources for the exact programme.">
            <div className="space-y-3">
                <p className="text-sm leading-relaxed text-ink-soft">
                    {sourceOnly ? 'These are independent programme source references, not stored admissions records. ' : ''}
                    Curriculum links are not accreditation or admission guarantees. A historical or proposed curriculum may differ from the batch you join. Confirm the applicable version with the institution.
                    Sources reviewed <time dateTime={curriculumReviewedOn}>{curriculumReviewedOn}</time>.
                </p>
                <ul className="grid gap-3 sm:grid-cols-2">
                    {rows.map(row => (
                        <li key={row.sourceId + '|' + row.programmeName} className="min-w-0 rounded-xl border border-line bg-white p-4">
                            <p className="text-xs font-bold text-navy-700">{row.sourceKind}</p>
                            <h3 className="mt-1 break-words text-sm font-extrabold text-ink" >Curriculum: {row.programmeName}</h3>
                            <p className="mt-2 text-xs font-semibold text-ink-soft">Source scope: {row.cycleLabel || 'Applicable academic year not stated'}</p>
                            <p className="mt-1 text-xs leading-relaxed text-ink-soft">{row.reviewNote}</p>
                            <SafeLink href={row.sourceUrl} className="mt-3 min-h-11 font-semibold text-sm text-navy-700 underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
                                Open official {row.sourceKind.toLowerCase()} for {row.programmeName}
                            </SafeLink>
                        </li>
                    ))}
                </ul>
            </div>
        </SectionCard>
    );
}
