import { InstitutionScholarshipSources } from '@/components/colleges/institution-scholarship-sources';
import { getInstitutionScholarshipSources } from '@/lib/institution-scholarship-sources';
import { AICTE_2026_NSP, verifiedAicteDemoScholarship } from '@/config/aicte-scholarships-2026';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { notFound } from 'next/navigation';
import { CtaBanner, RichText, SectionCard } from '@/components/shared/content-blocks';
import { EmptyState } from '@/components/ui/primitives';
import { getCollegeDetail } from '@/services/college.service';
import { listScholarshipsForCollege } from '@/services/finance.service';
import { formatCompactINR, formatDate } from '@/lib/utils';

export default async function CollegeScholarshipsPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;
    const detail = await getCollegeDetail(slug);
    if (!detail || 'redirectTo' in detail) notFound();
    const { college } = detail;
    const institutionSources = getInstitutionScholarshipSources(college);

    const scholarships = await listScholarshipsForCollege(
        college.state ? String(college.state) : undefined,
    );

    return (
        <div className="space-y-4">
            <SectionCard title="Scholarships & fee waivers" icon="Award">
                <RichText html={college.scholarshipsHtml} />
            </SectionCard>

            <InstitutionScholarshipSources rows={institutionSources} />

            <SectionCard
                title="Scholarships to explore"
                icon="Wallet"
                description="Regional and national catalogue listings are starting points only, not institution-specific matches or confirmed eligibility. Verify the scheme’s current issuer requirements."
                actions={
                    <Link href="/scholarships" className="link-more">
                        All scholarships →
                    </Link>
                }
            >
                {scholarships.length === 0 ? (
                    <EmptyState icon="Award" title="No catalogue scholarship listings available" />
                ) : (
                    <ul className="grid gap-2 sm:grid-cols-2">
                        {scholarships.map((item) => {
                            const verified = verifiedAicteDemoScholarship(item);
                            return (
                                <li key={String(item._id)}>
                                    <Link
                                        href={`/scholarships/${item.slug}`}
                                        className="block h-full rounded-[12px] border border-line p-3 transition-colors hover:border-navy-200 hover:bg-muted/50"
                                    >
                                        <p className="text-[12.5px] font-bold text-ink">{verified?.title ?? item.name}</p>
                                        <p className="mt-0.5 text-[11px] text-ink-soft">{verified ? 'AICTE' : item.provider}</p>
                                        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[11px] text-ink-soft">
                                            <span className="font-semibold text-green">
                                                {verified ? 'See NSP guidelines' : item.amountMax ? `Up to ${formatCompactINR(item.amountMax)}` : item.benefitType}
                                            </span>
                                            {verified ? (
                                                <span>• Student deadline: {AICTE_2026_NSP.studentDeadline}</span>
                                            ) : item.applicationDeadline ? (
                                                <span>• Apply by {formatDate(item.applicationDeadline)}</span>
                                            ) : null}
                                        </p>
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </SectionCard>

            <CtaBanner
                title="Need help with scholarship applications?"
                description="Counsellors review your eligibility and document checklist at no cost."
                ctaLabel="Get scholarship help"
                ctaUrl={`/book-counselling?college=${college.slug}`}
                tone="teal"
            />
        </div>
    );
}
