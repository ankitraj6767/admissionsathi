import type { Metadata } from 'next';
import { cache } from 'react';
import { ManagementCollegeSource } from '@/components/exams/management-college-source';
import { managementCollegeExam } from '@/config/management-exam-colleges';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { law2027CollegeExam } from '@/config/law-2027-colleges';
import { Law2027CollegeLinks } from '@/components/exams/law-2027-college-links';
import { BaseExamScheduleSource } from '@/components/exams/base-exam-schedule-evidence';
import { examScheduleDay, getBaseExamScheduleEvidence } from '@/lib/exam-base-schedule';
import { formatExamDate } from '@/lib/exam-calendar-display';
import { isGate2027 } from '@/components/exams/gate-2027-schedule';
import { isXat2027 } from '@/components/exams/xat-2027-schedule';
import { engineering2027Schedule } from '@/config/engineering-2027';
import { isNimcet2027Demo } from '@/config/nimcet-2027-demo';
import { Law2027Schedule, law2027Schedule } from '@/components/exams/law-2027-schedule';
import { cat2027, isCat2027 } from '@/config/cat-2027';
import { iniCetJanuary2027Schedule, jeeMain2027Schedule, pending2027Schedule, unverifiedDateStatus } from '@/config/exam-calendar-2027';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { CollegeCard, toCollegeCard } from '@/components/colleges/college-card';
import { CtaBanner, SectionCard } from '@/components/shared/content-blocks';
import { EmptyState } from '@/components/ui/primitives';
import { getExamBySlug } from '@/db/repositories/exam.repository';
import { getFeaturedStateLinks } from '@/services/geo.service';
import { resolveCollegeFilters, searchColleges } from '@/services/college.service';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd, buildItemListJsonLd } from '@/lib/seo/json-ld';

// Share the public lookup between SEO metadata and the page for this request.
const readExamBySlug = cache((slug: string) => getExamBySlug(slug, { populateRelatedCourses: false }));

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    const exam = await readExamBySlug(slug);
    if (!exam) {
        return buildMetadata({ title: 'Exam not found', path: `/colleges/exam/${slug}`, noIndex: true });
    }
    if (managementCollegeExam(exam.slug)) return buildMetadata({
        title: `${exam.shortName} College Information — Official Sources`,
        description: 'Check official admissions sources and browse related directory listings.',
        path: `/colleges/exam/${exam.slug}`,
    });
    if (law2027CollegeExam(exam.slug, exam.examYear)) return buildMetadata({
        title: `${exam.shortName} 2027 College Information — Official Sources`,
        description: 'Find the official 2027 admissions information and browse the college directory.',
        path: `/colleges/exam/${exam.slug}`,
    });
    return buildMetadata({
        title: `Colleges Accepting ${exam.shortName} ${exam.examYear} — Fees, Cut-off & Admission`,
        description: `Every college that accepts ${exam.shortName} scores, with fees, ranking, accreditation and previous cut-off trends.`,
        path: `/colleges/exam/${exam.slug}`,
    });
}

export default async function CollegesByExamPage({
    params,
    searchParams,
}: {
    params: Promise<{ slug: string }>;
    searchParams: Promise<Record<string, string | undefined>>;
}) {
    const [{ slug }, query] = await Promise.all([params, searchParams]);
    const exam = await readExamBySlug(slug);
    if (!exam) notFound();

    const lawColleges = law2027CollegeExam(exam.slug, exam.examYear);
    const managementExam = managementCollegeExam(exam.slug);
    const directoryOnly = Boolean(lawColleges || managementExam);
    const lawSchedule = law2027Schedule(exam.slug, exam.examYear);
    const filters = await resolveCollegeFilters(query, {
        examId: String(exam._id),
        ...(lawColleges ? { excludeLaw2027Demo: true } : {}),
        ...(managementExam ? { excludeManagementDemo: managementExam } : {}),
    });
    const [result, states] = await Promise.all([
        searchColleges(filters),
        getFeaturedStateLinks(),
    ]);

    const catSchedule = isCat2027(exam.slug, exam.examYear);
    const jeeSchedule = jeeMain2027Schedule(exam.slug, exam.examYear);
    const pendingSchedule = pending2027Schedule(exam.slug, exam.examYear);
    const iniSchedule = iniCetJanuary2027Schedule(exam.slug, exam.examYear);
    const otherSpecial=Boolean(isGate2027(exam.slug,exam.examYear)||isXat2027(exam.slug,exam.examYear)||engineering2027Schedule(exam.slug,exam.examYear));
    const dateStatus = pendingSchedule||isNimcet2027Demo(exam) ? unverifiedDateStatus : catSchedule ? cat2027.status : otherSpecial ? 'See issuer-linked exam dates' : null;
    const baseSource=!dateStatus&&!lawSchedule&&!jeeSchedule&&!iniSchedule?getBaseExamScheduleEvidence(exam):null;
    const baseSourceShown=baseSource&&baseSource.dates.some(row=>['registrationEnd','examDateFrom','resultDate'].includes(row.field));
    const recordedDate=(value:unknown)=>{const day=examScheduleDay(value);return day?formatExamDate(day):'Not recorded';};
    const basePath = `/colleges/exam/${exam.slug}`;

    return (
        <>
            <JsonLd
                data={[
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: 'Colleges', href: '/colleges' },
                        { label: `${exam.shortName} colleges`, href: basePath },
                    ]),
                    buildItemListJsonLd(
                        result.items.map((c) => ({ name: c.name, url: `/colleges/${c.slug}` })),
                        directoryOnly ? `${exam.shortName} directory links` : `Colleges accepting ${exam.shortName}`,
                    ),
                ]}
            />

            <PageHeader
                eyebrow={`${exam.category} • ${exam.level}`}
                title={managementExam ? `${exam.shortName} college information` : lawColleges ? `${exam.shortName} 2027 college information` : `Colleges accepting ${exam.shortName}`}
                description={directoryOnly ? 'Use the official admissions sources below to confirm which institutions accept the exam.' : `${result.total} colleges admit students through ${exam.name}. Compare them on fees, ranking, placements and the courses on offer before counselling opens.`}
                breadcrumbs={[
                    { label: 'Home', href: '/' },
                    { label: 'Colleges', href: '/colleges' },
                    { label: `${exam.shortName} colleges`, href: `/colleges/exam/${exam.slug}` },
                ]}
                actions={
                    <>
                        <Link
                            href={`/exams/${exam.slug}`}
                            className="inline-flex h-10 items-center rounded-[10px] bg-white px-4 text-[13px] font-bold text-navy-800"
                        >
                            Exam details
                        </Link>
                        {exam.predictorEnabled ? (
                            <Link
                                href="/predictors"
                                className="inline-flex h-10 items-center rounded-[10px] bg-orange px-4 text-[13px] font-bold text-white hover:bg-orange-600"
                            >
                                Predict your college
                            </Link>
                        ) : null}
                    </>
                }
            />

            <div className="shell space-y-4 py-6">
                {lawColleges ? <Law2027CollegeLinks exam={lawColleges} /> : null}
                {managementExam ? <ManagementCollegeSource exam={managementExam} /> : null}
                {lawSchedule ? <Law2027Schedule schedule={lawSchedule} /> : (
                <SectionCard title={`${exam.shortName} ${exam.examYear} at a glance`} icon="FileText">
                    <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        {(jeeSchedule ? [
                            { label: 'Conducted by', value: jeeSchedule.organizer },
                            { label: 'Session 1 late registration deadline', value: jeeSchedule.lateCloses.label },
                            { label: 'Session 1 correction deadline', value: jeeSchedule.correctionCloses.label },
                            { label: 'Session 1 exam dates', value: jeeSchedule.examDates },
                        ] : iniSchedule ? [
                            { label: 'Conducted by', value: iniSchedule.organizer },
                            { label: 'January 2027 session exam', value: <time dateTime={iniSchedule.exam.iso}>{iniSchedule.exam.label}</time> },
                            { label: 'January 2027 session result', value: <a href={iniSchedule.results} className="underline">{iniSchedule.resultsStatus}</a> },
                            { label: 'AIIMS updates', value: <a href={iniSchedule.keyDates} className="underline">See Key Dates</a> },
                        ] : [
                            { label: 'Conducted by', value: pendingSchedule?.slug === 'gpat' ? 'Not verified for 2027' : exam.conductingBody },
                            { label: 'Recorded registration end', value: dateStatus ?? recordedDate(exam.registrationEnd) },
                            { label: 'Recorded exam date', value: dateStatus ?? recordedDate(exam.examDateFrom) },
                            { label: 'Recorded result date', value: dateStatus ?? recordedDate(exam.resultDate) },
                        ]).map((item) => (
                            <div key={item.label} className="rounded-[10px] border border-line bg-muted/50 px-3 py-2">
                                <dt className="text-[10.5px] uppercase tracking-wide text-ink-soft">{item.label}</dt>
                                <dd className="mt-0.5 text-[13px] font-bold text-ink">{item.value || '—'}</dd>
                            </div>
                        ))}
                    </dl>
                    {baseSourceShown&&baseSource?<BaseExamScheduleSource evidence={baseSource}/>:!dateStatus&&!jeeSchedule&&!iniSchedule?<p className="mt-2 text-xs text-ink-soft">Catalogue dates are recorded separately from issuer verification. Confirm the current cycle with the issuer.</p>:null}
                    {jeeSchedule ? (
                        <p className="mt-3 text-sm text-ink-soft">
                            The correction window is for registered candidates only.{' '}
                            <Link href="/exams/jee-main/dates" className="font-semibold text-navy-600 underline">See the full Session 1 schedule and NTA notices</Link>.
                        </p>
                    ) : null}
                </SectionCard>
                )}

                <SectionCard title="Narrow down by state" icon="Map">
                    <div className="flex flex-wrap gap-1.5">
                        {states.map((state) => (
                            <Link
                                key={state.id}
                                href={`/colleges?exam=${exam.slug}&state=${state.slug}`}
                                className="chip"
                            >
                                {state.name}
                            </Link>
                        ))}
                    </div>
                </SectionCard>

                <SectionCard title={directoryOnly ? 'Directory links (not an official list)' : `${result.total} colleges accepting ${exam.shortName}`} icon="Building2">
                    {result.items.length === 0 ? (
                        <EmptyState
                            icon="Building2"
                            title={directoryOnly ? "No directory links match these filters" : "No colleges mapped to this exam yet"}
                            description={directoryOnly ? "Use the official admissions sources above for programme-specific information." : "Participating institutes are added as each counselling authority publishes its list."}
                        />
                    ) : (
                        <div className="space-y-3">
                            {result.items.map((college) => (
                                <CollegeCard key={String(college._id)} college={toCollegeCard(college)} />
                            ))}
                        </div>
                    )}

                    <Pagination
                        className="mt-5"
                        basePath={basePath}
                        params={query}
                        page={result.page}
                        totalPages={result.totalPages}
                        total={result.total}
                        pageSize={result.pageSize}
                        showTotal={!directoryOnly}
                    />
                </SectionCard>

                <CtaBanner
                    title={`Not sure which ${exam.shortName} college your score reaches?`}
                    description="Check previous cut-off trends with a counsellor before you lock your choice order."
                    ctaLabel="Book free counselling"
                    ctaUrl="/book-counselling?type=college"
                    tone="teal"
                />
            </div>
        </>
    );
}
