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
import { getNonrankedAdmissionHandbookReference } from '@/lib/nonranked-admission-handbook-references';
import { NonrankedAdmissionHandbookReferencePanel } from '@/components/colleges/nonranked-admission-handbook-reference';
import { SpecializedFoodProgrammeEvidence } from '@/components/colleges/specialized-food-programme-evidence';
import { ActiveClinicalProgrammeEvidence } from '@/components/colleges/active-clinical-programme-evidence';
import { VocationalProgrammeEvidence } from '@/components/colleges/vocational-programme-evidence';
import { TeacherSocialProgrammeEvidence } from '@/components/colleges/teacher-social-programme-evidence';
import { GeneralDegreeProgrammeEvidence } from '@/components/colleges/general-degree-programme-evidence';
import { DesignAgricultureProgrammeEvidence } from '@/components/colleges/design-agriculture-programme-evidence';
import { RankedAdmissionNoticesPanel } from '@/components/colleges/ranked-admission-notices';
import { getRankedAdmissionNotices } from '@/lib/ranked-admission-notices';
import { PharmacyAlliedProgrammeEvidence } from '@/components/colleges/pharmacy-allied-programme-evidence';
import { RankedContactReferencesPanel } from '@/components/colleges/ranked-contact-references';
import { getRankedContactReferences } from '@/lib/ranked-contact-references';
import { LawProgrammeEvidenceCohort2 } from '@/components/colleges/law-programme-evidence-cohort2';
import { ManagementProgrammeEvidence } from '@/components/colleges/management-programme-evidence';
import { InstitutionSeatEvidencePanel } from '@/components/colleges/institution-seat-evidence';
import { getInstitutionSeatEvidence } from '@/lib/institution-seat-evidence';
import { NmcPgProgrammeEvidence } from '@/components/colleges/nmc-pg-programme-evidence';
import { EngineeringFeeCohort2Evidence } from '@/components/colleges/engineering-fee-cohort2-evidence';
import { JoSaaBTechProgrammeEvidence } from '@/components/colleges/josaa-btech-programme-evidence';
import { ClatProgrammeProspectusEvidence } from '@/components/colleges/clat-programme-prospectus-evidence';
import { InstitutionProspectusEvidence } from '@/components/colleges/institution-prospectus-evidence';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { notFound } from 'next/navigation';
import { CtaBanner, RichText, SectionCard } from '@/components/shared/content-blocks';
import { getCollegeDetail, getCollegeDetailCourses, getCollegeExamLinks } from '@/services/college.service';
import { formatDate } from '@/lib/utils';
import { SafeLink } from '@/components/shared/safe-link';
import { safeCollegeWebsite } from '@/lib/college-contact-safety';
import { safeRecordedProgrammeSource, safeProgrammeReviewedDay } from '@/lib/programme-source-policy';
import { InstitutionAdmissionContacts } from '@/components/colleges/institution-admission-contacts';
import { getInstitutionContactEvidence } from '@/lib/institution-contact-evidence';
import { CollegeAdmissionNotices } from '@/components/colleges/college-admission-notices';
import { collegeAdmissionNotices } from '@/lib/college-admission-notices';

const actionClass = 'flex min-h-11 items-center rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-navy-700 hover:border-navy-200 hover:bg-navy-50';

export default async function CollegeAdmissionsPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;
    const detail = await getCollegeDetail(slug);
    if (!detail || 'redirectTo' in detail) notFound();

    const { college } = detail;
    const handbookReference = getNonrankedAdmissionHandbookReference(college);
    const institutionContacts = getInstitutionContactEvidence(college);
    const notices = collegeAdmissionNotices(college);
    const [courseResult, examResult] = await Promise.allSettled([
        getCollegeDetailCourses(String(college._id)),
        getCollegeExamLinks((college.examsAccepted ?? []).map(String)),
    ]);
    const courses = courseResult.status === 'fulfilled' ? courseResult.value : [];
    const exams = examResult.status === 'fulfilled' ? examResult.value : [];
    const base = `/colleges/${college.slug}`;
    const website = safeCollegeWebsite(college.contact?.website);

    return (
        <div className="min-w-0 space-y-4">
            <InstitutionProspectusEvidence college={college} view="admissions" />
            <ClatProgrammeProspectusEvidence college={college} view="admissions" />
            <InstitutionSeatEvidencePanel evidence={getInstitutionSeatEvidence(college)} />
            <NmcPgProgrammeEvidence college={college} view="admissions" />
            <ManagementProgrammeEvidence college={college} view="admissions" />
            <RankedProgrammeFeeReview college={college} view="admissions" activeProgrammeCount={courseResult.status === "fulfilled" ? courses.length : null} />
            <PharmacyRankedProgrammeReference college={college} view="admissions" activeProgrammeCount={courseResult.status === "fulfilled" ? courses.length : null} />
            <DentalMedicalRankedProgrammeReference college={college} view="admissions" activeProgrammeCount={courseResult.status === "fulfilled" ? courses.length : null} />
            <GeneralZeroLinkProgrammeReference college={college} view="admissions" activeProgrammeCount={courseResult.status === "fulfilled" ? courses.length : null} />
            <LawProgrammeEvidenceCohort2 college={college} view="admissions" />
            <PharmacyAlliedProgrammeEvidence college={college} view="admissions" />
            <DesignAgricultureProgrammeEvidence college={college} view="admissions" />
            <GeneralDegreeProgrammeEvidence college={college} view="admissions" />
            <TeacherSocialProgrammeEvidence college={college} view="admissions" />
            <VocationalProgrammeEvidence college={college} view="admissions" />
            <ActiveClinicalProgrammeEvidence college={college} view="admissions" />
            <SpecializedFoodProgrammeEvidence college={college} view="admissions" />
            <ArchitectureDesignProgrammeEvidence college={college} view="admissions" />
            <ManagementCurriculumProgrammeEvidence college={college} view="admissions" />
            <HealthSciencesProgrammeEvidence college={college} view="admissions" />
            <LegalUgProgrammeEvidence college={college} view="admissions" />
            <AgricultureUgProgrammeEvidence college={college} view="admissions" />
            <IitKanpurUgProgrammeEvidence college={college} view="admissions" />
            <SpecializedManagementProgrammeEvidence college={college} view="admissions" />
            <NitTrichyUgProgrammeEvidence college={college} view="admissions" />
            <EngineeringSpecializedProgrammeEvidence college={college} view="admissions" />
            <UniversityHyderabadProgrammeReview college={college} />
            <FisheriesPgProgrammeEvidence college={college} view="admissions" />
            <IitDelhiUgProgrammeEvidence college={college} view="admissions" />
            <IitBombayUgProgrammeEvidence college={college} view="admissions" />
            <IitMadrasUgProgrammeEvidence college={college} view="admissions" />
            <RlbcauUgProgrammeEvidence college={college} view="admissions" />
            {handbookReference && <NonrankedAdmissionHandbookReferencePanel reference={handbookReference} />}
            <JoSaaBTechProgrammeEvidence college={college} view="admissions" />
            <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5" aria-labelledby="admissions-heading">
                <p className="text-xs font-bold uppercase tracking-wide text-navy-700">Application guide</p>
                <h2 id="admissions-heading" className="mt-2 font-display text-xl font-extrabold text-navy-900">Prepare your application</h2>
                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-soft">Start with the institution’s current programme eligibility and selection rules, then confirm deadlines and costs. Recorded catalogue fields and reviewed notice dates do not verify live availability.</p>
                <nav aria-label="Application research shortcuts" className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    <Link href={`${base}/courses`} className={actionClass}>Explore programmes & fees →</Link>
                    <Link href={`${base}/cutoff`} className={actionClass}>Check historical cut-offs →</Link>
                    <Link href="/admission-calendar" className={actionClass}>Exam & scholarship calendar →</Link>
                    <Link href="/admission-planner" className={actionClass}>Organise my deadlines →</Link>
                </nav>
                <SafeLink href={website} className="mt-3 min-h-11 text-sm font-semibold text-navy-700 underline underline-offset-2" fallback={<p className="mt-3 text-xs text-ink-soft">Institution website not recorded. Check the reviewed sources below or search the institution directly.</p>}>Institution website (recorded)</SafeLink>
            </section>

            <SectionCard title="Admission process" icon="Route">
                {college.admissionsHtml ? <RichText html={college.admissionsHtml} /> : <p className="text-sm text-ink-soft">The current admission process is not independently verified. Follow the institution’s official admissions information before applying.</p>}
            </SectionCard>

            <CollegeAdmissionNotices notices={notices} />
            <RankedAdmissionNoticesPanel rows={getRankedAdmissionNotices(college)} />
            <InstitutionAdmissionContacts rows={institutionContacts} />
            <RankedContactReferencesPanel rows={getRankedContactReferences(college)} />

            <SectionCard title="Eligibility" icon="ShieldCheck">
                {college.eligibilityHtml ? <RichText html={college.eligibilityHtml} /> : <p className="text-sm text-ink-soft">Programme-specific eligibility is not yet verified. Confirm requirements with the institution.</p>}
            </SectionCard>

            <EngineeringFeeCohort2Evidence college={college} view="admissions" />

            <SectionCard title="Entrance exams accepted" icon="FileText">
                {exams.length > 0 ? <ul className="grid gap-2 sm:grid-cols-2">
                    {exams.map((exam) => (
                        <li key={exam.id} className="min-w-0">
                            <Link href={`/exams/${exam.slug}`} className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-line px-3 py-2.5 hover:border-navy-200 hover:bg-muted/60">
                                <span className="min-w-0 break-words">
                                    <span className="block text-sm font-bold text-ink">{exam.shortName}</span>
                                    <span className="block text-xs text-ink-soft">{exam.name}</span>
                                </span>
                                <span className="shrink-0 text-xs font-bold text-navy-600">Details →</span>
                            </Link>
                        </li>
                    ))}
                </ul> : <p className="text-sm text-ink-soft">{examResult.status === 'rejected' ? 'Entrance exam links could not be loaded.' : 'No entrance exam links are available in this view.'} This does not mean an entrance exam is unnecessary.</p>}
                <p className="mt-3 text-xs text-ink-soft">Accepted exams and score requirements can differ by programme and cycle.</p>
            </SectionCard>

            <SectionCard title="Recorded programme application fields" icon="CalendarDays">
                <p className="text-sm leading-relaxed text-ink-soft">These catalogue entries may not identify the admission cycle, original deadline time or date last confirmed. An open or closed value is a recorded flag, not live status. Check the issuer for the current cycle.</p>
                {courses.length === 0 ? <p className="mt-3 rounded-xl bg-muted/40 p-3 text-sm text-ink-soft">{courseResult.status === 'rejected' ? 'Programme application records could not be loaded.' : 'No programme application records are available in this view.'} Other deadlines may exist. Consult the institution or the <Link href="/institution-admission-notices" className="font-semibold text-navy-700 underline">reviewed admission notice directory</Link>.</p> : <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                    {courses.map(row => {
                        const source = safeRecordedProgrammeSource(row.provenance?.admissionsUrl,row.provenance?.sourceId,'admissions');
                        const checkedOn=source?safeProgrammeReviewedDay(row.provenance?.retrievedOn):undefined;
                        const deadline = formatDate(row.applicationDeadline);
                        return <li key={String(row._id)} className="min-w-0 rounded-xl border border-line p-4">
                            <h3 className="break-words text-sm font-bold text-ink">{row.courseName}</h3>
                            <dl className="mt-3 space-y-2 text-sm">
                                <div><dt className="text-xs text-ink-soft">Recorded admission flag</dt><dd className="font-semibold text-ink">{row.admissionOpen === true ? 'Reported open — recheck' : row.admissionOpen === false ? 'Reported closed — recheck' : 'Not recorded'}</dd></div>
                                <div><dt className="text-xs text-ink-soft">Recorded deadline (India date)</dt><dd className="font-semibold text-ink">{deadline === '—' ? 'Not recorded' : deadline}</dd></div>
                            </dl>
                            {source ? <SafeLink href={source} className="mt-3 min-h-11 text-sm font-semibold text-navy-700 underline">Recorded programme admissions source</SafeLink> : website ? <SafeLink href={website} className="mt-3 min-h-11 text-sm font-semibold text-navy-700 underline">Institution website (programme link unavailable)</SafeLink> : <p className="mt-3 text-xs text-ink-soft">Programme admissions source not recorded.</p>}
                            {checkedOn && <p className="text-xs text-ink-soft">Programme source retrieved <time dateTime={checkedOn}>{checkedOn}</time>; flag and deadline not independently confirmed here.</p>}
                        </li>;
                    })}
                </ul>}
            </SectionCard>

            <CtaBanner title="Get help preparing your application" description="Request counselling to discuss the programme, entrance requirements and documents. The institution makes admissions decisions." ctaLabel="Request free counselling" ctaUrl={`/book-counselling?college=${college.slug}`} />
        </div>
    );
}
