import { SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import {
    formatNirfMedian,
    formatNirfPlacementShare,
    formatPlacementCount,
    placementEvidenceReviewedDate,
    type PlacementDisplayEvidence,
} from '@/lib/nirf-placement-evidence';

export function NirfPlacementCohorts({ evidence }: { evidence: PlacementDisplayEvidence }) {
    return (
        <SectionCard
            title="Historical placement outcomes by programme group"
            icon="TrendingUp"
            description={`Institution-submitted NIRF ${evidence.submissionEdition} · ${evidence.sourceCategory} category · graduation years shown below`}
        >
            <div className="mb-4 flex flex-wrap items-center gap-2">
                <Badge tone="neutral">{'submissionInstituteId' in evidence?'Institution-issued NIRF submission':'Official NIRF disclosure'}</Badge>
                <Badge tone="neutral">Historical data, not a current season forecast</Badge>
            </div>
            {'sourceScope' in evidence&&<p className="mb-3 rounded-xl border border-line bg-muted/30 p-3 text-xs leading-relaxed text-ink-soft"><strong>Institution submission, not a ranking result.</strong> {evidence.sourceScope}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
                {evidence.cohorts.map((row) => (
                    <article key={row.programmeGroup + row.graduationAcademicYear} className="min-w-0 rounded-2xl border border-line bg-muted/30 p-4">
                        <header className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-sm font-extrabold text-ink">{row.programmeGroup}</h3>
                            <span className="rounded-full border border-line bg-white px-2.5 py-1 text-[11px] font-semibold text-ink-soft">Graduation AY {row.graduationAcademicYear}</span>
                        </header>
                        <dl className="mt-4 grid grid-cols-2 gap-3">
                            <div className="col-span-2 rounded-xl border border-line bg-white p-3">
                                <dt className="text-xs font-semibold text-ink-soft">Annual median salary of placed graduates</dt>
                                <dd className="mt-1 break-words text-base font-extrabold text-ink">{formatNirfMedian(row)}</dd>
                                <p className="mt-1 text-[11px] text-ink-soft">Median, not average or highest package</p>
                            </div>
                            {[
                                ['Graduated in minimum time', formatPlacementCount(row.graduatingInMinimumTime)],
                                ['Placed', formatPlacementCount(row.placed)],
                                ['Selected for higher studies', formatPlacementCount(row.selectedForHigherStudies)],
                                ['Placed / on-time graduates (calculated)', formatNirfPlacementShare(row)],
                            ].map(([label, value]) => (
                                <div key={label} className="min-w-0 rounded-xl border border-line bg-white p-3">
                                    <dt className="text-[11px] leading-snug text-ink-soft">{label}</dt>
                                    <dd className="mt-1 break-words text-base font-bold tabular-nums text-ink">{value}</dd>
                                </div>
                            ))}
                        </dl>
                        {'notes' in row && row.notes ? <p className="mt-3 text-xs leading-relaxed text-ink-soft">{row.notes}</p> : null}
                    </article>
                ))}
            </div>
            <div className="mt-4 rounded-xl border border-line bg-muted/30 p-4 text-xs leading-relaxed text-ink-soft">
                <p><strong className="text-ink">How to interpret:</strong> The share is placed ÷ students graduating in the minimum stipulated time × 100, within the same programme group and academic year. It is not a recruitment-participation placement rate. Median annual salary covers only placed graduates. NIRF programme-duration groups may include multiple branches and do not predict an individual outcome.</p>
                <p className="mt-2">Reviewed {placementEvidenceReviewedDate(evidence)} · {'submissionInstituteId' in evidence?'NIRF submission ID: '+evidence.submissionInstituteId:'Source ID: '+evidence.sourceId}</p>
                <a className="mt-2 inline-block break-words font-semibold text-navy-700 underline underline-offset-2" href={evidence.sourceUrl} target="_blank" rel="noopener noreferrer">Open official NIRF placement and higher studies disclosure (PDF)</a>
            </div>
        </SectionCard>
    );
}
