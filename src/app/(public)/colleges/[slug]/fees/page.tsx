import { resolveProgrammeFeeSchedules } from '@/lib/programme-fee-fallback';
import { notFound } from 'next/navigation';
import { CtaBanner, DataNotice, KeyValueGrid, SectionCard } from '@/components/shared/content-blocks';
import { checkCollegeProgrammeRelations, getCollegeDetail, getCollegeDetailCourses } from '@/services/college.service';
import { CollegeFeeTable } from '@/components/colleges/college-fee-table';
import { formatCompactINR } from '@/lib/utils';
import { ProgrammeFeeSchedules } from '@/components/colleges/programme-fee-schedules';
import { HostelCostEvidence } from '@/components/colleges/hostel-cost-evidence';
import { getHostelCostEvidence } from '@/lib/hostel-cost-evidence';
import { SafeLink } from '@/components/shared/safe-link';
import { safeWebUrl } from '@/lib/url';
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
        <div className="space-y-4">
            {scheduleCount > 0 || !feeReferences.length ? <SectionCard id="official-fee-schedules" title="Official source-linked fee schedules" icon="IndianRupee" description={`${scheduleCount} source-linked fee schedules shown · amounts retain their exact academic cycle, category, currency and fee basis.`}>
                <ProgrammeFeeSchedules programmes={programmes} />
                {scheduleCount === 0 ? <SafeLink href={safeWebUrl(college.contact?.website)} className="mt-3 min-h-10 text-sm font-bold text-navy-700 underline underline-offset-2">Institution website</SafeLink> : null}
            </SectionCard> : null}

            <RankNeutralProgrammeFeeReferences rows={feeReferences} reviewedOn={nongovernmentFeeReferences.length ? nongovernmentFeeReviewedOn : rankNeutralFeeReviewedOn}/>

            <HostelCostEvidence rows={hostelReferences} />

            <SectionCard title="Recorded catalogue fee amounts" icon="IndianRupee" description="Separate catalogue fields; not independently source-linked or guaranteed to match a current official fee schedule. Missing costs are not zero.">
                <KeyValueGrid
                    columns={4}
                    className="mb-4"
                    items={[
                        { label: 'Annual fee (from)', value: college.feeRange?.min != null ? formatCompactINR(college.feeRange.min) : "Not recorded" },
                        { label: 'Annual fee (up to)', value: college.feeRange?.max != null ? formatCompactINR(college.feeRange.max) : "Not recorded" },
                        { label: 'Hostel fee (from)', value: hostelMin != null ? formatCompactINR(hostelMin) : 'Not recorded' },
                        { label: 'Hostel fee (up to)', value: hostelMax != null ? formatCompactINR(hostelMax) : 'Not recorded' },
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
                title="Estimate your monthly EMI for this fee"
                description="Use the education loan calculator, then compare lenders on rate, tenure and moratorium."
                ctaLabel="Open loan calculator"
                ctaUrl="/education-loans/calculator"
                tone="orange"
            />
        </div>
    );
}
