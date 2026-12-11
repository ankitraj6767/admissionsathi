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
import { MatDecember2026Schedule } from '@/components/exams/mat-december-2026-schedule';
import { Unverified2027Schedule } from '@/components/exams/unverified-2027-schedule';
import { iniCetJanuary2027Schedule, jeeMain2027Schedule, pending2027Schedule } from '@/config/exam-calendar-2027';
import {
    CtaBanner,
    FaqAccordion,
    KeyValueGrid,
    RichText,
    SectionCard,
} from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { getExamDetail } from '@/services/exam.service';
import { ViewCountTracker } from '@/components/analytics/view-count-tracker';
import { formatCurrency, formatDate } from '@/lib/utils';
import { buildMetadata } from '@/lib/seo/metadata';
import {
    JsonLd,
    buildBreadcrumbJsonLd,
    buildEventJsonLd,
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
    });
    return buildMetadata({
        title: exam.seo?.title ?? `${exam.shortName} ${exam.examYear} — Dates, Eligibility, Pattern & Result`,
        description:
            exam.seo?.description ??
            `${exam.shortName} ${exam.examYear}: registration dates, eligibility, application process, exam pattern, syllabus, cut-off trends and counselling.`,
        path: `/exams/${exam.slug}`,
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
    const conductingBody = verifiedSchedule?.organizer ?? iniSchedule?.organizer ?? (nimcetDemo || pendingSchedule?.slug === 'gpat' ? null : exam.conductingBody);
    const officialWebsite = nimcetDemo ? nimcetOfficialPortal : catSchedule ? cat2027.portal : xatSchedule ? xat2027.portal : gateSchedule ? gate2027Portal : (lawSchedule?.portal ?? verifiedSchedule?.portal ?? engineeringSchedule?.portal ?? iniSchedule?.keyDates ?? pendingSchedule?.updates ?? exam.officialWebsite);
    const keyDates = (nimcetDemo || catSchedule || verifiedSchedule || iniSchedule || pendingSchedule || lawSchedule || gateSchedule || xatSchedule || engineeringSchedule) ? [] : dates.filter((d) => d.isKeyDate).slice(0, 6);
    // The seeded GPAT overview and FAQs repeat a 2027 organizer we could not verify.
    const faqs = nimcetDemo || pendingSchedule?.slug === 'gpat' ? [] : xatSchedule ? xat2027Faqs : (exam.faqs ?? []);
    const faqJson = buildFaqJsonLd(faqs.map((f) => ({ question: f.question, answer: f.answer })));
    const eventJson = (nimcetDemo || catSchedule || verifiedSchedule || iniSchedule || pendingSchedule || lawSchedule || gateSchedule || xatSchedule || engineeringSchedule) ? null : buildEventJsonLd({
        name: `${exam.shortName} ${exam.examYear}`,
        slug: exam.slug,
        startDate: exam.examDateFrom,
        endDate: exam.examDateTo,
        description: exam.overviewHtml,
        organizer: exam.conductingBody,
    });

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
                    ...(eventJson ? [eventJson] : []),
                ]}
            />

            <PageHeader
                eyebrow={`${exam.level} • ${exam.category}`}
                title={`${exam.shortName} ${exam.examYear}`}
                description={conductingBody ? `${exam.name}, conducted by ${conductingBody}.` : exam.name}
                breadcrumbs={[
                    { label: 'Home', href: '/' },
                    { label: 'Exams', href: '/exams' },
                    { label: exam.shortName },
                ]}
                actions={
                    predictors.length > 0 ? (
                        <Link
                            href={`/predictors/${predictors[0]!.slug}`}
                            className="inline-flex h-10 items-center rounded-[10px] bg-orange px-4 text-[13px] font-bold text-white hover:bg-orange-600"
                        >
                            Run {exam.shortName} predictor
                        </Link>
                    ) : undefined
                }
            >
                <ExamTabs base={`/exams/${exam.slug}`} />
            </PageHeader>

            <div className="shell py-6">
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
                    <div className="space-y-4">
                        <SectionCard title="Overview" icon="FileText">
                            <KeyValueGrid
                                columns={4}
                                className="mb-4"
                                items={[
                                    { label: 'Conducting body', value: conductingBody ?? 'Not verified for 2027' },
                                    { label: 'Level', value: exam.level },
                                    { label: 'Mode', value: exam.mode?.join(', ') || '—' },
                                    { label: 'Frequency', value: exam.frequencyPerYear ? `${exam.frequencyPerYear}× per year` : '—' },
                                    ...(xatSchedule ? [{ label: 'XAT registration fee', value: formatCurrency(xat2027.fee) }] : (nimcetDemo || catSchedule || verifiedSchedule || iniSchedule || pendingSchedule || engineeringSchedule) ? [] : [
                                        { label: 'Application fee (General)', value: formatCurrency(exam.applicationFee?.general) },
                                        { label: 'Application fee (Reserved)', value: formatCurrency(exam.applicationFee?.reserved) },
                                    ]),
                                    ...(!nimcetDemo && !lawColleges && !managementExam ? [{ label: 'Colleges accepting', value: exam.acceptedByCollegeCount }] : []),
                                    { label: 'Exam year', value: exam.examYear },
                                ]}
                            />
                            {!nimcetDemo && pendingSchedule?.slug !== 'gpat' ? <RichText html={exam.overviewHtml} /> : null}
                        </SectionCard>

                        {catSchedule ? <Cat2027Schedule /> : null}
                        {verifiedSchedule ? (
                            <>
                                <JeeMain2027Schedule schedule={verifiedSchedule} />
                                <JeeMain2027Fee schedule={verifiedSchedule} />
                            </>
                        ) : null}
                        {iniSchedule ? <IniCetJanuary2027Schedule schedule={iniSchedule} /> : null}
                        {pendingSchedule ? <Unverified2027Schedule cycle={pendingSchedule} /> : null}
                        {pendingSchedule?.slug === 'mat' ? <MatDecember2026Schedule /> : null}
                        {nimcetDemo ? <Nimcet2027Pending /> : null}
                        {lawSchedule ? <Law2027Schedule schedule={lawSchedule} /> : null}
                        {gateSchedule ? <Gate2027Schedule /> : null}
                        {xatSchedule ? <Xat2027Schedule /> : null}
                        {engineeringSchedule ? <Engineering2027Schedule schedule={engineeringSchedule} /> : null}

                        {keyDates.length > 0 ? (
                            <SectionCard
                                title="Key dates"
                                icon="CalendarDays"
                                actions={
                                    <Link href={`/exams/${exam.slug}/dates`} className="link-more">
                                        Full schedule →
                                    </Link>
                                }
                            >
                                <ul className="divide-y divide-line">
                                    {keyDates.map((date) => (
                                        <li key={String(date._id)} className="flex items-center justify-between gap-3 py-2.5">
                                            <span className="text-[12.5px] font-semibold text-ink">{date.event}</span>
                                            <span className="flex items-center gap-2 text-[12px] text-ink-soft">
                                                {formatDate(date.startDate)}
                                                {date.isTentative ? <Badge tone="amber">Tentative</Badge> : null}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </SectionCard>
                        ) : null}

                        {!nimcetDemo ? <>
                        <SectionCard title="Eligibility" icon="ShieldCheck">
                            {xatSchedule ? <Xat2027Eligibility /> : <RichText html={exam.eligibilityHtml} />}
                        </SectionCard>

                        {xatSchedule ? (
                            <SectionCard title="Applying to XLRI through XAT" icon="IndianRupee"><Xat2027ProgrammeSelection /></SectionCard>
                        ) : null}
                        <SectionCard title="Exam pattern" icon="ClipboardList">
                            {xatSchedule ? <Xat2027Pattern /> : <RichText html={exam.patternHtml} />}
                        </SectionCard>

                        <SectionCard title="Preparation tips" icon="Lightbulb">
                            <RichText html={exam.preparationTipsHtml} />
                        </SectionCard>
                        </> : null}

                        {lawColleges ? <Law2027CollegeLinks exam={lawColleges} /> : null}
                        {managementExam ? <ManagementCollegeSource exam={managementExam} /> : null}

                        {shownColleges.length > 0 ? (
                            <SectionCard
                                title={managementExam ? 'Related directory listings' : nimcetDemo || lawColleges ? 'Directory links (not a verified 2027 list)' : `Colleges accepting ${exam.shortName}`}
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
                                                <span className="block truncate text-[12.5px] font-bold text-ink">{college.name}</span>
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

                    <aside className="space-y-4">
                        {predictors.length > 0 ? (
                            <SectionCard title="Predictors" icon="Target">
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

                        {officialWebsite ? (
                            <SectionCard title="Official website" icon="Globe">
                                <a
                                    href={officialWebsite}
                                    target="_blank"
                                    rel="noopener noreferrer nofollow"
                                    className="break-all text-[12.5px] font-semibold text-navy-600 hover:text-orange"
                                >
                                    {officialWebsite}
                                </a>
                            </SectionCard>
                        ) : null}
                    </aside>
                </div>
            </div>
        </>
    );
}
