import { VerifiedExamApplicationEvidence } from '@/components/exams/verified-exam-application-evidence';
import { verifiedExamApplicationEvidence } from '@/config/exam-application-evidence-2027';
import { isNimcet2027Demo, nimcet2027PendingCopy, nimcetOfficialPortal } from '@/config/nimcet-2027-demo';
import { Nimcet2027Pending } from '@/components/exams/nimcet-2027-pending';
import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { cat2027, isCat2027 } from '@/config/cat-2027';
import { Cat2027Schedule } from '@/components/exams/cat-2027-schedule';
import { Engineering2027Schedule } from '@/components/exams/engineering-2027-schedule';
import { engineering2027Schedule } from '@/config/engineering-2027';
import { isXat2027, xat2027, Xat2027Eligibility, Xat2027Pattern, Xat2027ProgrammeSelection, Xat2027Schedule } from '@/components/exams/xat-2027-schedule';
import { Gate2027Schedule, gate2027Portal, isGate2027 } from '@/components/exams/gate-2027-schedule';
import { Law2027AdmitCard, Law2027Schedule, law2027Schedule } from '@/components/exams/law-2027-schedule';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/shared/page-header';
import { ExamTabs } from '@/components/exams/exam-tabs';
import { IniCetJanuary2027Schedule } from '@/components/exams/ini-cet-january-2027-schedule';
import { JeeMain2027Fee, JeeMain2027Schedule } from '@/components/exams/jee-main-2027-schedule';
import { JeeMain2027CityChangeNotice } from '@/components/exams/jee-main-2027-city-change-notice';
import { MatDecember2026Schedule } from '@/components/exams/mat-december-2026-schedule';
import { Unverified2027Schedule } from '@/components/exams/unverified-2027-schedule';
import { iniCetJanuary2027Schedule, jeeMain2027Schedule, pending2027Schedule } from '@/config/exam-calendar-2027';
import { EXAM_SECTION_SEGMENTS } from '@/config/exam-sections';
import {
    CtaBanner,
    SectionCard,
} from '@/components/shared/content-blocks';
import { EmptyState } from '@/components/ui/primitives';
import { getExamDetail } from '@/services/exam.service';
import { ExamResearchLinks } from '@/components/exams/exam-research-links';
import { ExamPreparationSources } from '@/components/exams/exam-preparation-sources';
import { isExamPreparationSection } from '@/lib/exam-preparation-sources';
import { BaseExamSchedule, baseExamFieldsForSection } from '@/components/exams/base-exam-schedule-evidence';
import { getBaseExamScheduleEvidence, hasBaseExamDates } from '@/lib/exam-base-schedule';
import { SourceExamSchedule } from '@/components/exams/source-exam-schedule';
import { examDateSource, selectExamCalendar } from '@/lib/exam-calendar-display';
import { GuideContent, GuideFacts, recordedGuideAmount } from '@/components/shared/guide-content';
import { SafeLink } from '@/components/shared/safe-link';
import { safeWebUrl } from '@/lib/url';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';

const VALID: string[] = [...EXAM_SECTION_SEGMENTS];

const SECTION_META: Record<string, { title: string; description: string }> = {
    dates: { title: 'Important dates', description: 'Registration, admit card, exam, result and counselling schedule.' },
    eligibility: { title: 'Eligibility', description: 'Qualification, age and subject requirements.' },
    application: { title: 'Application process', description: 'Step-by-step registration, fee payment and correction window.' },
    pattern: { title: 'Exam pattern', description: 'Sections, marking scheme, duration and question distribution.' },
    syllabus: { title: 'Syllabus', description: 'Topic-wise syllabus and weightage guidance.' },
    'admit-card': { title: 'Admit card', description: 'Release timeline, download steps and required documents.' },
    result: { title: 'Result & answer key', description: 'Result declaration, scorecard details and answer-key objections.' },
    cutoff: { title: 'Cut-off', description: 'Previous-year closing trends and qualifying marks.' },
    counselling: { title: 'Counselling', description: 'Rounds, choice filling, seat allotment and reporting.' },
    papers: { title: 'Papers & mock tests', description: 'Previous-year question papers and full-length mock tests.' },
};

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string; section: string }>;
}): Promise<Metadata> {
    const { slug, section } = await params;
    const meta = SECTION_META[section];
    const detail = meta ? await getExamDetail(slug, 'core') : null;
    if (!detail || !meta) {
        return buildMetadata({ title: 'Not found', path: `/exams/${slug}/${section}`, noIndex: true });
    }
    return buildMetadata({
        title: `${detail.exam.shortName} ${detail.exam.examYear} ${meta.title}`,
        description: section !== 'papers' && isNimcet2027Demo(detail.exam)
            ? nimcet2027PendingCopy
            : `${detail.exam.shortName} ${detail.exam.examYear} — ${meta.description}`,
        path: `/exams/${detail.exam.slug}/${section}`,
        noIndex: detail.exam.seo?.noIndex,
        noFollow: detail.exam.seo?.noFollow,
    });
}

export default async function ExamSectionPage({
    params,
}: {
    params: Promise<{ slug: string; section: string }>;
}) {
    const { slug, section } = await params;
    if (!VALID.includes(section)) notFound();

    const view = section === 'papers' ? 'papers' : ['dates', 'application', 'admit-card', 'result'].includes(section) ? 'dates' : 'core';
    const detail = await getExamDetail(slug, view);
    if (!detail) notFound();

    const { exam, dates, papers, mocks } = detail;
    const nimcetDemoSection = section !== 'papers' && isNimcet2027Demo(exam);
    const catSchedule = isCat2027(exam.slug, exam.examYear);
    const catScheduleSection = catSchedule && ['dates', 'application', 'admit-card', 'result'].includes(section);
    const lawSchedule = law2027Schedule(exam.slug, exam.examYear);
    const lawAdmitCard = section === 'admit-card' ? lawSchedule : null;
    const gateSchedule = isGate2027(exam.slug, exam.examYear);
    const xatSchedule = isXat2027(exam.slug, exam.examYear);
    const engineeringSchedule = engineering2027Schedule(exam.slug, exam.examYear);
    const verifiedSchedule = jeeMain2027Schedule(exam.slug, exam.examYear);
    const pendingSchedule = pending2027Schedule(exam.slug, exam.examYear);
    const iniSchedule = iniCetJanuary2027Schedule(exam.slug, exam.examYear);
    const isOfficialScheduleSection = ['dates', 'application', 'admit-card', 'result'].includes(section);
    const pendingScheduleSection = isOfficialScheduleSection ? pendingSchedule : undefined;
    const jeeScheduleSection = isOfficialScheduleSection ? verifiedSchedule : null;
    const iniScheduleSection = isOfficialScheduleSection || section === 'counselling' ? iniSchedule : null;
    const meta = SECTION_META[section]!;
    const hasSpecialSchedule = Boolean(nimcetDemoSection || catSchedule || iniSchedule || pendingSchedule || engineeringSchedule || verifiedSchedule || lawSchedule || gateSchedule || xatSchedule);
    const calendar = selectExamCalendar(dates, exam.examYear, { preserveReviewedOverride: hasSpecialSchedule, expectedShortName: exam.shortName });
    const hasSourcedDates = calendar.some(examDateSource);
    const sectionDates = section === 'dates' ? calendar : section === 'application' ? calendar.filter(d => /registration|application|correction/i.test(d.event)) : section === 'admit-card' ? calendar.filter(d => /admit.card|city/i.test(d.event)) : section === 'result' ? calendar.filter(d => /result/i.test(d.event)) : [];
    const baseFields=baseExamFieldsForSection(section);
    const baseSource=isOfficialScheduleSection&&!hasSpecialSchedule&&!hasSourcedDates?getBaseExamScheduleEvidence(exam):null;
    const hasBaseDates=Boolean(baseSource&&baseSource.dates.some(row=>!baseFields||baseFields.includes(row.field)));
    const portalHref = safeWebUrl(isNimcet2027Demo(exam) ? nimcetOfficialPortal : catSchedule ? cat2027.portal : xatSchedule ? xat2027.portal : gateSchedule ? gate2027Portal : (lawSchedule?.portal ?? verifiedSchedule?.portal ?? engineeringSchedule?.portal ?? iniSchedule?.keyDates ?? pendingSchedule?.updates ?? exam.officialWebsite));

    const htmlBySection: Record<string, string | undefined> = {
        eligibility: exam.eligibilityHtml,
        application: exam.applicationProcessHtml,
        pattern: exam.patternHtml,
        syllabus: exam.syllabusHtml,
        'admit-card': exam.admitCardHtml,
        result: exam.resultHtml,
        cutoff: exam.cutoffHtml,
        counselling: exam.counsellingHtml,
    };

    // Special cycle components already deliberately withhold stale catalogue content.
    // Exam guide fields have no per-field source verification metadata; do not
    // re-enable arbitrary stored HTML on these routes. Supplement only distinct
    // issuer-backed checklists that are not already presented by the override.
    const supplementApplication = section === 'application' && (Boolean(verifiedSchedule) || xatSchedule);
    const verifiedGuide = engineeringSchedule && section === 'application'
        ? null // The existing engineering schedule already reports registration status.
        : verifiedExamApplicationEvidence(exam.slug, exam.examYear, section, supplementApplication ? undefined : htmlBySection[section]);

    return (
        <>
            <JsonLd
                data={buildBreadcrumbJsonLd([
                    { label: 'Home', href: '/' },
                    { label: 'Exams', href: '/exams' },
                    { label: exam.shortName, href: `/exams/${exam.slug}` },
                    { label: meta.title, href: `/exams/${exam.slug}/${section}` },
                ])}
            />

            <PageHeader
                variant="directory"
                eyebrow={`${exam.shortName} ${exam.examYear}`}
                title={`${exam.shortName} ${meta.title}`}
                description={nimcetDemoSection ? nimcet2027PendingCopy : meta.description}
                breadcrumbs={[
                    { label: 'Home', href: '/' },
                    { label: 'Exams', href: '/exams' },
                    { label: exam.shortName, href: `/exams/${exam.slug}` },
                    { label: meta.title },
                ]}
                actions={
                    <>
                        <SafeLink href={portalHref} className="min-h-11 rounded-xl bg-navy px-4 text-sm font-bold text-white hover:bg-navy-800">Official portal</SafeLink>
                        <Link href="/admission-planner" className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold text-navy-700 hover:bg-navy-50">Open admission planner</Link>
                    </>
                }
            >
                <ExamTabs base={`/exams/${exam.slug}`} />
            </PageHeader>

            <div className="shell min-w-0 space-y-5 py-6">
                {isOfficialScheduleSection ? (
                    <p className="rounded-xl border border-navy-100 bg-white px-4 py-3 text-sm leading-relaxed text-ink-soft">
                        Confirm the cycle, category, exact fee and deadline using the conducting body’s official notice; unrecorded dates are not evidence that an application is closed.
                    </p>
                ) : null}
                {verifiedSchedule && ['dates', 'application', 'admit-card'].includes(section) ? <JeeMain2027CityChangeNotice /> : null}
                {catScheduleSection && !hasSourcedDates ? <Cat2027Schedule /> : null}
                {iniScheduleSection ? <IniCetJanuary2027Schedule schedule={iniScheduleSection} showExam={section !== 'dates' || !hasSourcedDates} /> : null}
                {pendingScheduleSection && !hasSourcedDates ? <Unverified2027Schedule cycle={pendingScheduleSection} /> : null}
                {pendingScheduleSection?.slug === 'mat' ? <MatDecember2026Schedule /> : null}
                {nimcetDemoSection && !hasSourcedDates ? <Nimcet2027Pending /> : null}
                {jeeScheduleSection && section !== 'result' && !hasSourcedDates ? <JeeMain2027Schedule schedule={jeeScheduleSection} /> : null}
                {section === 'application' && verifiedSchedule ? <JeeMain2027Fee schedule={verifiedSchedule} /> : null}
                {section === 'result' && verifiedSchedule ? (
                    <SectionCard title="JEE Main 2027 results" icon="FileText">
                        <p className="text-sm text-ink-soft">
                            Use the <a href={verifiedSchedule.portal} className="font-semibold text-navy-600 underline">official NTA portal</a> for the results and answer-key announcement.
                        </p>
                    </SectionCard>
                ) : null}
                {section === 'dates' && lawSchedule ? <Law2027Schedule schedule={lawSchedule} showDates={!hasSourcedDates} /> : null}
                {lawAdmitCard ? <Law2027AdmitCard schedule={lawAdmitCard} isAilet={exam.slug === 'ailet'} /> : null}
                {section === 'dates' && gateSchedule ? <Gate2027Schedule showDates={!hasSourcedDates} /> : null}
                {section === 'dates' && xatSchedule && !hasSourcedDates ? <Xat2027Schedule /> : null}
                {(section === 'dates' || section === 'application') && engineeringSchedule && !hasSourcedDates ? <Engineering2027Schedule schedule={engineeringSchedule} /> : null}
                {hasBaseDates&&baseSource?<BaseExamSchedule evidence={baseSource} fields={baseFields}/>:null}
                {(!hasBaseDates && sectionDates.length > 0 && !lawAdmitCard && (hasSourcedDates || (section !== 'dates' && !hasSpecialSchedule))) ? <SourceExamSchedule dates={sectionDates} /> : null}
                {section !== 'dates' && isOfficialScheduleSection && sectionDates.length === 0 && !hasSpecialSchedule && !hasBaseDates ? (
                    <SectionCard title="No dates recorded for this step" icon="CalendarDays">
                        <GuideContent missing="No matching dates are recorded for this step in the cycle. This does not mean the application, admit card or result is unavailable; check the issuer." />
                    </SectionCard>
                ) : null}
                {section === 'dates' && !hasBaseDates && !nimcetDemoSection && !catSchedule && !iniSchedule && !pendingSchedule && !engineeringSchedule && !verifiedSchedule && !lawSchedule && !gateSchedule && !xatSchedule && !hasSourcedDates ? (
                    calendar.length ? <SourceExamSchedule dates={calendar} /> : <SectionCard title="Schedule not published yet in this catalogue" icon="CalendarDays"><GuideContent missing={hasBaseExamDates(exam)? "Base catalogue dates have been recorded without matching issuer evidence. Check the issuer’s official portal for the current schedule.":"No examination dates are recorded for this cycle. Check the issuer’s official portal for current notifications."} /></SectionCard>
                ) : null}

                {section === 'application' && xatSchedule ? (
                    <>
                        {!hasSourcedDates ? <Xat2027Schedule /> : null}
                        <SectionCard title="Application fee and XLRI programme choices" icon="IndianRupee">
                            <Xat2027ProgrammeSelection />
                        </SectionCard>
                    </>
                ) : null}
                {section === 'application' && !nimcetDemoSection && !catSchedule && !verifiedSchedule && !iniSchedule && !pendingSchedule && !xatSchedule && !engineeringSchedule ? (
                    <SectionCard title="Application fee" icon="IndianRupee">
                        <GuideFacts
                            items={[
                                { label: 'Recorded General fee', value: recordedGuideAmount(exam.applicationFee?.general, 'INR') },
                                { label: 'Recorded Reserved fee', value: recordedGuideAmount(exam.applicationFee?.reserved, 'INR') },
                                { label: 'Note', value: exam.applicationFee?.note || 'Not recorded' },
                            ]}
                        />
                    </SectionCard>
                ) : null}

                {isExamPreparationSection(section) && <ExamPreparationSources slug={exam.slug} examYear={exam.examYear} section={section} officialPortal={portalHref} />}

                {section === 'papers' ? (
                    <>
                        <SectionCard title="Catalogue previous year papers" icon="FileStack">
                            {papers.length === 0 ? (
                                <EmptyState icon="FileStack" title="No papers uploaded to this catalogue" description="Check the issuer references above for available official materials." />
                            ) : (
                                <ul className="grid gap-2 sm:grid-cols-2">
                                    {papers.map((paper) => (
                                        <li key={String(paper._id)}>
                                            <Link
                                                href={`/previous-year-papers/${paper.slug}`}
                                                className="flex items-center justify-between gap-2 rounded-[10px] border border-line px-3 py-2.5 transition-colors hover:border-navy-200 hover:bg-muted/50"
                                            >
                                                <span className="min-w-0">
                                                    <span className="block break-words text-[12.5px] font-bold text-ink">{paper.title}</span>
                                                    <span className="block text-[11px] text-ink-soft">
                                                        {paper.year} • {paper.fileSizeKb ? `${paper.fileSizeKb} KB` : 'PDF'}
                                                    </span>
                                                </span>
                                                <span className="shrink-0 text-[11.5px] font-bold text-navy-600">Open →</span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </SectionCard>

                        <SectionCard title="Catalogue mock tests" icon="ClipboardList">
                            {mocks.length === 0 ? (
                                <EmptyState icon="ClipboardList" title="No mock tests published in this catalogue" description="Official practice links, when reviewed, appear separately above." />
                            ) : (
                                <ul className="grid gap-2 sm:grid-cols-2">
                                    {mocks.map((mock) => (
                                        <li key={String(mock._id)}>
                                            <Link
                                                href={`/mock-tests/${mock.slug}`}
                                                className="flex items-center justify-between gap-2 rounded-[10px] border border-line px-3 py-2.5 transition-colors hover:border-navy-200 hover:bg-muted/50"
                                            >
                                                <span className="min-w-0">
                                                    <span className="block break-words text-[12.5px] font-bold text-ink">{mock.title}</span>
                                                    <span className="block text-[11px] text-ink-soft">
                                                        {mock.questionCount ?? '—'} questions • {mock.durationMinutes ?? '—'} min
                                                    </span>
                                                </span>
                                                <span className="shrink-0 text-[11.5px] font-bold text-navy-600">Start →</span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </SectionCard>
                    </>
                ) : null}

                {xatSchedule && section === 'eligibility' ? (
                    <SectionCard title="XAT 2027 eligibility" icon="ShieldCheck"><Xat2027Eligibility /></SectionCard>
                ) : null}
                {xatSchedule && section === 'pattern' ? (
                    <SectionCard title="XAT 2027 exam pattern" icon="ClipboardList"><Xat2027Pattern /></SectionCard>
                ) : null}

                {verifiedGuide && !nimcetDemoSection ? <VerifiedExamApplicationEvidence evidence={verifiedGuide} /> : null}
                {!nimcetDemoSection && !verifiedGuide && !(xatSchedule && ['eligibility', 'pattern'].includes(section)) && Object.hasOwn(htmlBySection, section) && !catScheduleSection && !pendingScheduleSection && !jeeScheduleSection && !iniScheduleSection && !lawAdmitCard && !((xatSchedule || engineeringSchedule) && section === 'application') ? (
                    <SectionCard title={meta.title} icon="FileText">
                        <GuideContent html={htmlBySection[section]} missing="This information is not recorded for the cycle. Check the conducting body’s current official bulletin for requirements and instructions." />
                    </SectionCard>
                ) : null}

                {['application', 'cutoff', 'counselling', 'result'].includes(section) && <ExamResearchLinks slug={exam.slug} shortName={exam.shortName} portal={portalHref} section={section} />}

                <CtaBanner
                    title={`Have questions about ${exam.shortName}?`}
                    description="Get free guidance on eligibility, preparation and counselling from an expert."
                    ctaLabel="Book free counselling"
                    ctaUrl={`/book-counselling?exam=${exam.slug}`}
                    tone="teal"
                />
            </div>
        </>
    );
}

export const dynamicParams = false;
export function generateStaticParams({ params }: { params: { slug?: string } }) {
    if (!params.slug) return [];
    return EXAM_SECTION_SEGMENTS.map(section => ({ section }));
}
