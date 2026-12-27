import { getNonrankedCampusFacilityGap6 } from '@/lib/nonranked-campus-references';
import { getNonrankedCampusLibraryGap } from '@/lib/nonranked-campus-library-gap';
import { getRankedPlacementGapEvidence } from '@/lib/ranked-placement-gap-evidence';
import { InstitutionRecognitionEvidencePanel } from '@/components/colleges/institution-recognition-evidence';
import { getInstitutionRecognitionEvidence } from '@/lib/institution-recognition-evidence';
import { NirfStudentStrengthPanel } from '@/components/colleges/nirf-student-strength-evidence';
import { getNirfStudentStrengthEvidence } from '@/lib/nirf-student-strength-evidence';
import { resolveProgrammeFeeSchedules } from '@/lib/programme-fee-fallback';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { notFound } from 'next/navigation';
import { CtaBanner, DataNotice, FaqAccordion, RichText, SectionCard } from '@/components/shared/content-blocks';
import { Badge, RatingStars } from '@/components/ui/primitives';
import { SafeLink } from '@/components/shared/safe-link';
import { getCollegeDetail, getCollegeDetailCourses, getCollegeExamLinks, getCollegeOverviewLists } from '@/services/college.service';
import { safeCollegePhone, safeCollegeMailbox, safeCollegeWebsite } from '@/lib/college-contact-safety';
import { safeRecordedProgrammeSource, safeProgrammeReviewedDay } from '@/lib/programme-source-policy';
import { CollegeDecisionPanel } from '@/components/colleges/college-decision-panel';
import { PublicRankingTable } from '@/components/colleges/public-ranking-table';
import { ProgrammeFeeScheduleLink } from '@/components/colleges/programme-fee-schedules';
import { formatCompactINR, formatDate } from '@/lib/utils';
import { JsonLd, buildFaqJsonLd } from '@/lib/seo/json-ld';
import { comparisonSourceStatus } from '@/lib/college-comparison';
import { getNirfPlacementFallback, hasPublishedPlacementData } from '@/lib/nirf-placement-evidence';
import { getCampusFacilityFallback, hasAdminFacilities } from '@/lib/campus-facility-evidence';
import { recordedGuideAmount } from '@/components/shared/guide-content';
import { isBlankHtml } from '@/lib/html/policy';

const recorded = (value?: number | null) => typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? formatCompactINR(value) : 'Not recorded';

function ProfileFacts({ items, className = '' }: { items: { label: string; value: string | number }[]; className?: string }) {
    return (
        <dl className={`grid grid-cols-2 gap-2 ${className}`}>
            {items.map((item) => (
                <div key={item.label} className="min-w-0 rounded-xl border border-line bg-muted/45 p-3">
                    <dt className="break-words text-xs font-medium text-ink-soft">{item.label}</dt>
                    <dd className="mt-1 break-words text-sm font-bold text-ink">{item.value}</dd>
                </div>
            ))}
        </dl>
    );
}

export default async function CollegeOverviewPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;
    const detail = await getCollegeDetail(slug);
    if (!detail || 'redirectTo' in detail) notFound();

    const { college } = detail;
    const recognitionEvidence = getInstitutionRecognitionEvidence(college);
    // The FAQ is rendered only on the overview, never by the shared tab layout.
    const isDemonstration = comparisonSourceStatus(college.isVerified, college.dataSourceNote) === 'demonstration';
    const faqJson = !isDemonstration
        ? buildFaqJsonLd(college.faqs ?? []) : null;
    const [courses, exams, { reviews, similar, rankings }] = await Promise.all([
        getCollegeDetailCourses(String(college._id)),
        getCollegeExamLinks((college.examsAccepted ?? []).map(String)),
        getCollegeOverviewLists({ _id: college._id, name: college.name, state: college.state, categories: college.categories }),
    ]);

    // Resolved once so the Contact card can decide whether to render the row at
    // all — an unsafe or empty value must not leave an empty bullet behind.
    const websiteHref = safeCollegeWebsite(college.contact?.website);
    const phoneContact=safeCollegePhone(college.contact?.phone);
    const emailContact=safeCollegeMailbox(college.contact?.email);
    const courseSourceCount = courses.filter((course) => safeRecordedProgrammeSource(course.provenance?.programmeSourceUrl,course.provenance?.sourceId)).length;
    const hasContact = Boolean(phoneContact || emailContact || websiteHref || college.address);
    const placement = college.placement;
    const placementStats = [
        { label: 'Highest package', value: recorded(placement?.highestPackage) },
        { label: 'Average package', value: recorded(placement?.averagePackage) },
        { label: 'Median package', value: recorded(placement?.medianPackage) },
        { label: 'Placement rate', value: typeof placement?.placementPercentage === 'number' && Number.isFinite(placement.placementPercentage) && placement.placementPercentage >= 0 && placement.placementPercentage <= 100 ? `${placement.placementPercentage}%` : 'Not recorded' },
    ];
    const hasPlacementMetrics = placementStats.some((item) => item.value !== 'Not recorded');
    const hasPlacementContent = hasPublishedPlacementData(placement);
    const historicalPlacement = hasPlacementContent ? null : getNirfPlacementFallback(college);
    const historicalPlacementGap = hasPlacementContent || historicalPlacement ? null : getRankedPlacementGapEvidence(college);
    const publishedFacilities = hasAdminFacilities(college);
    const facilityEvidence = publishedFacilities ? null : (getCampusFacilityFallback(college) ?? getNonrankedCampusLibraryGap(college) ?? getNonrankedCampusFacilityGap6(college));
    const hasFacilityEvidence = Boolean(facilityEvidence?.items.length);
    const hasResidenceEvidence = facilityEvidence?.items.some((item) => item.kind === 'residence');

    return (
        <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            {faqJson ? <JsonLd data={faqJson} /> : null}
            <div className="min-w-0 space-y-5">
                {!isDemonstration ? <CollegeDecisionPanel
                    slug={college.slug}
                    programmeCount={courses.length}
                    programmeSourceCount={courseSourceCount}
                    examLinkCount={exams.length}
                    placementEvidence={historicalPlacement || historicalPlacementGap ? 'historical' : hasPlacementContent ? 'recorded' : 'not-recorded'}
                /> : null}
                <nav aria-label="Jump within college overview" className="rounded-panel border border-line bg-white p-3 shadow-card">
                    <p className="text-sm font-extrabold text-navy-900">On this overview</p>
                    <ul className="mt-2 flex min-w-0 flex-wrap gap-1.5">
                        {[
                            { id: 'overview', label: 'About' },
                            ...(recognitionEvidence ? [{ id: 'recognition', label: 'Recognition and accreditation' }] : []),
                            { id: 'courses', label: 'Programmes' },
                            { id: 'admissions', label: 'Admissions' }, { id: 'placements', label: 'Placements' },
                            ...(rankings.length ? [{ id: 'rankings', label: 'Rankings' }] : []),
                            { id: 'facilities', label: 'Facilities' }, { id: 'reviews', label: 'Reviews' },
                            ...(college.faqs?.length ? [{ id: 'faqs', label: 'FAQs' }] : []),
                            { id: 'college-contact', label: 'Contact' },
                        ].map(item => <li key={item.id}><a href={`#${item.id}`} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-xs font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-500">{item.label}</a></li>)}
                    </ul>
                </nav>
                <NirfStudentStrengthPanel evidence={getNirfStudentStrengthEvidence(college)} view="overview" />
                <SectionCard id="overview" title={`About ${college.shortName ?? college.name}`} icon="Building2">
                    <ProfileFacts
                        className="mb-4"
                        items={[
                            { label: 'Ownership', value: college.ownership || 'Not recorded' },
                            { label: 'Established', value: college.establishedYear ?? 'Not recorded' },
                            { label: 'Affiliation', value: college.affiliatedTo ?? 'Not recorded' },
                            { label: 'Campus size', value: college.campusSizeAcres ? `${college.campusSizeAcres} acres` : 'Not recorded' },
                            { label: 'Recorded approvals', value: college.approvals?.join(', ') || 'Not recorded' },
                            { label: 'Recorded accreditation', value: college.accreditation?.join(', ') || 'Not recorded' },
                            { label: 'Students', value: college.totalStudents?.toLocaleString('en-IN') ?? 'Not recorded' },
                            { label: 'Faculty ratio', value: college.facultyStudentRatio ?? 'Not recorded' },
                        ]}
                    />
                    {!isBlankHtml(college.overviewHtml || '') ? <RichText html={college.overviewHtml} className="break-words" /> : (
                        <p className="text-sm leading-relaxed text-ink-soft">A detailed overview has not been published for this college. {websiteHref ? <SafeLink href={websiteHref} className="font-semibold text-navy-700 underline underline-offset-2">Visit the institution website</SafeLink> : 'Check with the institution for current information.'}</p>
                    )}
                    {college.dataSourceNote ? <DataNotice className="mt-4" note={college.dataSourceNote} /> : null}
                </SectionCard>

                <InstitutionRecognitionEvidencePanel evidence={recognitionEvidence} />

                <SectionCard
                    id="courses"
                    title="Courses offered"
                    icon="GraduationCap"
                    description={`${courses.length} published programme records · ${courseSourceCount} with a recorded programme source. This may not be the full institutional catalogue.`}
                    actions={
                        <Link href={`/colleges/${college.slug}/courses`} className="link-more">
                            View all →
                        </Link>
                    }
                >
                    {courses.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-line bg-muted/35 p-4">
                            <p className="font-semibold text-navy-900">No programme records published yet</p>
                            <p className="mt-1 text-sm leading-relaxed text-ink-soft">This does not mean the college offers no courses. Confirm its current catalogue with the institution.</p>
                            {websiteHref ? <SafeLink href={websiteHref} className="mt-2 min-h-10 text-sm font-bold text-navy-700 underline underline-offset-2">Institution website</SafeLink> : null}
                        </div>
                    ) : (
                        <div className="grid gap-3 sm:grid-cols-2">
                            {courses.slice(0, 6).map((row) => (
                                <article key={String(row._id)} className="min-w-0 rounded-2xl border border-line bg-white p-3.5">
                                    <p className="text-xs font-semibold text-navy-700">{row.level || 'Level not recorded'}</p>
                                    <h3 className="mt-1 break-words text-sm font-extrabold leading-snug text-navy-900">{row.courseName}</h3>
                                    <p className="mt-1.5 text-xs text-ink-soft">{row.durationLabel || 'Duration not recorded'}{row.studyMode ? ' · ' + row.studyMode : ''}</p>
                                    <dl className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-muted/60 p-3 text-xs">
                                        <div><dt className="text-ink-soft">Recorded annual fee</dt><dd className="mt-1 font-bold text-ink">{recorded(row.annualFee)}</dd></div>
                                        <div><dt className="text-ink-soft">Seats</dt><dd className="mt-1 font-bold text-ink">{row.totalSeats ?? 'Not recorded'}</dd></div>
                                    </dl>
                                    <div className="mt-2">
                                        <ProgrammeFeeScheduleLink collegeSlug={college.slug} id={String(row._id)} count={resolveProgrammeFeeSchedules(college, row).schedules.length} />
                                    </div>
                                    <div className="mt-1">
                                        <SafeLink href={safeRecordedProgrammeSource(row.provenance?.programmeSourceUrl,row.provenance?.sourceId)} className="min-h-9 text-xs font-semibold text-navy-700 underline underline-offset-2" fallback={<p className="py-2 text-xs text-ink-soft">Programme source not recorded</p>}>Programme source</SafeLink>
                                        {safeRecordedProgrammeSource(row.provenance?.programmeSourceUrl,row.provenance?.sourceId) && safeProgrammeReviewedDay(row.provenance?.retrievedOn) ? <p className="text-xs text-ink-soft">Source reviewed {formatDate(safeProgrammeReviewedDay(row.provenance?.retrievedOn))}</p> : null}
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </SectionCard>

                <SectionCard id="admissions" title="Admission process" icon="Route">
                    {!isBlankHtml(college.admissionsHtml || '') ? <RichText html={college.admissionsHtml} className="break-words" /> : (
                        <p className="text-sm leading-relaxed text-ink-soft">Admission steps are not yet recorded. Use the institution’s published rules to confirm eligibility, required exams and deadlines.</p>
                    )}
                    <Link href={`/colleges/${college.slug}/admissions`} className="mt-2 inline-flex min-h-10 items-center text-sm font-semibold text-navy-700 underline underline-offset-2">View admission details →</Link>
                    {exams.length > 0 ? (
                        <div className="mt-3">
                            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-ink-soft">
                                Exams accepted
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                                {exams.map((exam) => (
                                    <Link key={exam.id} href={`/exams/${exam.slug}`} className="chip">
                                        {exam.shortName}
                                    </Link>
                                ))}
                            </div>
                        </div>
                    ) : null}
                </SectionCard>

                <SectionCard id="placements" title="Placements" icon="TrendingUp"
                    actions={<Link href={`/colleges/${college.slug}/placements`} className="link-more">Placement details →</Link>}>
                    {hasPlacementContent && placement?.year ? <p className="mb-3 text-xs font-semibold text-ink-soft">Recorded reporting year: {placement.year}</p> : null}
                    {historicalPlacement || historicalPlacementGap ? (
                        <div className="rounded-xl border border-navy-100 bg-navy-50 p-3">
                            <p className="text-sm font-bold text-navy-900">Historical NIRF placement evidence available</p>
                            <p className="mt-1 text-sm leading-relaxed text-ink-soft">Review source-linked cohort reports for graduates, placements, higher studies and reported median amounts, with the period stated where available. These historical groups are not a current college-wide placement or salary estimate.</p>
                            <Link href={`/colleges/${college.slug}/placements`} className="mt-2 inline-flex min-h-11 items-center rounded-xl bg-white px-3 text-sm font-bold text-navy-700 hover:bg-navy-100">Explore historical placement evidence →</Link>
                        </div>
                    ) : (
                        <>
                            {hasPlacementMetrics ? <ProfileFacts className="mb-3" items={placementStats} /> : (
                                <p className="mb-3 text-sm leading-relaxed text-ink-soft">{hasPlacementContent ? 'A placement entry is recorded but individual overview figures are not available. See placement details for the published information.' : 'Placement figures are not recorded. Missing figures are not evidence of poor outcomes.'}</p>
                            )}
                            <p className="mb-3 text-xs leading-relaxed text-ink-soft">Recorded outcomes may vary by programme and cohort. Salary pay period and exact cohort scope are not established by these catalogue figures; confirm with the institution before deciding.</p>
                        </>
                    )}
                    <RichText html={college.placement?.summaryHtml} />
                    {college.placement?.topRecruiters?.length ? (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                            {college.placement.topRecruiters.map((recruiter) => (
                                <Badge key={recruiter} tone="neutral" size="lg">
                                    {recruiter}
                                </Badge>
                            ))}
                        </div>
                    ) : null}
                </SectionCard>

                <PublicRankingTable rankings={rankings} />

                <SectionCard id="facilities" title="Campus facilities" icon="Building2"
                    actions={<Link href={`/colleges/${college.slug}/facilities`} className="link-more">Facility details →</Link>}>
                    {publishedFacilities ? (
                        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                            {college.facilities.filter((facility) => facility.trim()).map((facility) => (
                                <li
                                    key={facility}
                                    className="rounded-[9px] border border-line bg-muted/50 px-2.5 py-2 text-[12px] font-semibold text-ink"
                                >
                                    {facility}
                                </li>
                            ))}
                        </ul>
                    ) : hasFacilityEvidence ? (
                        <div className="rounded-xl border border-navy-100 bg-navy-50 p-3">
                            <p className="text-sm font-bold text-navy-900">Institution-published campus descriptions available</p>
                            <p className="mt-1 text-sm leading-relaxed text-ink-soft">Explore the source-linked facility descriptions. They do not confirm current access, accommodation allotments or charges.</p>
                            <Link href={`/colleges/${college.slug}/facilities`} className="mt-2 inline-flex min-h-11 items-center rounded-xl bg-white px-3 text-sm font-bold text-navy-700 hover:bg-navy-100">Explore campus facility evidence →</Link>
                        </div>
                    ) : (
                        <p className="text-[13px] text-ink-soft">Facility details are not recorded. Check availability directly with the college.</p>
                    )}
                </SectionCard>

                <SectionCard
                    id="reviews"
                    title="Student reviews"
                    icon="Star"
                    description={`${college.rating?.count ?? 0} approved reviews`}
                    actions={
                        <Link href={`/colleges/${college.slug}/reviews`} className="link-more">
                            All reviews →
                        </Link>
                    }
                >
                    {reviews.length === 0 ? (
                        <p className="text-[13px] text-ink-soft">
                            No reviews published yet.{' '}
                            <Link href={`/colleges/${college.slug}/reviews`} className="font-semibold text-orange">
                                Be the first to write one
                            </Link>
                            .
                        </p>
                    ) : (
                        <ul className="space-y-3">
                            {reviews.map((review) => (
                                <li key={String(review._id)} className="rounded-[12px] border border-line p-3">
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                        <p className="min-w-0 break-words text-[13px] font-bold text-ink">{review.title}</p>
                                        <RatingStars value={review.ratings.overall} showValue />
                                    </div>
                                    <p className="mt-1.5 line-clamp-3 text-[12.5px] text-ink-soft">{review.reviewText}</p>
                                    <p className="mt-2 text-[11px] text-ink-soft">
                                        {review.isAnonymous ? 'Anonymous reviewer' : review.authorName}
                                        {!review.isAnonymous && review.passingYear ? ` • Batch of ${review.passingYear}` : ''} •{' '}
                                        {formatDate(review.createdAt)}
                                    </p>
                                </li>
                            ))}
                        </ul>
                    )}
                </SectionCard>

                {college.faqs?.length ? (
                    <SectionCard id="faqs" title="Frequently asked questions" icon="CircleHelp">
                        <FaqAccordion faqs={college.faqs.map((f) => ({ question: f.question, answer: f.answer }))} />
                    </SectionCard>
                ) : null}

                <CtaBanner
                    title="Not sure if this college fits your profile?"
                    description="Talk to a counsellor for a free shortlist review based on your score, budget and location."
                    ctaLabel="Book free counselling"
                    ctaUrl={`/book-counselling?college=${college.slug}`}
                />
            </div>

            {/* Sidebar */}
            <aside className="min-w-0 space-y-4">
                <SectionCard title="Your research checklist" icon="ListChecks">
                    <ul className="space-y-2 text-sm font-semibold text-navy-700">
                        {[{ label: 'Check programme fees', href: `/colleges/${college.slug}/fees` }, { label: 'Review admission rules', href: `/colleges/${college.slug}/admissions` }, { label: 'Explore placement reports', href: `/colleges/${college.slug}/placements` }, { label: 'Research campus amenities', href: `/colleges/${college.slug}/facilities` }, { label: 'Organise my deadlines', href: '/admission-planner' }, { label: 'Find alternative colleges', href: '/college-match' }].map((item) => <li key={item.href}><Link href={item.href} className="block min-h-10 rounded-xl border border-line p-2.5 hover:bg-navy-50">{item.label} →</Link></li>)}
                    </ul>
                </SectionCard>
                <SectionCard title="Quick facts" icon="Info">
                    <ProfileFacts
                        items={[
                            { label: 'Annual fee (from)', value: recordedGuideAmount(college.feeRange?.min, college.feeRange?.currency) },
                            { label: 'Annual fee (up to)', value: recordedGuideAmount(college.feeRange?.max, college.feeRange?.currency) },
                            { label: 'Hostel', value: college.hostelAvailable === true ? 'Available (recorded)' : hasResidenceEvidence ? 'Housing described; check allotment' : 'Availability not confirmed' },
                            {
                                label: 'Hostel fee',
                                value: recorded(college.hostelFeeRange?.min),
                            },
                        ]}
                    />
                    <p className="mt-3 text-xs leading-relaxed text-ink-soft">These are catalogue records, not a current fee quote. Confirm inclusions and hostel availability with the institution.</p>
                </SectionCard>

                <SectionCard id="college-contact" title="Recorded institution contact" icon="Phone" description="Catalogue contact fields are not independently verified. Use the reviewed office references on the Admissions page before sharing documents or payments.">
                    {!hasContact ? <p className="text-sm text-ink-soft">Contact details are not recorded.</p> : null}
                    <ul className="space-y-2 text-[12.5px]">
                        {phoneContact ? (
                            <li>
                                <a href={phoneContact.href} className="font-semibold text-navy-700">
                                    {phoneContact.display}
                                </a>
                            </li>
                        ) : null}
                        {emailContact ? (
                            <li className="break-all">
                                <a href={emailContact.href} className="text-ink-soft hover:text-navy-700">
                                    {emailContact.display}
                                </a>
                            </li>
                        ) : null}
                        {websiteHref ? (
                            <li className="break-all">
                                <SafeLink
                                    href={websiteHref}
                                    labelFromHost
                                    className="font-semibold text-navy-600 hover:text-orange"
                                />
                            </li>
                        ) : null}
                        {college.address ? <li className="text-ink-soft">{college.address}</li> : null}
                    </ul>
                </SectionCard>

                {similar.length > 0 ? (
                    <SectionCard title="Similar colleges" icon="GitCompare">
                        <ul className="space-y-2">
                            {similar.map((item) => (
                                <li key={String(item._id)}>
                                    <Link
                                        href={`/colleges/${item.slug}`}
                                        className="block rounded-[10px] border border-line px-3 py-2 transition-colors hover:border-navy-200 hover:bg-muted/60"
                                    >
                                        <span className="block break-words text-[12.5px] font-bold text-ink">{item.name}</span>
                                        <span className="mt-0.5 block text-[11px] text-ink-soft">
                                            {item.cityName}, {item.stateName} • {recordedGuideAmount(item.feeRange?.min, item.feeRange?.currency)}
                                        </span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </SectionCard>
                ) : null}
            </aside>
        </div>
    );
}
