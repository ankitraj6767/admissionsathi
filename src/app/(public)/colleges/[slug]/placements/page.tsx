import { NonrankedPlacementEvidencePanel } from '@/components/colleges/nonranked-placement-evidence';
import { getNonrankedPlacementEvidence } from '@/lib/nonranked-placement-evidence';
import { RankedPlacementGapEvidencePanel } from '@/components/colleges/ranked-placement-gap-evidence';
import { getRankedPlacementGapEvidence } from '@/lib/ranked-placement-gap-evidence';
import { notFound } from 'next/navigation';
import { CtaBanner, DataNotice, KeyValueGrid, RichText, SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { getCollegeDetail } from '@/services/college.service';
import { formatCompactINR } from '@/lib/utils';
import { NirfPlacementCohorts } from '@/components/colleges/nirf-placement-cohorts';
import { getNirfPlacementFallback, hasPublishedPlacementData } from '@/lib/nirf-placement-evidence';

export default async function CollegePlacementsPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;
    const detail = await getCollegeDetail(slug);
    if (!detail || 'redirectTo' in detail) notFound();

    const { college } = detail;
    const placement = college.placement;
    const hasPlacement = hasPublishedPlacementData(placement);
    const historicalEvidence = getNirfPlacementFallback(college);
    const gapEvidence = hasPlacement || historicalEvidence ? null : getRankedPlacementGapEvidence(college);
    const nonrankedEvidence = hasPlacement || historicalEvidence || gapEvidence ? null : getNonrankedPlacementEvidence(college);

    return (
        <div className="space-y-4">
            {hasPlacement ? <SectionCard
                title="Placement highlights"
                icon="TrendingUp"
                description={placement?.year ? `Reported for the ${placement.year} cycle` : undefined}
            >
                <KeyValueGrid
                    columns={4}
                    items={[
                        { label: 'Highest package', value: formatCompactINR(placement?.highestPackage) },
                        { label: 'Average package', value: formatCompactINR(placement?.averagePackage) },
                        { label: 'Median package', value: formatCompactINR(placement?.medianPackage) },
                        {
                            label: 'Students placed',
                            value: placement?.placementPercentage != null ? `${placement.placementPercentage}%` : '—',
                        },
                    ]}
                />
                <RichText className="mt-4" html={placement?.summaryHtml} />
                <DataNotice className="mt-4" note={college.dataSourceNote} />
            </SectionCard> : historicalEvidence ? (
                <>
                    <NirfPlacementCohorts evidence={historicalEvidence} />
                    <DataNotice note={college.dataSourceNote} />
                </>
            ) : gapEvidence ? (
                <>
                    <RankedPlacementGapEvidencePanel evidence={gapEvidence} />
                    <DataNotice note={college.dataSourceNote} />
                </>
            ) : nonrankedEvidence ? (
                <>
                    <NonrankedPlacementEvidencePanel evidence={nonrankedEvidence} />
                    <DataNotice note={college.dataSourceNote} />
                </>
            ) : (
                <SectionCard title="Placement information" icon="TrendingUp">
                    <p className="rounded-xl border border-line bg-muted/30 p-4 text-sm leading-relaxed text-ink-soft">
                        Current verified placement metrics are not available on this profile. Consult the institution’s official placement office before making a decision.
                    </p>
                    <DataNotice className="mt-4" note={college.dataSourceNote} />
                </SectionCard>
            )}

            {placement?.topRecruiters?.length ? (
                <SectionCard title="Recruiters" icon="Briefcase">
                    <div className="flex flex-wrap gap-1.5">
                        {placement.topRecruiters.map((recruiter) => (
                            <Badge key={recruiter} tone="neutral" size="lg">
                                {recruiter}
                            </Badge>
                        ))}
                    </div>
                </SectionCard>
            ) : null}

            <SectionCard title="How to read a placement report" icon="Info">
                <ul className="list-disc space-y-1.5 pl-5 text-[12.5px] text-ink-soft">
                    <li>Check how many students were eligible and how many actually participated.</li>
                    <li>Median matters more than the highest package — one outlier lifts the average.</li>
                    <li>Look at branch-wise splits, not just the institute-level number.</li>
                    <li>Ask whether internships and stipend-only offers are counted.</li>
                </ul>
            </SectionCard>

            <CtaBanner
                title="Want a realistic placement expectation for your branch?"
                description="Ask about available official branch-level reports and build a backup plan."
                ctaLabel="Book free counselling"
                ctaUrl={`/book-counselling?college=${college.slug}`}
                tone="teal"
            />
        </div>
    );
}
