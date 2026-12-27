import { getRankedCampusLibraryEvidenceCohort10, rankedCampusLibraryEvidenceCohort10ReviewedOn } from '@/lib/ranked-campus-library-evidence-cohort10';
import { getRankedCampusLibraryEvidenceCohort9, rankedCampusLibraryEvidenceCohort9ReviewedOn } from '@/lib/ranked-campus-library-evidence-cohort9';
import { getRankedCampusLibraryEvidenceCohort8, rankedCampusLibraryEvidenceCohort8ReviewedOn } from '@/lib/ranked-campus-library-evidence-cohort8';
import { getRankedCampusLibraryEvidenceCohort7, rankedCampusLibraryEvidenceCohort7ReviewedOn } from '@/lib/ranked-campus-library-evidence-cohort7';
import { getRankedCampusLibraryEvidenceCohort6, rankedCampusLibraryEvidenceCohort6ReviewedOn } from '@/lib/ranked-campus-library-evidence-cohort6';
import { getRankedCampusLibraryEvidenceCohort5, rankedCampusLibraryEvidenceCohort5ReviewedOn } from '@/lib/ranked-campus-library-evidence-cohort5';
import { getRankedCampusLibraryEvidenceCohort4, rankedCampusLibraryEvidenceCohort4ReviewedOn } from '@/lib/ranked-campus-library-evidence-cohort4';
import { getRankedCampusLibraryEvidenceCohort3, rankedCampusLibraryEvidenceCohort3ReviewedOn } from '@/lib/ranked-campus-library-evidence-cohort3';
import { NonrankedStudentSupportReferencesPanel } from '@/components/colleges/nonranked-student-support-references';
import { getNonrankedStudentSupportReferences } from '@/lib/nonranked-student-support-references';
import { getNonrankedCampusFacilityGap6 } from '@/lib/nonranked-campus-references';
import { getNonrankedCampusLibraryGap } from '@/lib/nonranked-campus-library-gap';
import { RankedCampusServicesPanel } from '@/components/colleges/ranked-campus-services';
import { getRankedCampusServices } from '@/lib/ranked-campus-services';
import { NirfAccessibilityPanel } from '@/components/colleges/nirf-accessibility-evidence';
import { getNirfAccessibilityEvidence } from '@/lib/nirf-accessibility-evidence';
import { notFound } from 'next/navigation';
import { KeyValueGrid, RichText, SectionCard } from '@/components/shared/content-blocks';
import { getCollegeDetail } from '@/services/college.service';
import { formatCompactINR } from '@/lib/utils';
import { safeMapEmbedUrl } from '@/lib/map-embed';
import { getCampusFacilityFallback, hasAdminFacilities } from '@/lib/campus-facility-evidence';
import { CampusFacilityEvidenceList } from '@/components/colleges/campus-facility-evidence';

export default async function CollegeFacilitiesPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;
    const detail = await getCollegeDetail(slug);
    if (!detail || 'redirectTo' in detail) notFound();
    const { college } = detail;
    const mapEmbed = safeMapEmbedUrl(college.mapEmbedUrl);
    const facilityEvidence = getCampusFacilityFallback(college) ?? getNonrankedCampusLibraryGap(college) ?? getNonrankedCampusFacilityGap6(college);
    const publishedFacilities = hasAdminFacilities(college);
    const rankedCampusServices = facilityEvidence?.items.length ? [] : getRankedCampusServices(college);
    const rankedCampusLibrary = getRankedCampusLibraryEvidenceCohort3(college);
    const rankedCampusLibrary4 = getRankedCampusLibraryEvidenceCohort4(college);
    const rankedCampusLibrary5 = getRankedCampusLibraryEvidenceCohort5(college);
    const rankedCampusLibrary6 = getRankedCampusLibraryEvidenceCohort6(college);
    const rankedCampusLibrary7 = getRankedCampusLibraryEvidenceCohort7(college);
    const rankedCampusLibrary8 = getRankedCampusLibraryEvidenceCohort8(college);
    const rankedCampusLibrary9 = getRankedCampusLibraryEvidenceCohort9(college);
    const rankedCampusLibrary10 = getRankedCampusLibraryEvidenceCohort10(college);
    const hasResidenceSource = facilityEvidence?.items.some((item) => item.kind === 'residence');

    return (
        <div className="space-y-4">
            <SectionCard title="Campus facilities" icon="Building2">
                {publishedFacilities ? (
                    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                        {college.facilities.filter((facility) => facility.trim()).map((facility) => (
                            <li
                                key={facility}
                                className="rounded-[10px] border border-line bg-muted/50 px-3 py-2.5 text-[12px] font-semibold text-ink"
                            >
                                {facility}
                            </li>
                        ))}
                    </ul>
                ) : facilityEvidence?.items.length ? (
                    <CampusFacilityEvidenceList evidence={facilityEvidence} />
                ) : (rankedCampusServices.length || rankedCampusLibrary.length || rankedCampusLibrary4.length || rankedCampusLibrary5.length || rankedCampusLibrary6.length || rankedCampusLibrary7.length || rankedCampusLibrary8.length) ? (
                    <p className="text-[13px] text-ink-soft">Review the institution-issued campus information below.</p>
                ) : (
                    <p className="text-[13px] text-ink-soft">Verified facility details are not published on this profile. Check the institution’s official website for campus facilities.</p>
                )}
            </SectionCard>

            <RankedCampusServicesPanel rows={rankedCampusServices} />
            <RankedCampusServicesPanel rows={rankedCampusLibrary} reviewedOn={rankedCampusLibraryEvidenceCohort3ReviewedOn} />
            <RankedCampusServicesPanel rows={rankedCampusLibrary4} reviewedOn={rankedCampusLibraryEvidenceCohort4ReviewedOn} />
            <RankedCampusServicesPanel rows={rankedCampusLibrary5} reviewedOn={rankedCampusLibraryEvidenceCohort5ReviewedOn} />
            <RankedCampusServicesPanel rows={rankedCampusLibrary6} reviewedOn={rankedCampusLibraryEvidenceCohort6ReviewedOn} />
            <RankedCampusServicesPanel rows={rankedCampusLibrary7} reviewedOn={rankedCampusLibraryEvidenceCohort7ReviewedOn} />
            <RankedCampusServicesPanel rows={rankedCampusLibrary8} reviewedOn={rankedCampusLibraryEvidenceCohort8ReviewedOn} />
            <RankedCampusServicesPanel rows={rankedCampusLibrary9} reviewedOn={rankedCampusLibraryEvidenceCohort9ReviewedOn} />
            <RankedCampusServicesPanel rows={rankedCampusLibrary10} reviewedOn={rankedCampusLibraryEvidenceCohort10ReviewedOn} />
            <NonrankedStudentSupportReferencesPanel rows={getNonrankedStudentSupportReferences(college,'facility')} />
            <NirfAccessibilityPanel evidence={getNirfAccessibilityEvidence(college)} />
            <SectionCard title="Hostel & accommodation" icon="Home">
                <KeyValueGrid
                    columns={3}
                    items={[
                        { label: 'Hostel', value: college.hostelAvailable === true ? 'Listed on profile; confirm allotment' : hasResidenceSource ? 'Institution describes housing; allotment not verified' : 'Not verified' },
                        { label: 'Hostel fee (from)', value: formatCompactINR(college.hostelFeeRange?.min) },
                        { label: 'Hostel fee (up to)', value: formatCompactINR(college.hostelFeeRange?.max) },
                    ]}
                />
            </SectionCard>

            <SectionCard title="Faculty" icon="Users">
                <KeyValueGrid
                    columns={3}
                    className="mb-3"
                    items={[
                        { label: 'Total faculty', value: college.totalFaculty?.toLocaleString('en-IN') ?? '—' },
                        { label: 'Student-faculty ratio', value: college.facultyStudentRatio ?? '—' },
                        { label: 'Total students', value: college.totalStudents?.toLocaleString('en-IN') ?? '—' },
                    ]}
                />
                <RichText html={college.facultyHtml} />
            </SectionCard>

            {mapEmbed ? (
                <SectionCard title="Location" icon="MapPin">
                    <div className="aspect-video w-full overflow-hidden rounded-[12px] border border-line">
                        <iframe
                            src={mapEmbed}
                            title={`${college.name} location map`}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="h-full w-full"
                        />
                    </div>
                </SectionCard>
            ) : (
                <SectionCard title="Location" icon="MapPin">
                    <p className="text-[13px] text-ink-soft">{college.address ?? `${college.cityName}, ${college.stateName}`}</p>
                </SectionCard>
            )}
        </div>
    );
}
