import { HistoricalPgProfileLink } from '@/components/colleges/historical-pg-profile-link';
import { GujaratMbaCollegeSourceEvidence } from '@/components/shared/gujarat-mba-source-linkage';
import { CutnMcomCollegeSourceEvidence } from '@/components/shared/cutn-mcom-source-linkage';
import { GeneralZeroLinkProgrammeReference } from '@/components/colleges/general-zero-link-programme-reference';
import { DentalMedicalRankedProgrammeReference } from '@/components/colleges/dental-medical-ranked-programme-reference';
import { PharmacyRankedProgrammeReference } from '@/components/colleges/pharmacy-ranked-programme-reference';
import { UniversityHyderabadProgrammeReview } from '@/components/colleges/university-hyderabad-programme-review';
import { RankedProgrammeFeeReview } from '@/components/colleges/ranked-programme-fee-review';
import { RlbcauUgProgrammeEvidence } from '@/components/colleges/rlbcau-ug-programme-evidence';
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
import { CompareProgrammeButton } from '@/components/colleges/programme-comparison-selection';
import { LawProgrammeEvidenceCohort2 } from '@/components/colleges/law-programme-evidence-cohort2';
import { ManagementProgrammeEvidence } from '@/components/colleges/management-programme-evidence';
import { JoSaaBTechProgrammeEvidence } from '@/components/colleges/josaa-btech-programme-evidence';
import { NmcPgProgrammeEvidence } from '@/components/colleges/nmc-pg-programme-evidence';
import { ClatProgrammeProspectusEvidence } from '@/components/colleges/clat-programme-prospectus-evidence';
import { InstitutionProspectusEvidence } from '@/components/colleges/institution-prospectus-evidence';
import { resolveProgrammeFeeSchedules } from '@/lib/programme-fee-fallback';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { notFound } from 'next/navigation';
import { CtaBanner, SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { SafeLink } from '@/components/shared/safe-link';
import { getCollegeDetail, getCollegeDetailCourses, checkCollegeProgrammeRelations } from '@/services/college.service';
import { formatDate } from '@/lib/utils';
import { safeCollegeWebsite } from '@/lib/college-contact-safety';
import { GuideFacts, recordedGuideAmount } from '@/components/shared/guide-content';
import { collegeProgrammeAnchor, safeRecordedProgrammeSource } from '@/components/courses/course-college-option';
import { safeProgrammeReviewedDay } from '@/lib/programme-source-policy';
import { plannerCatalogueHref } from '@/lib/planner-catalogue';
import { ProgrammeFeeScheduleLink } from '@/components/colleges/programme-fee-schedules';
import { NongovernmentRegulatedProgrammeEvidence } from '@/components/colleges/nongovernment-regulated-programme-evidence';
import { getNongovernmentRegulatedProgrammeEvidence } from '@/lib/nongovernment-regulated-programme-evidence';
import { ProgrammeRecognitionEvidence } from '@/components/colleges/programme-recognition-evidence';
import { getProgrammeRecognitionEvidence } from '@/lib/programme-recognition-evidence';
import { OfficialProgrammeReferences } from '@/components/colleges/official-programme-references';
import { resolveProgrammeReferences, matchReviewedProgrammeInstitution } from '@/lib/programme-reference-fallback';
import { ProgrammeCurriculumSources } from '@/components/colleges/programme-curriculum-sources';
import { getProgrammeCurriculumSources } from '@/lib/programme-curriculum-sources';

export default async function CollegeCoursesPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;
    const detail = await getCollegeDetail(slug);
    if (!detail || 'redirectTo' in detail) notFound();

    const { college } = detail;
    const courses = await getCollegeDetailCourses(String(college._id));
    const groups = new Map<string, typeof courses>();
    for (const course of courses) {
        const level = course.level || 'Level not recorded';
        const rows = groups.get(level) || [];
        rows.push(course);
        groups.set(level, rows);
    }
    const levels = Array.from(groups.entries());
    const sourced = courses.filter((course) => safeRecordedProgrammeSource(course.provenance?.programmeSourceUrl,course.provenance?.sourceId)).length;
    const websiteHref = safeCollegeWebsite(college.contact?.website);
    const scheduleCounts = new Map(courses.map((course) => [String(course._id), resolveProgrammeFeeSchedules(college, course).schedules.length]));
    const recognition = getProgrammeRecognitionEvidence(college, courses);
    const comparisonInstitution = matchReviewedProgrammeInstitution(college);
    const programmeReferences = await resolveProgrammeReferences(college, courses, (id) => checkCollegeProgrammeRelations(id));
    const regulatedProgrammeSources = getNongovernmentRegulatedProgrammeEvidence(college,courses,programmeReferences);
    const curriculumSources = getProgrammeCurriculumSources(college, courses, programmeReferences);

    return (
        <div className="space-y-4">
            <HistoricalPgProfileLink college={college} />
            <InstitutionProspectusEvidence college={college} view="courses" />
            <ClatProgrammeProspectusEvidence college={college} view="courses" />
            <NmcPgProgrammeEvidence college={college} view="courses" />
            <ManagementProgrammeEvidence college={college} view="courses" />
            <RankedProgrammeFeeReview college={college} view="courses" activeProgrammeCount={courses.length} />
            <PharmacyRankedProgrammeReference college={college} view="courses" activeProgrammeCount={courses.length} />
            <DentalMedicalRankedProgrammeReference college={college} view="courses" activeProgrammeCount={courses.length} />
            <GeneralZeroLinkProgrammeReference college={college} view="courses" activeProgrammeCount={courses.length} />
            <CutnMcomCollegeSourceEvidence college={college} activeProgrammeCount={courses.length} />
            <GujaratMbaCollegeSourceEvidence college={college} activeProgrammeCount={courses.length} />
            <LawProgrammeEvidenceCohort2 college={college} view="courses" />
            <PharmacyAlliedProgrammeEvidence college={college} view="courses" />
            <DesignAgricultureProgrammeEvidence college={college} view="courses" />
            <GeneralDegreeProgrammeEvidence college={college} view="courses" />
            <TeacherSocialProgrammeEvidence college={college} view="courses" />
            <VocationalProgrammeEvidence college={college} view="courses" />
            <ActiveClinicalProgrammeEvidence college={college} view="courses" />
            <SpecializedFoodProgrammeEvidence college={college} view="courses" />
            <ArchitectureDesignProgrammeEvidence college={college} view="courses" />
            <ManagementCurriculumProgrammeEvidence college={college} view="courses" />
            <HealthSciencesProgrammeEvidence college={college} view="courses" />
            <LegalUgProgrammeEvidence college={college} view="courses" />
            <AgricultureUgProgrammeEvidence college={college} view="courses" />
            <IitKanpurUgProgrammeEvidence college={college} view="courses" />
            <SpecializedManagementProgrammeEvidence college={college} view="courses" />
            <NitTrichyUgProgrammeEvidence college={college} view="courses" />
            <EngineeringSpecializedProgrammeEvidence college={college} view="courses" />
            <UniversityHyderabadProgrammeReview college={college} />
            <FisheriesPgProgrammeEvidence college={college} view="courses" />
            <IitDelhiUgProgrammeEvidence college={college} view="courses" />
            <IitBombayUgProgrammeEvidence college={college} view="courses" />
            <IitMadrasUgProgrammeEvidence college={college} view="courses" />
            <RlbcauUgProgrammeEvidence college={college} view="courses" />
            <JoSaaBTechProgrammeEvidence college={college} view="courses" />
            <div className="rounded-2xl border border-navy-100 bg-white p-4">
                <h2 className="text-base font-extrabold text-navy-900">Research your programme</h2>
                <p className="mt-1 text-sm text-ink-soft">Check the exact institution’s programme, official admission route and applicable fee notice before deciding.</p>
                {/* Keep known hash entries in the App Router history; IntentLink disables fragment prefetch. */}
                <nav aria-label="Programme evidence sections" className="mt-3 flex flex-wrap gap-2">
                    {[
                        ...(courses.length ? [{ label: 'Programme records', href: '#programme-records' }] : []),
                        ...(programmeReferences.length ? [{ label: 'Official programme references', href: '#programme-references' }] : []),
                        ...(curriculumSources.length ? [{ label: 'Curriculum sources', href: '#programme-curriculum' }] : []),
                        ...(regulatedProgrammeSources.length ? [{ label: 'Regulator & admission policy', href: '#regulated-programme-policy' }] : []),
                        ...(recognition.length ? [{ label: 'Recognition evidence', href: '#programme-recognition' }] : []),
                        { label: 'Fee schedules', href: `/colleges/${college.slug}/fees` },
                        { label: 'Admissions', href: `/colleges/${college.slug}/admissions` },
                        { label: 'Review in planner', href: plannerCatalogueHref(college.slug) },
                        { label: 'Compare colleges', href: `/compare-colleges?colleges=${encodeURIComponent(college.slug)}` },
                    ].map(({ label, href }) => <Link key={href} href={href} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-xs font-bold text-navy-700">{label}</Link>)}
                </nav>
            </div>
            <SectionCard
                id="programme-records"
                title={`Courses & fees at ${college.shortName ?? college.name}`}
                icon="GraduationCap"
                description={`${courses.length} published programme records across ${levels.length} levels · ${sourced} with a recorded programme source. This may not be the complete institution catalogue.`}
            >
                {courses.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-line bg-muted/40 p-5 text-sm">
                        <p className="font-extrabold text-navy-900">No published programmes yet</p>
                        <p className="mt-1 leading-relaxed text-ink-soft">{programmeReferences.length ? 'No stored catalogue programme records are available, but exact institution-linked official programme references are shown below. Check the current admission cycle; these references are not active application records.' : 'This is a gap in our catalogue, not evidence the college has no courses. Check the institution for its complete offer.'}</p>
                        {programmeReferences.length ? <Link href="#programme-references" className="mt-3 inline-flex min-h-11 items-center font-bold text-navy-700 underline underline-offset-2">Explore official programme references →</Link> : null}
                        {websiteHref ? <SafeLink href={websiteHref} className="mt-3 min-h-11 font-semibold text-navy-700 underline underline-offset-2">Institution website (recorded)</SafeLink> : null}
                    </div>
                ) : (
                    <div className="min-w-0 space-y-6">
                        <div className="rounded-2xl border border-navy-100 bg-navy-50/60 p-4">
                            <p className="text-sm font-bold text-navy-900">Check the evidence before applying</p>
                            <p className="mt-1 text-xs leading-relaxed text-ink-soft">Recorded fees, seat counts, dates and admission status may be incomplete or stale. Confirm the current admissions cycle on the linked institution pages. An unrecorded value is not a zero or a closed application.</p>
                            <Link href={plannerCatalogueHref(college.slug)} className="mt-2 inline-flex min-h-10 items-center text-xs font-bold text-navy-700 underline underline-offset-2">Organise your application deadlines →</Link>
                        </div>
                        {levels.length > 1 ? (
                            <nav aria-label="Programme levels" className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-semibold text-ink-soft">Jump to level:</span>
                                {levels.map(([level, rows], index) => <Link key={level} href={`#programme-level-${index}`} className="inline-flex min-h-11 items-center gap-2 rounded-pill border border-line bg-white px-3 text-xs font-bold text-navy-700 hover:bg-navy-50">{level}<span className="text-ink-soft">{rows.length}</span></Link>)}
                            </nav>
                        ) : null}
                        {levels.map(([level, rows], index) => (
                            <div key={level} id={`programme-level-${index}`} role="region" aria-labelledby={`programme-level-${index}-title`} tabIndex={-1} className="min-w-0 scroll-mt-[var(--college-profile-anchor-margin,112px)] rounded-xl focus-visible:outline-2 focus-visible:outline-navy-600">
                                <h3 id={`programme-level-${index}-title`} className="mb-3 flex items-center gap-2 border-b border-line pb-2 text-base font-extrabold text-navy-800">
                                    {level}
                                    <Badge tone="neutral">{rows.length}</Badge>
                                </h3>
                                <div className="grid min-w-0 gap-3 xl:grid-cols-2">
                                    {rows.map((row) => {
                                        const programme = safeRecordedProgrammeSource(row.provenance?.programmeSourceUrl,row.provenance?.sourceId);
                                        const comparisonEligible = comparisonInstitution && comparisonInstitution.sourceId === row.provenance?.sourceId
                                            && comparisonInstitution.programmes.some(p => p.programmeName === row.courseName && p.programmeSourceUrl === row.provenance?.programmeSourceUrl
                                                && p.admissionsUrl === row.provenance?.admissionsUrl && p.retrievedOn === row.provenance?.retrievedOn);
                                        const admissions = safeRecordedProgrammeSource(row.provenance?.admissionsUrl,row.provenance?.sourceId,'admissions');
                                        const reviewed = programme || admissions ? formatDate(safeProgrammeReviewedDay(row.provenance?.retrievedOn)) : '—';
                                        const deadline = formatDate(row.applicationDeadline);
                                        return (
                                            <article id={collegeProgrammeAnchor(String(row._id))} aria-labelledby={collegeProgrammeAnchor(String(row._id)) + '-title'} tabIndex={-1} key={String(row._id)} className="min-w-0 scroll-mt-[var(--college-profile-anchor-margin,128px)] rounded-2xl border border-line bg-white p-4 focus-visible:outline-2 focus-visible:outline-navy-600">
                                                <h4 id={collegeProgrammeAnchor(String(row._id)) + '-title'} className="break-words text-base font-extrabold text-navy-900">{row.courseName?.trim() || 'Programme title not recorded'}</h4>
                                                <p className="mt-1 text-xs text-ink-soft">{row.durationLabel || 'Duration not recorded'} · {row.studyMode || 'Mode not recorded'}</p>
                                                <GuideFacts className="mt-3" items={[
                                                    { label: 'Recorded annual fee', value: recordedGuideAmount(row.annualFee, 'INR') },
                                                    { label: 'Recorded total fee', value: recordedGuideAmount(row.totalFee, 'INR') },
                                                    { label: 'Recorded admission deadline', value: deadline === '—' ? 'Not recorded' : deadline },
                                                    { label: 'Seats recorded', value: typeof row.totalSeats === 'number' && Number.isInteger(row.totalSeats) && row.totalSeats >= 0 ? row.totalSeats : 'Not recorded' },
                                                    { label: 'Admission status (recorded)', value: row.admissionOpen === true ? 'Reported open' : row.admissionOpen === false ? 'Reported closed' : 'Check admissions' },
                                                ]} />
                                                <div className="mt-2"><ProgrammeFeeScheduleLink collegeSlug={college.slug} id={String(row._id)} count={scheduleCounts.get(String(row._id)) ?? 0} /></div>
                                                <p className="mt-1 text-xs text-ink-soft">Confirm current fees, dates and admission status with the institution.</p>
                                                <div className="mt-3 flex flex-wrap gap-2">
                                                    <SafeLink href={programme} className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold text-navy-700" fallback={<span className="text-xs text-ink-soft">Programme source not recorded</span>}>Programme source</SafeLink>
                                                    <SafeLink href={admissions} className="min-h-11 rounded-xl bg-navy px-3 text-sm font-semibold text-white" fallback={<span className="text-xs text-ink-soft">Admissions source not recorded</span>}>Admissions source</SafeLink>
                                                </div>
                                                {comparisonEligible && programme && reviewed !== '—' ? <div className="mt-2"><CompareProgrammeButton id={String(row._id)} programmeName={row.courseName?.trim() || 'Programme title not recorded'} institutionName={college.name} /></div> : null}
                                                {reviewed !== '—' && <p className="mt-2 text-xs text-ink-soft">Source reviewed {reviewed}</p>}
                                            </article>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </SectionCard>

            {programmeReferences.length > 0 && <div id="programme-references" className="scroll-mt-28"><OfficialProgrammeReferences programmes={programmeReferences} /></div>}
            {curriculumSources.length > 0 && <div id="programme-curriculum" className="scroll-mt-28"><ProgrammeCurriculumSources rows={curriculumSources} sourceOnly={courses.length === 0} /></div>}
            {regulatedProgrammeSources.length > 0 && <div id="regulated-programme-policy" className="scroll-mt-28"><NongovernmentRegulatedProgrammeEvidence rows={regulatedProgrammeSources} /></div>}
            {recognition.length > 0 && <div id="programme-recognition" className="scroll-mt-28"><ProgrammeRecognitionEvidence rows={recognition} /></div>}

            {courses.length > 0 ? <SectionCard title="Explore related courses" icon="BookOpen" description="Search the wider course directory for comparable programmes. These searches are not institution-specific admissions pages.">
                <div className="flex flex-wrap gap-1.5">
                    {Array.from(new Set(courses.map((c) => c.courseName))).map((name) => (
                        <Link
                            key={name}
                            href={`/courses?q=${encodeURIComponent(name)}`}
                            className="chip"
                        >
                            {name}
                        </Link>
                    ))}
                </div>
            </SectionCard> : null}

            <CtaBanner
                title="Need help choosing between these programmes?"
                description="A counsellor can compare eligibility, fees and outcomes with you — free of cost."
                ctaLabel="Talk to a counsellor"
                ctaUrl={`/book-counselling?college=${college.slug}`}
                tone="teal"
            />
        </div>
    );
}
