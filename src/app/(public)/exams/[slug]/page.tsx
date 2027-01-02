import { VerifiedExamApplicationEvidence } from '@/components/exams/verified-exam-application-evidence';
import { verifiedExamApplicationEvidence } from '@/config/exam-application-evidence-2027';
import { isNimcet2027Demo, isNimcetDemoCollegeLink, nimcet2027PendingCopy, nimcetOfficialPortal } from '@/config/nimcet-2027-demo';
import { law2027CollegeExam, isLaw2027DemoCollegeLink } from '@/config/law-2027-colleges';
import { Law2027CollegeLinks } from '@/components/exams/law-2027-college-links';
import { Nimcet2027Pending } from '@/components/exams/nimcet-2027-pending';
import type { Metadata } from 'next';
import { ManagementCollegeSource } from '@/components/exams/management-college-source';
import { isManagementDemoCollege, managementCollegeExam } from '@/config/management-exam-colleges';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { cat2027, isCat2027 } from '@/config/cat-2027';
import { Cat2027Schedule } from '@/components/exams/cat-2027-schedule';
import { Engineering2027Schedule } from '@/components/exams/engineering-2027-schedule';
import { engineering2027Schedule } from '@/config/engineering-2027';
import { isXat2027, xat2027, xat2027Faqs, Xat2027Eligibility, Xat2027Pattern, Xat2027ProgrammeSelection, Xat2027Schedule } from '@/components/exams/xat-2027-schedule';
import { Gate2027Schedule, gate2027Portal, isGate2027 } from '@/components/exams/gate-2027-schedule';
import { Law2027Schedule, law2027Schedule } from '@/components/exams/law-2027-schedule';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/shared/page-header';
import { ExamTabs } from '@/components/exams/exam-tabs';
import { IniCetJanuary2027Schedule } from '@/components/exams/ini-cet-january-2027-schedule';
import { JeeMain2027Fee, JeeMain2027Schedule } from '@/components/exams/jee-main-2027-schedule';
import { JeeMain2027CityChangeNotice } from '@/components/exams/jee-main-2027-city-change-notice';
import { MatDecember2026Schedule } from '@/components/exams/mat-december-2026-schedule';
import { Unverified2027Schedule } from '@/components/exams/unverified-2027-schedule';
import { iniCetJanuary2027Schedule, jeeMain2027Schedule, pending2027Schedule } from '@/config/exam-calendar-2027';
import {
    CtaBanner,
    FaqAccordion,
    SectionCard,
} from '@/components/shared/content-blocks';
import { ExamResearchLinks } from '@/components/exams/exam-research-links';
import { BaseExamSchedule } from '@/components/exams/base-exam-schedule-evidence';
import { getBaseExamScheduleEvidence, hasBaseExamDates } from '@/lib/exam-base-schedule';
import { SourceExamSchedule } from '@/components/exams/source-exam-schedule';
import { examDateSource, selectExamCalendar } from '@/lib/exam-calendar-display';
import { getExamDetail } from '@/services/exam.service';
import { ViewCountTracker } from '@/components/analytics/view-count-tracker';
import { GuideContent, GuideFacts, recordedGuideAmount } from '@/components/shared/guide-content';
import { SafeLink } from '@/components/shared/safe-link';
import { safeWebUrl } from '@/lib/url';
import { buildMetadata } from '@/lib/seo/metadata';
import {
    JsonLd,
    buildBreadcrumbJsonLd,
    buildFaqJsonLd,
} from '@/lib/seo/json-ld';

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    const detail = await getExamDetail(slug, 'core');
    if (!detail) return buildMetadata({ title: 'Exam not found', path: `/exams/${slug}`, noIndex: true });
    const { exam } = detail;
    if (isNimcet2027Demo(exam)) return buildMetadata({
        title: 'NIMCET 2027 — Official schedule and verification status',
        description: nimcet2027PendingCopy,
        path: `/exams/${exam.slug}`,
        noIndex: exam.seo?.noIndex,
        noFollow: exam.seo?.noFollow,
    });
    return buildMetadata({
        title: exam.seo?.title ?? `${exam.shortName} ${exam.examYear} — Dates, Eligibility, Pattern & Result`,
        description:
            exam.seo?.description ??
            `${exam.shortName} ${exam.examYear}: registration dates, eligibility, application process, exam pattern, syllabus, cut-off trends and counselling.`,
        path: `/exams/${exam.slug}`,
        noIndex: exam.seo?.noIndex,
        noFollow: exam.seo?.noFollow,
    });
}

export default async function ExamDetailPage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const detail = await getExamDetail(slug);
    if (!detail) notFound();

    const { exam, dates, colleges, papers, articles, predictors } = detail;
    const nimcetDemo = isNimcet2027Demo(exam);
    const lawColleges = law2027CollegeExam(exam.slug, exam.examYear);
    const managementExam = managementCollegeExam(exam.slug);
    const shownColleges = nimcetDemo ? colleges.items.filter((college) => !isNimcetDemoCollegeLink(college))
        : lawColleges ? colleges.items.filter((college) => !isLaw2027DemoCollegeLink(college))
        : managementExam ? colleges.items.filter((college) => !isManagementDemoCollege(managementExam, college)) : colleges.items;

    const catSchedule = isCat2027(exam.slug, exam.examYear);
    const verifiedSchedule = jeeMain2027Schedule(exam.slug, exam.examYear);
    const pendingSchedule = pending2027Schedule(exam.slug, exam.examYear);
    const iniSchedule = iniCetJanuary2027Schedule(exam.slug, exam.examYear);
    const lawSchedule = law2027Schedule(exam.slug, exam.examYear);
    const gateSchedule = isGate2027(exam.slug, exam.examYear);
    const xatSchedule = isXat2027(exam.slug, exam.examYear);
    const engineeringSchedule = engineering2027Schedule(exam.slug, exam.examYear);
    const conductingBody = verifiedSchedule?.organizer ?? iniSchedule?.organizer ?? (nimcetDemo ? null : exam.conductingBody);
    const officialWebsite = nimcetDemo ? nimcetOfficialPortal : catSchedule ? cat2027.portal : xatSchedule ? xat2027.portal : gateSchedule ? gate2027Portal : (lawSchedule?.portal ?? verifiedSchedule?.portal ?? engineeringSchedule?.portal ?? iniSchedule?.keyDates ?? pendingSchedule?.updates ?? exam.officialWebsite);
    const eligibilityEvidence = verifiedExamApplicationEvidence(exam.slug, exam.examYear, 'eligibility', exam.eligibilityHtml);
    const hasSpecialSchedule = Boolean(nimcetDemo || catSchedule || verifiedSchedule || iniSchedule || pendingSchedule || lawSchedule || gateSchedule || xatSchedule || engineeringSchedule);
    const calendar = selectExamCalendar(dates, exam.examYear, { preserveReviewedOverride: hasSpecialSchedule, expectedShortName: exam.shortName });
    const hasSourcedDates = calendar.some(examDateSource);
    const portalHref = safeWebUrl(officialWebsite);
    const baseSource = !hasSourcedDates && !hasSpecialSchedule ? getBaseExamScheduleEvidence(exam) : null;
    const keyDates = baseSource ? [] : hasSourcedDates ? calendar : (nimcetDemo || catSchedule || verifiedSchedule || iniSchedule || pendingSchedule || lawSchedule || gateSchedule || xatSchedule || engineeringSchedule) ? [] : calendar.filter((d) => d.isKeyDate).slice(0, 6);
    // The seeded GPAT overview and FAQs repeat a 2027 organizer we could not verify.
    const faqs = nimcetDemo || pendingSchedule?.slug === 'gpat' ? [] : xatSchedule ? xat2027Faqs : (exam.faqs ?? []);
    const faqJson = buildFaqJsonLd(faqs.map((f) => ({ question: f.question, answer: f.answer })));
    // The overview is an exam guide with potentially multiple sessions and
    // date-only/tentative notices. Do not turn an unverified DB date into an event.


    return (
        <>
            <ViewCountTracker entity="exam" id={String(exam._id)} slug={exam.slug} />
            <JsonLd
                data={[
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: 'Exams', href: '/exams' },
                        { label: exam.shortName, href: `/exams/${exam.slug}` },
                    ]),
                    ...(faqJson ? [faqJson] : []),
                ]}
            />

            <PageHeader
                variant="directory"
                eyebrow={[exam.level, exam.category].filter(Boolean).join(" · ") || "Exam guide"}
                title={`${exam.shortName} ${exam.examYear}`}
                description={conductingBody ? `${exam.name}, conducted by ${conductingBody}.` : exam.name}
                breadcrumbs={[
                    { label: 'Home', href: '/' },
                    { label: 'Exams', href: '/exams' },
                    { label: exam.shortName },
                ]}
                actions={
                    <>
                        <Link href={`/exams/${exam.slug}/dates`} className="inline-flex min-h-11 items-center rounded-xl bg-navy px-4 text-sm font-bold text-white hover:bg-navy-800">Check exam dates</Link>
                        <SafeLink href={portalHref} className="min-h-11 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-navy-700 hover:bg-navy-50">Official portal</SafeLink>
                        <Link href="/admission-planner" className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold text-navy-700 hover:bg-navy-50">Open admission planner</Link>
                    </>
                }
            >
                <ExamTabs base={`/exams/${exam.slug}`} />
            </PageHeader>

            <div className="shell py-6">
                <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
                    <div className="min-w-0 space-y-5">
                        <section aria-labelledby="exam-action-title" className="min-w-0 overflow-hidden rounded-[24px] border border-navy-100 bg-white shadow-card">
                            <div className="bg-linear-to-r from-navy-900 to-navy-700 p-4 text-white sm:p-5">
                                <p className="text-xs font-bold uppercase tracking-[0.12em] text-white/85">Start with the issuer</p>
                                <h2 id="exam-action-title" className="mt-1 font-display text-xl font-extrabold tracking-tight text-white sm:text-2xl">Exam dates & application notices</h2>
                            </div>
                            <div className="p-4 sm:p-5">
                                <p className="text-sm leading-relaxed text-ink-soft">{hasSourcedDates ? 'Issuer-linked catalogue dates are shown below with their cited notices; check for changes before applying.' : hasSpecialSchedule ? 'Review the cycle-specific source or pending-status notice below before planning your application.' : baseSource ? 'Source-linked recorded catalogue dates are shown below. Check the cited issuer notice for changes.' : keyDates.length || hasBaseExamDates(exam) ? 'Listed or previously recorded catalogue dates are not issuer-verified here. Confirm the current schedule directly with the conducting body.' : 'No examination dates are recorded in our catalogue for this cycle. Check the conducting body for current notices.'}</p>
                                {verifiedSchedule ? <div className="mt-3"><JeeMain2027CityChangeNotice nested /></div> : null}
                                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                                    <SafeLink href={portalHref} className="col-span-full min-h-11 rounded-xl bg-navy px-3 py-2 text-sm font-bold text-white hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600 sm:col-span-1" fallback={<span className="col-span-full flex min-h-11 items-center rounded-xl border border-line bg-muted/50 px-3 py-2 text-xs text-ink-soft sm:col-span-1">Official portal not recorded.</span>}>Open official portal</SafeLink>
                                    <Link href={`/exams/${exam.slug}/application`} className="inline-flex min-h-11 min-w-0 items-center break-words rounded-xl border border-line px-3 py-2 text-sm font-semibold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">Application guide →</Link>
                                    <Link href={`/exams/${exam.slug}/eligibility`} className="inline-flex min-h-11 min-w-0 items-center break-words rounded-xl border border-line px-3 py-2 text-sm font-semibold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">Check eligibility →</Link>
                                </div>
                            </div>
                        </section>

                        {catSchedule && !hasSourcedDates ? <Cat2027Schedule /> : null}
                        {verifiedSchedule ? (
                            <>
                                {!hasSourcedDates ? <JeeMain2027Schedule schedule={verifiedSchedule} /> : null}
                                <JeeMain2027Fee schedule={verifiedSchedule} />
                            </>
                        ) : null}
                        {iniSchedule ? <IniCetJanuary2027Schedule schedule={iniSchedule} showExam={!hasSourcedDates} /> : null}
                        {pendingSchedule && !hasSourcedDates ? <Unverified2027Schedule cycle={pendingSchedule} /> : null}
                        {pendingSchedule?.slug === 'mat' ? <MatDecember2026Schedule /> : null}
                        {nimcetDemo && !hasSourcedDates ? <Nimcet2027Pending /> : null}
                        {lawSchedule ? <Law2027Schedule schedule={lawSchedule} showDates={!hasSourcedDates} /> : null}
                        {gateSchedule ? <Gate2027Schedule showDates={!hasSourcedDates} /> : null}
                        {xatSchedule && !hasSourcedDates ? <Xat2027Schedule /> : null}
                        {engineeringSchedule && !hasSourcedDates ? <Engineering2027Schedule schedule={engineeringSchedule} /> : null}

                        {baseSource ? <BaseExamSchedule evidence={baseSource} /> : null}
                        {keyDates.length > 0 ? <SourceExamSchedule dates={keyDates} title="Exam calendar" /> : null}

                        <ExamResearchLinks slug={exam.slug} shortName={exam.shortName} portal={portalHref} />

                        <SectionCard title="Overview" icon="FileText">
                            <GuideFacts
                                className="mb-4"
                                items={[
                                    { label: 'Conducting body', value: conductingBody || (nimcetDemo ? 'Not verified for 2027' : 'Not recorded') },
                                    { label: 'Level', value: exam.level || 'Not recorded' },
                                    { label: 'Mode', value: exam.mode?.join(', ') || 'Not recorded' },
                                    { label: 'Frequency', value: exam.frequencyPerYear ? `${exam.frequencyPerYear}× per year` : 'Not recorded' },
                                    ...(xatSchedule ? [{ label: 'XAT registration fee', value: recordedGuideAmount(xat2027.fee, 'INR') }] : (nimcetDemo || catSchedule || verifiedSchedule || iniSchedule || pendingSchedule || engineeringSchedule) ? [] : [
                                        { label: 'Recorded application fee (General)', value: recordedGuideAmount(exam.applicationFee?.general, 'INR') },
                                        { label: 'Recorded application fee (Reserved)', value: recordedGuideAmount(exam.applicationFee?.reserved, 'INR') },
                                    ]),
                                    ...(!nimcetDemo && !lawColleges && !managementExam ? [{ label: 'Catalogue college count', value: exam.acceptedByCollegeCount ?? 'Not recorded' }] : []),
                                    { label: 'Exam year', value: exam.examYear },
                                ]}
                            />
                            {!nimcetDemo ? <GuideContent html={exam.overviewHtml} missing="A detailed overview is not recorded. Check the official issuer’s current information bulletin." /> : <p className="text-sm text-ink-soft">See the cycle verification notice above for the latest source information.</p>}
                            <p className="mt-3 text-xs leading-relaxed text-ink-soft">Catalogue details and fees may change by category, session and year. The issuer’s current bulletin governs your application.</p>
                        </SectionCard>

                        {!nimcetDemo ? <>
                        {eligibilityEvidence ? <VerifiedExamApplicationEvidence evidence={eligibilityEvidence} /> : (
                            <SectionCard title="Eligibility" icon="ShieldCheck">
                                {xatSchedule ? <Xat2027Eligibility /> : <GuideContent html={exam.eligibilityHtml} missing="Eligibility is not recorded here. Confirm your qualifications, age, subjects and category in the issuer’s current bulletin." />}
                            </SectionCard>
                        )}

                        {xatSchedule ? (
                            <SectionCard title="Applying to XLRI through XAT" icon="IndianRupee"><Xat2027ProgrammeSelection /></SectionCard>
                        ) : null}
                        <SectionCard title="Exam pattern" icon="ClipboardList">
                            {xatSchedule ? <Xat2027Pattern /> : <GuideContent html={exam.patternHtml} missing="The format and marking scheme are not recorded. Check the official information bulletin before preparing." />}
                        </SectionCard>

                        <SectionCard title="Preparation tips" icon="Lightbulb">
                            <GuideContent html={exam.preparationTipsHtml} missing="No preparation guidance is recorded. Use the official syllabus and available previous-year papers to plan your study." />
                        </SectionCard>
                        </> : null}

                        {lawColleges ? <Law2027CollegeLinks exam={lawColleges} /> : null}
                        {managementExam ? <ManagementCollegeSource exam={managementExam} /> : null}

                        {shownColleges.length > 0 ? (
                            <SectionCard
                                title={managementExam ? 'Related directory listings' : nimcetDemo || lawColleges ? 'Directory links (not a verified 2027 list)' : `Catalogue colleges linked to ${exam.shortName}`}
                                description="Check the institution’s current acceptance, programme and admission rules. This is not a verified admission or participation list."
                                icon="Building2"
                                actions={!nimcetDemo ? (
                                    <Link href={`/colleges?exam=${exam.slug}`} className="link-more">
                                        {lawColleges || managementExam ? 'Browse directory' : 'View all →'}
                                    </Link>
                                ) : undefined}
                            >
                                <ul className="grid gap-2 sm:grid-cols-2">
                                    {shownColleges.map((college) => (
                                        <li key={String(college._id)}>
                                            <Link
                                                href={`/colleges/${college.slug}`}
                                                className="block rounded-[10px] border border-line px-3 py-2.5 transition-colors hover:border-navy-200 hover:bg-muted/50"
                                            >
                                                <span className="block break-words text-sm font-bold text-ink">{college.name}</span>
                                                <span className="mt-0.5 block text-[11px] text-ink-soft">
                                                    {college.cityName}, {college.stateName}
                                                </span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </SectionCard>
                        ) : null}

                        {faqs.length > 0 ? (
                            <SectionCard title="FAQs" icon="CircleHelp">
                                <FaqAccordion faqs={faqs.map((f) => ({ question: f.question, answer: f.answer }))} />
                            </SectionCard>
                        ) : null}

                        <CtaBanner
                            title={`Need help planning ${exam.shortName} counselling?`}
                            description="Free counselling covers choice filling, document verification and backup options."
                            ctaLabel="Book free counselling"
                            ctaUrl={`/book-counselling?exam=${exam.slug}`}
                        />
                    </div>

                    <aside className="min-w-0 space-y-4">
                        <SectionCard title="Your exam checklist" icon="ListChecks" description="Read the current rules before committing to deadlines or paying.">
                            <div className="grid gap-2">
                                <Link href={`/exams/${exam.slug}/syllabus`} className="flex min-h-11 items-center rounded-xl bg-navy px-3 text-sm font-bold text-white hover:bg-navy-800">Read syllabus →</Link>
                                <Link href="/admission-calendar" className="flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-semibold text-navy-700 hover:bg-navy-50">Explore official admission calendar →</Link>
                                <Link href="/admission-planner" className="flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-semibold text-navy-700 hover:bg-navy-50">Plan application deadlines →</Link>
                                <Link href="/college-match" className="flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-semibold text-navy-700 hover:bg-navy-50">Explore college preferences →</Link>
                            </div>
                        </SectionCard>
                        {predictors.length > 0 ? (
                            <SectionCard title="Predictor tools" icon="Target" description="Estimates and exploration tools, separate from historical source records. They do not determine admission eligibility or guarantee a seat.">
                                <ul className="space-y-1.5">
                                    {predictors.map((predictor) => (
                                        <li key={String(predictor._id)}>
                                            <Link
                                                href={`/predictors/${predictor.slug}`}
                                                className="block rounded-[9px] bg-orange-50 px-2.5 py-2 text-[12.5px] font-bold text-orange-700 hover:bg-orange-100"
                                            >
                                                {predictor.name} →
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </SectionCard>
                        ) : null}

                        {papers.length > 0 ? (
                            <SectionCard
                                title="Previous year papers"
                                icon="FileStack"
                                actions={
                                    <Link href={`/exams/${exam.slug}/papers`} className="link-more">
                                        All →
                                    </Link>
                                }
                            >
                                <ul className="space-y-1.5">
                                    {papers.slice(0, 5).map((paper) => (
                                        <li key={String(paper._id)}>
                                            <Link
                                                href={`/previous-year-papers/${paper.slug}`}
                                                className="block truncate text-[12.5px] font-semibold text-ink hover:text-navy-700"
                                            >
                                                {paper.title}
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </SectionCard>
                        ) : null}

                        {articles.length > 0 ? (
                            <SectionCard title="Related reading" icon="Newspaper">
                                <ul className="space-y-1.5">
                                    {articles.map((article) => (
                                        <li key={String(article._id)}>
                                            <Link
                                                href={`/articles/${article.slug}`}
                                                className="block text-[12.5px] font-semibold text-ink hover:text-navy-700"
                                            >
                                                {article.title}
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </SectionCard>
                        ) : null}

                        {portalHref ? (
                            <SectionCard title="Issuer website" icon="Globe">
                                <p className="mb-2 text-xs leading-relaxed text-ink-soft">Confirm notices, exact application fees and schedule updates here.</p>
                                <SafeLink href={portalHref} labelFromHost className="break-all text-sm font-semibold text-navy-700 hover:underline" />
                            </SectionCard>
                        ) : null}
                    </aside>
                </div>
            </div>
        </>
    );
}
