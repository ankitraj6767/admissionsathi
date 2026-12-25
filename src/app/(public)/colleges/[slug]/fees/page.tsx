import { notFound } from 'next/navigation';
import { CtaBanner, DataNotice, KeyValueGrid, SectionCard } from '@/components/shared/content-blocks';
import { getCollegeDetail, getCollegeDetailCourses } from '@/services/college.service';
import { CollegeFeeTable } from '@/components/colleges/college-fee-table';
import { formatCompactINR } from '@/lib/utils';

export default async function CollegeFeesPage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const detail = await getCollegeDetail(slug);
    if (!detail || 'redirectTo' in detail) notFound();

    const { college } = detail;
    const courses = await getCollegeDetailCourses(String(college._id));
    const hostelMin = college.hostelFeeRange?.min;
    const hostelMax = college.hostelFeeRange?.max;

    return (
        <div className="space-y-4">
            <SectionCard title="Fee structure" icon="IndianRupee" description="Published fee records. Unknown costs are never treated as zero.">
                <KeyValueGrid
                    columns={4}
                    className="mb-4"
                    items={[
                        { label: 'Annual fee (from)', value: college.feeRange?.min != null ? formatCompactINR(college.feeRange.min) : "Not verified" },
                        { label: 'Annual fee (up to)', value: college.feeRange?.max != null ? formatCompactINR(college.feeRange.max) : "Not verified" },
                        { label: 'Hostel fee (from)', value: hostelMin ? formatCompactINR(hostelMin) : '—' },
                        { label: 'Hostel fee (up to)', value: hostelMax ? formatCompactINR(hostelMax) : '—' },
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
