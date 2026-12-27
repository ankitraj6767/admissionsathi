import { RankedProgrammeFeeReview } from '@/components/colleges/ranked-programme-fee-review';
import { IitMadrasUgProgrammeEvidence } from '@/components/colleges/iit-madras-ug-programme-evidence';
import { IitBombayUgProgrammeEvidence } from '@/components/colleges/iit-bombay-ug-programme-evidence';
import { IitDelhiUgProgrammeEvidence } from '@/components/colleges/iit-delhi-ug-programme-evidence';
import { FisheriesPgProgrammeEvidence } from '@/components/colleges/fisheries-pg-programme-evidence';
import { EngineeringSpecializedProgrammeEvidence } from '@/components/colleges/engineering-specialized-programme-evidence';
import { NitTrichyUgProgrammeEvidence } from '@/components/colleges/nit-trichy-ug-programme-evidence';
import { SpecializedManagementProgrammeEvidence } from '@/components/colleges/specialized-management-programme-evidence';
import { IitKanpurUgProgrammeEvidence } from '@/components/colleges/iit-kanpur-ug-programme-evidence';
import { AgricultureUgProgrammeEvidence } from '@/components/colleges/agriculture-ug-programme-evidence';
import { LegalUgProgrammeEvidence } from '@/components/colleges/legal-ug-programme-evidence';
import { HealthSciencesProgrammeEvidence } from '@/components/colleges/health-sciences-programme-evidence';
import { ManagementCurriculumProgrammeEvidence } from '@/components/colleges/management-curriculum-programme-evidence';
import { ArchitectureDesignProgrammeEvidence } from '@/components/colleges/architecture-design-programme-evidence';
import { SpecializedFoodProgrammeEvidence } from '@/components/colleges/specialized-food-programme-evidence';
import { ActiveClinicalProgrammeEvidence } from '@/components/colleges/active-clinical-programme-evidence';
import { VocationalProgrammeEvidence } from '@/components/colleges/vocational-programme-evidence';
import { TeacherSocialProgrammeEvidence } from '@/components/colleges/teacher-social-programme-evidence';
import { GeneralDegreeProgrammeEvidence } from '@/components/colleges/general-degree-programme-evidence';
import { DesignAgricultureProgrammeEvidence } from '@/components/colleges/design-agriculture-programme-evidence';
import { PharmacyAlliedProgrammeEvidence } from '@/components/colleges/pharmacy-allied-programme-evidence';
import { LawProgrammeEvidenceCohort2 } from '@/components/colleges/law-programme-evidence-cohort2';
import { ManagementProgrammeEvidence } from '@/components/colleges/management-programme-evidence';
import { EngineeringFeeCohort2Evidence } from '@/components/colleges/engineering-fee-cohort2-evidence';
import { EngineeringFeeEvidence } from '@/components/colleges/engineering-fee-evidence';
import { ClatProgrammeProspectusEvidence } from '@/components/colleges/clat-programme-prospectus-evidence';
import { InstitutionProspectusEvidence } from '@/components/colleges/institution-prospectus-evidence';
import { resolveProgrammeFeeSchedules } from '@/lib/programme-fee-fallback';
import { notFound } from 'next/navigation';
import { CtaBanner, DataNotice, KeyValueGrid, SectionCard } from '@/components/shared/content-blocks';
import { checkCollegeProgrammeRelations, getCollegeDetail, getCollegeDetailCourses } from '@/services/college.service';
import { CollegeFeeTable } from '@/components/colleges/college-fee-table';
import { CollegeFundingJourney } from '@/components/colleges/college-funding-journey';
import { recordedGuideAmount } from '@/components/shared/guide-content';
import { ProgrammeFeeSchedules } from '@/components/colleges/programme-fee-schedules';
import { HostelCostEvidence } from '@/components/colleges/hostel-cost-evidence';
import { getHostelCostEvidence } from '@/lib/hostel-cost-evidence';
import { SafeLink } from '@/components/shared/safe-link';
import { safeCollegeWebsite } from '@/lib/college-contact-safety';
import { resolveRankNeutralFeeReferences, rankNeutralFeeReviewedOn } from '@/lib/rank-neutral-programme-fee-references';
import { resolveNongovernmentFeeReferences, nongovernmentFeeReviewedOn } from '@/lib/nongovernment-programme-fee-references';
import { RankNeutralProgrammeFeeReferences } from '@/components/colleges/rank-neutral-programme-fee-references';

export default async function CollegeFeesPage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const detail = await getCollegeDetail(slug);
    if (!detail || 'redirectTo' in detail) notFound();

    const { college } = detail;
    const hostelReferences = getHostelCostEvidence(college);
    const courses = await getCollegeDetailCourses(String(college._id));
    const governmentFeeReferences = await resolveRankNeutralFeeReferences(college,courses,id=>checkCollegeProgrammeRelations(id));
    const nongovernmentFeeReferences = governmentFeeReferences.length === 0 ? await resolveNongovernmentFeeReferences(college,courses,id=>checkCollegeProgrammeRelations(id)) : [];
    const feeReferences = [...governmentFeeReferences,...nongovernmentFeeReferences];
    const hostelMin = college.hostelFeeRange?.min;
    const hostelMax = college.hostelFeeRange?.max;
    const programmes = courses.map((course) => ({ id: String(course._id), name: course.courseName, ...resolveProgrammeFeeSchedules(college, course) }));
    const scheduleCount = programmes.reduce((total, programme) => total + programme.schedules.length, 0);

    return (
        <div className="min-w-0 space-y-4">
            <InstitutionProspectusEvidence college={college} view="fees" />
            <EngineeringFeeEvidence college={college} />
            <EngineeringFeeCohort2Evidence college={college} />
            <ClatProgrammeProspectusEvidence college={college} view="fees" />
            <ManagementProgrammeEvidence college={college} view="fees" />
            <RankedProgrammeFeeReview college={college} view="fees" activeProgrammeCount={courses.length} />
            <LawProgrammeEvidenceCohort2 college={college} view="fees" />
            <PharmacyAlliedProgrammeEvidence college={college} view="fees" />
            <DesignAgricultureProgrammeEvidence college={college} view="fees" />
            <GeneralDegreeProgrammeEvidence college={college} view="fees" />
            <TeacherSocialProgrammeEvidence college={college} view="fees" />
            <VocationalProgrammeEvidence college={college} view="fees" />
            <ActiveClinicalProgrammeEvidence college={college} view="fees" />
            <SpecializedFoodProgrammeEvidence college={college} view="fees" />
            <ArchitectureDesignProgrammeEvidence college={college} view="fees" />
            <ManagementCurriculumProgrammeEvidence college={college} view="fees" />
            <HealthSciencesProgrammeEvidence college={college} view="fees" />
            <LegalUgProgrammeEvidence college={college} view="fees" />
            <AgricultureUgProgrammeEvidence college={college} view="fees" />
            <IitKanpurUgProgrammeEvidence college={college} view="fees" />
            <SpecializedManagementProgrammeEvidence college={college} view="fees" />
            <NitTrichyUgProgrammeEvidence college={college} view="fees" />
            <EngineeringSpecializedProgrammeEvidence college={college} view="fees" />
            <FisheriesPgProgrammeEvidence college={college} view="fees" />
            <IitDelhiUgProgrammeEvidence college={college} view="fees" />
            <IitBombayUgProgrammeEvidence college={college} view="fees" />
            <IitMadrasUgProgrammeEvidence college={college} view="fees" />
            <CollegeFundingJourney collegeSlug={college.slug} section="fees" />
            {scheduleCount > 0 || !feeReferences.length ? <SectionCard id="official-fee-schedules" title="Source-linked programme fee schedules" icon="IndianRupee" description={`${scheduleCount} source-linked fee schedules shown · recorded amounts retain their stated academic cycle, category, currency and fee basis. Check the cited notice for current costs.`}>
                <ProgrammeFeeSchedules programmes={programmes} />
                {scheduleCount === 0 ? <SafeLink href={safeCollegeWebsite(college.contact?.website)} className="mt-3 min-h-10 text-sm font-bold text-navy-700 underline underline-offset-2">Institution website (recorded)</SafeLink> : null}
            </SectionCard> : null}

            <RankNeutralProgrammeFeeReferences rows={feeReferences} reviewedOn={nongovernmentFeeReferences.length ? nongovernmentFeeReviewedOn : rankNeutralFeeReviewedOn}/>

            <HostelCostEvidence rows={hostelReferences} />

            <SectionCard title="Recorded catalogue fee amounts" icon="IndianRupee" description="Separate catalogue fields; not independently source-linked or guaranteed to match a current official fee schedule. Missing costs are not zero.">
                <KeyValueGrid
                    columns={4}
                    className="mb-4"
                    items={[
                        { label: 'Annual fee (from)', value: recordedGuideAmount(college.feeRange?.min, college.feeRange?.currency) },
                        { label: 'Annual fee (up to)', value: recordedGuideAmount(college.feeRange?.max, college.feeRange?.currency) },
                        { label: 'Hostel fee (from)', value: recordedGuideAmount(hostelMin, 'INR') },
                        { label: 'Hostel fee (up to)', value: recordedGuideAmount(hostelMax, 'INR') },
                    ]}
                />

                <CollegeFeeTable courses={courses.map(({ _id, courseName, durationLabel, annualFee, totalFee, hostelFee }) => ({
                    id: String(_id), courseName, durationLabel, annualFee, totalFee, hostelFee,
                }))} />

                <DataNotice className="mt-4" note={college.dataSourceNote} />
            </SectionCard>

            <SectionCard title="Planning the fees" icon="Calculator">
                <ul className="list-disc space-y-1.5 pl-5 text-[12.5px] text-ink-soft">
                    <li>Tuition is usually payable per semester or per year; confirm the instalment schedule.</li>
                    <li>Add hostel, mess, examination, caution deposit and transport to estimate the real cost.</li>
                    <li>Check the refund policy before paying — withdrawal timelines change the refundable amount.</li>
                    <li>Compare an education loan EMI against family cash flow before committing.</li>
                </ul>
            </SectionCard>

            <CtaBanner
                title="Model a possible education loan"
                description="Enter your own funding gap, rate and term in the calculator. This is a local estimate, not a lender quote or approval."
                ctaLabel="Open loan calculator"
                ctaUrl="/education-loans/calculator"
                tone="orange"
            />
        </div>
    );
}
