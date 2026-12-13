import { IntentLink as Link } from '@/components/ui/intent-link';
import { notFound } from 'next/navigation';
import { CtaBanner, DataNotice, RichText, SectionCard } from '@/components/shared/content-blocks';
import { EmptyState } from '@/components/ui/primitives';
import { getCollegeDetail } from '@/services/college.service';
import { getCollegeCutoffGroups } from '@/services/college-cutoffs.service';
import { CutoffTables } from '@/components/colleges/cutoff-tables';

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

    return (
        <div className="space-y-4">
            <SectionCard title="Previous-year cut-offs" icon="Gauge" description="Closing ranks, percentiles and scores from imported datasets">
                {groups.length === 0 ? (
                    <EmptyState
                        icon="Gauge"
                        title="Cut-off data not published for this college yet"
                        description="Cut-off datasets are imported per exam. Try the predictor for an estimate based on comparable colleges."
                        action={
                            <Link
                                href="/predictors"
                                className="inline-flex h-10 items-center rounded-[10px] bg-navy px-4 text-[13px] font-bold text-white"
                            >
                                Open predictors
                            </Link>
                        }
                    />
                ) : (
                    <CutoffTables groups={groups} />
                )}

                <DataNotice
                    className="mt-4"
                    note="Cut-off values are imported historical datasets used for estimation only. Actual closing ranks change every year with the seat matrix and applicant pool."
                />
            </SectionCard>

            {college.cutoffHtml ? (
                <SectionCard title="Cut-off notes" icon="Info">
                    <RichText html={college.cutoffHtml} />
                </SectionCard>
            ) : null}

            <CtaBanner
                title="Check your chances at this college"
                description="Run the relevant predictor with your rank, category and quota to see a probability band."
                ctaLabel="Run a predictor"
                ctaUrl="/predictors"
            />
        </div>
    );
}
