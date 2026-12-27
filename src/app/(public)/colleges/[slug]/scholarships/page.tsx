import { getNonrankedStudentSupportReferences, nonrankedStudentSupportReviewedOn } from '@/lib/nonranked-student-support-references';
import { getRankNeutralInstitutionScholarshipSourcesCohort4, rankNeutralInstitutionScholarshipSourcesCohort4ReviewedOn } from '@/lib/rank-neutral-institution-scholarship-sources-cohort4';
import { getInstitutionScholarshipSourcesCohort7, institutionScholarshipSourcesCohort7ReviewedOn } from '@/lib/institution-scholarship-sources-cohort7';
import { getInstitutionScholarshipSourcesCohort6, institutionScholarshipSourcesCohort6ReviewedOn } from '@/lib/institution-scholarship-sources-cohort6';
import { getInstitutionScholarshipSourcesCohort5, institutionScholarshipSourcesCohort5ReviewedOn } from '@/lib/institution-scholarship-sources-cohort5';
import { getInstitutionScholarshipSourcesCohort4, institutionScholarshipSourcesCohort4ReviewedOn } from '@/lib/institution-scholarship-sources-cohort4';
import { NirfStudentStrengthPanel } from '@/components/colleges/nirf-student-strength-evidence';
import { getNirfStudentStrengthEvidence } from '@/lib/nirf-student-strength-evidence';
import { AdditionalInstitutionScholarshipSources } from '@/components/colleges/institution-scholarship-sources-cohort3';
import { getInstitutionScholarshipSourcesCohort3 } from '@/lib/institution-scholarship-sources-cohort3';
import { InstitutionScholarshipSources } from '@/components/colleges/institution-scholarship-sources';
import { getInstitutionScholarshipSources } from '@/lib/institution-scholarship-sources';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { notFound } from 'next/navigation';
import { CtaBanner, SectionCard } from '@/components/shared/content-blocks';
import { EmptyState } from '@/components/ui/primitives';
import { getCollegeDetail } from '@/services/college.service';
import { listScholarshipsForCollege } from '@/services/finance.service';
import { CollegeFundingJourney } from '@/components/colleges/college-funding-journey';
import { ScholarshipCard } from '@/components/scholarships/scholarship-card';
import { GuideContent } from '@/components/shared/guide-content';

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
        <div className="min-w-0 space-y-4">
            <CollegeFundingJourney collegeSlug={college.slug} section="scholarships" />
            <SectionCard title="Scholarships & fee waivers" icon="Award">
                <GuideContent html={college.scholarshipsHtml} missing="Institution-specific scholarship terms are not recorded in this catalogue entry. Confirm programme, cycle and award requirements with the institution." />
            </SectionCard>

            <NirfStudentStrengthPanel evidence={getNirfStudentStrengthEvidence(college)} view="scholarships" />
            <InstitutionScholarshipSources rows={institutionSources} />
            <InstitutionScholarshipSources rows={getRankNeutralInstitutionScholarshipSourcesCohort4(college)} reviewedOn={rankNeutralInstitutionScholarshipSourcesCohort4ReviewedOn} />
            <InstitutionScholarshipSources rows={getNonrankedStudentSupportReferences(college,'scholarship')} reviewedOn={nonrankedStudentSupportReviewedOn} />
            <AdditionalInstitutionScholarshipSources rows={getInstitutionScholarshipSourcesCohort3(college)} />
            <AdditionalInstitutionScholarshipSources rows={getInstitutionScholarshipSourcesCohort4(college)} reviewedOn={institutionScholarshipSourcesCohort4ReviewedOn} />
            <AdditionalInstitutionScholarshipSources rows={getInstitutionScholarshipSourcesCohort5(college)} reviewedOn={institutionScholarshipSourcesCohort5ReviewedOn} />
            <AdditionalInstitutionScholarshipSources rows={getInstitutionScholarshipSourcesCohort6(college)} reviewedOn={institutionScholarshipSourcesCohort6ReviewedOn} />
            <AdditionalInstitutionScholarshipSources rows={getInstitutionScholarshipSourcesCohort7(college)} reviewedOn={institutionScholarshipSourcesCohort7ReviewedOn} />

            <SectionCard
                title="Scholarships to explore"
                icon="Wallet"
                description={scholarships.scope === 'state'
                    ? `Selected public listings with the college's state in their recorded targeting, or no state restriction listed. This does not establish residence, programme or personal eligibility.`
                    : 'General public catalogue examples; state targeting has not been matched to this college. Confirm the scheme’s exact rules.'}
                actions={
                    <Link href="/scholarships" className="link-more">
                        All scholarships →
                    </Link>
                }
            >
                {scholarships.status === 'unavailable' ? (
                    <div role="status" className="rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm leading-relaxed text-ink">
                        Scholarship catalogue records could not be loaded. Use any reviewed institutional references on this page and the official funding resources; this is not evidence that no scholarships exist.
                    </div>
                ) : scholarships.items.length === 0 ? (
                    <EmptyState icon="Award" title="No catalogue scholarship listings available" description="No examples in the selected catalogue scope. Other scholarships may exist; check the institution and source-linked finder." />
                ) : (
                    <ul className="grid gap-3 sm:grid-cols-2">
                        {scholarships.items.map(item => <li key={String(item._id)} className="min-w-0"><ScholarshipCard scholarship={item} headingLevel={3} /></li>)}
                    </ul>
                )}
            </SectionCard>

            <CtaBanner
                title="Need help with scholarship applications?"
                description="Request guidance on official scholarship rules and documents. The scheme issuer determines eligibility and awards."
                ctaLabel="Request scholarship guidance"
                ctaUrl={`/book-counselling?college=${college.slug}`}
                tone="teal"
            />
        </div>
    );
}
