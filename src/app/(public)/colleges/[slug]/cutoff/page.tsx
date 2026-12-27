import { IntentLink as Link } from '@/components/ui/intent-link';
import { notFound } from 'next/navigation';
import { CtaBanner, DataNotice, RichText, SectionCard } from '@/components/shared/content-blocks';
import { EmptyState } from '@/components/ui/primitives';
import { getCollegeDetail } from '@/services/college.service';
import { getCollegeCutoffGroups } from '@/services/college-cutoffs.service';
import { CutoffTables } from '@/components/colleges/cutoff-tables';
import { CollegeHistoricalRankJourney } from '@/components/colleges/college-historical-rank-journey';
import { getCollegeHistoricalRankGuide } from '@/lib/college-historical-rank-guides';
import { getCollegeMccHistoricalRankGuide } from '@/lib/college-mcc-historical-rank-guides';
import { getCollegeMccUgRound2HistoricalRankGuide } from '@/lib/college-mcc-ug-round2-historical-rank-guides';
import { getCollegeMccPgHistoricalRankGuide } from '@/lib/college-mcc-pg-historical-rank-guides';

export default async function CollegeCutoffPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;
    const detail = await getCollegeDetail(slug);
    if (!detail || 'redirectTo' in detail) notFound();

    const { college } = detail;
    const groups = await getCollegeCutoffGroups(college.slug);
    const guide = getCollegeHistoricalRankGuide(college);
    const mccGuide = getCollegeMccHistoricalRankGuide(college);
    const mccUgRound2Guide = getCollegeMccUgRound2HistoricalRankGuide(college);
    const mccPgGuide = await getCollegeMccPgHistoricalRankGuide(college);

    return (
        <div className="space-y-4">
            <CollegeHistoricalRankJourney guide={guide} mccGuide={mccGuide} mccPgGuide={mccPgGuide} mccUgRound2Guide={mccUgRound2Guide} />
            <SectionCard title="Published imported cut-off records" icon="Gauge" description="Historical ranks and percentiles recorded in published datasets">
                {groups.length === 0 ? (
                    <EmptyState
                        icon="Gauge"
                        title="No imported cut-off records for this college"
                        description="This does not mean the college has no historical cut-offs. Review the source guides above and confirm the exact official counselling route."
                        action={
                            <Link
                                href="/historical-admission-ranks"
                                className="inline-flex min-h-11 items-center rounded-[10px] bg-navy px-4 text-[13px] font-bold text-white"
                            >
                                Browse historical source guides
                            </Link>
                        }
                    />
                ) : (
                    <CutoffTables groups={groups} />
                )}

                <DataNotice
                    className="mt-4"
                    note="Historical dataset values may have different rank lists, metrics or allocation scopes. Check the corresponding issuer record, year, round, category and quota before comparing. No value confirms current admission."
                />
            </SectionCard>

            {college.cutoffHtml ? (
                <SectionCard title="Cut-off notes" icon="Info">
                    <RichText html={college.cutoffHtml} />
                </SectionCard>
            ) : null}

            <CtaBanner
                title="Verify current admission requirements"
                description="Confirm the current programme, application steps and eligibility with the appropriate admission authority."
                ctaLabel="View college admissions information"
                ctaUrl={`/colleges/${college.slug}/admissions`}
            />
        </div>
    );
}
