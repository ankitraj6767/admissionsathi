import { Suspense } from 'react';
import { isNimcet2027DemoCard } from '@/config/nimcet-2027-demo';
import type { Metadata } from 'next';
import { managementCollegeExam } from '@/config/management-exam-colleges';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { cat2027, isCat2027 } from '@/config/cat-2027';
import { iniCetJanuary2027Schedule, jeeMain2027Schedule, pending2027Schedule, unverifiedDateStatus } from '@/config/exam-calendar-2027';
import { Engineering2027ExamDate } from '@/components/exams/engineering-2027-schedule';
import { engineering2027Schedule } from '@/config/engineering-2027';
import { isXat2027, xat2027 } from '@/components/exams/xat-2027-schedule';
import { Gate2027ExamDates, isGate2027 } from '@/components/exams/gate-2027-schedule';
import { law2027Schedule } from '@/components/exams/law-2027-schedule';
import { PageHeader } from '@/components/shared/page-header';
import { FilterPanel } from '@/components/shared/filter-panel';
import { SortSelect } from '@/components/shared/sort-select';
import { Pagination } from '@/components/shared/pagination';
import { SearchBox } from '@/components/search/search-box';
import { Badge, EmptyState, IconTile } from '@/components/ui/primitives';
import {
    EXAM_SORTS,
    buildExamFilterGroups,
    resolveExamFilters,
    searchExams,
    type ExamSearchParams,
} from '@/services/exam.service';
import { formatDate } from '@/lib/utils';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd, buildItemListJsonLd } from '@/lib/seo/json-ld';

export async function generateMetadata({
    searchParams,
}: {
    searchParams: Promise<ExamSearchParams>;
}): Promise<Metadata> {
    const params = await searchParams;
    return buildMetadata({
        title: 'Entrance Exams in India — Dates, Eligibility, Pattern & Results',
        description:
            'Track engineering, medical, management, law and university entrance exams: registration windows, exam dates, eligibility, pattern, syllabus, results and counselling.',
        path: '/exams',
        noIndex: Boolean(params.q),
    });
}

export default async function ExamsPage({
    searchParams,
}: {
    searchParams: Promise<ExamSearchParams>;
}) {
    const params = await searchParams;
    const filters = resolveExamFilters(params);
    const [result, filterGroups] = await Promise.all([searchExams(filters), buildExamFilterGroups()]);

    return (
        <>
            <JsonLd
                data={[
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: 'Exams', href: '/exams' },
                    ]),
                    buildItemListJsonLd(
                        result.items.map((e) => ({ name: e.shortName, url: `/exams/${e.slug}` })),
                        'Entrance exams',
                    ),
                ]}
            />

            <PageHeader
                variant="directory"
                eyebrow="Exam tracker"
                title="Entrance exams"
                description="Registration windows, exam dates, eligibility, pattern, syllabus, cut-off trends and counselling — for published exams. Always confirm dates on the exam authority’s website."
                breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Exams' }]}
            >
                <div className="max-w-2xl">
                    <SearchBox key={params.q ?? ''} initialQuery={params.q ?? ''} searchPath="/exams" directoryParams={{ ...params }} ariaLabel="Search exams" placeholder="Search exams, e.g. JEE Main, NEET, CAT…" types={['exam']} size="md" />
                </div>
            </PageHeader>

            <div className="shell py-6">
                <div className="grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
                    <Suspense><FilterPanel groups={filterGroups.map((group) => ({ ...group, type: group.key === 'level' ? 'radio' : group.type }))} basePath="/exams" contextFilters={[{ key: 'year', label: 'Exam year' }]} className="sticky top-24 self-start" /></Suspense>

                    <div>
                        <div className="mb-4 flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-panel border border-line bg-white p-3 sm:p-4">
                            <p className="text-sm text-ink-soft">
                                <span className="font-bold text-ink">{result.total}</span> exams tracked
                            </p>
                            <Suspense><SortSelect options={EXAM_SORTS} basePath="/exams" defaultValue="default" /></Suspense>
                        </div>

                        {result.items.length === 0 ? (
                            <EmptyState icon="FileText" title="No exams match these filters" description="Try a different keyword or remove a filter. An empty result does not mean that an exam is unavailable." action={<Link href="/exams" className="inline-flex min-h-11 items-center rounded-xl bg-navy px-4 text-sm font-bold text-white">Reset filters</Link>} />
                        ) : (
                            <ul className="grid gap-3 sm:grid-cols-2">
                                {result.items.map((exam) => {
                                    const lawSchedule = law2027Schedule(exam.slug, exam.examYear);
                                    const catSchedule = isCat2027(exam.slug, exam.examYear);
                                    const jeeSchedule = jeeMain2027Schedule(exam.slug, exam.examYear);
                                    const pendingSchedule = pending2027Schedule(exam.slug, exam.examYear);
                                    const nimcetDemo = isNimcet2027DemoCard(exam);
                                    const iniSchedule = iniCetJanuary2027Schedule(exam.slug, exam.examYear);
                                    const gateSchedule = isGate2027(exam.slug, exam.examYear);
                                    const xatSchedule = isXat2027(exam.slug, exam.examYear);
                                    const engineeringSchedule = engineering2027Schedule(exam.slug, exam.examYear);
                                    return (
                                        <li key={String(exam._id)}>
                                            <article className="flex h-full flex-col rounded-panel border border-line bg-white p-4 shadow-card transition-all hover:-translate-y-0.5 hover:border-navy-200 hover:shadow-raised">
                                                <div className="flex items-start gap-3">
                                                    <IconTile icon="FileText" tone="navy" />
                                                    <div className="min-w-0 flex-1">
                                                        <h2 className="text-[14px] font-extrabold text-ink">
                                                            <Link href={`/exams/${exam.slug}`} className="hover:text-navy-700">
                                                                {exam.shortName} {exam.examYear}
                                                            </Link>
                                                        </h2>
                                                        <p className="mt-0.5 line-clamp-1 text-[11.5px] text-ink-soft">{exam.name}</p>
                                                    </div>
                                                    {exam.predictorEnabled ? <Badge tone="green">Predictor</Badge> : null}
                                                </div>

                                                <dl className="mt-3 grid grid-cols-2 gap-2 text-[11.5px]">
                                                    <div>
                                                        <dt className="text-ink-soft">{jeeSchedule ? 'Session 2 regular registration deadline' : iniSchedule ? 'Official schedule' : engineeringSchedule ? 'Registration opens' : gateSchedule ? 'Registration' : 'Registration ends'}</dt>
                                                        <dd className="font-semibold text-ink">{jeeSchedule ? <time dateTime={jeeSchedule.session2.regularCloses.iso}>{jeeSchedule.session2.regularCloses.label}</time> : iniSchedule ? <a href={iniSchedule.keyDates} className="underline">See AIIMS Key Dates</a> : (nimcetDemo || pendingSchedule) ? unverifiedDateStatus : catSchedule ? cat2027.status : gateSchedule ? 'Registration closed' : lawSchedule ? <time dateTime={lawSchedule.registrationCloses.iso}>{lawSchedule.registrationCloses.label}</time> : xatSchedule ? <time dateTime={xat2027.closes.iso}>{xat2027.closes.label}</time> : engineeringSchedule ? engineeringSchedule.registration : formatDate(exam.registrationEnd)}</dd>
                                                    </div>
                                                    <div>
                                                        <dt className="text-ink-soft">{jeeSchedule ? 'Session 1 and 2 exam dates' : iniSchedule ? 'January 2027 session exam' : gateSchedule ? 'Exam dates (tentative)' : 'Exam date'}</dt>
                                                        <dd className="font-semibold text-ink">{jeeSchedule ? <>{jeeSchedule.examDates}; {jeeSchedule.session2.examDates}</> : iniSchedule ? <time dateTime={iniSchedule.exam.iso}>{iniSchedule.exam.label}</time> : (nimcetDemo || pendingSchedule) ? unverifiedDateStatus : catSchedule ? cat2027.status : gateSchedule ? <Gate2027ExamDates /> : lawSchedule ? <time dateTime={lawSchedule.exam.iso}>{lawSchedule.exam.label}</time> : xatSchedule ? <time dateTime={xat2027.exam.iso}>{xat2027.exam.label}</time> : engineeringSchedule ? <Engineering2027ExamDate schedule={engineeringSchedule} /> : formatDate(exam.examDateFrom)}</dd>
                                                    </div>
                                                    {iniSchedule ? (
                                                        <div>
                                                            <dt className="text-ink-soft">January 2027 session result</dt>
                                                            <dd className="font-semibold text-ink"><a href={iniSchedule.results} className="underline">{iniSchedule.resultsStatus}</a></dd>
                                                        </div>
                                                    ) : null}
                                                    {jeeSchedule ? (
                                                        <div>
                                                            <dt className="text-ink-soft">Session 2 correction deadline (registered candidates)</dt>
                                                            <dd className="font-semibold text-ink"><time dateTime={jeeSchedule.session2.correctionCloses.iso}>{jeeSchedule.session2.correctionCloses.label}</time></dd>
                                                        </div>
                                                    ) : null}
                                                    <div>
                                                        <dt className="text-ink-soft">Mode</dt>
                                                        <dd className="font-semibold text-ink">{exam.mode?.[0] ?? '—'}</dd>
                                                    </div>
                                                    <div>
                                                        <dt className="text-ink-soft">Colleges accepting</dt>
                                                        <dd className="font-semibold text-ink">{nimcetDemo ? unverifiedDateStatus : managementCollegeExam(exam.slug) ? 'Not verified' : exam.acceptedByCollegeCount}</dd>
                                                    </div>
                                                </dl>

                                                <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3">
                                                    <Link href={`/exams/${exam.slug}/dates`} className="text-[11.5px] font-bold text-navy-600 hover:text-orange">
                                                        Important dates
                                                    </Link>
                                                    <Link
                                                        href={`/exams/${exam.slug}`}
                                                        className="inline-flex h-8 items-center rounded-[8px] bg-navy px-3 text-[11.5px] font-bold text-white hover:bg-navy-800"
                                                    >
                                                        Exam details
                                                    </Link>
                                                </div>
                                            </article>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}

                        <Pagination
                            className="mt-6"
                            basePath="/exams"
                            params={params as Record<string, string | undefined>}
                            page={result.page}
                            totalPages={result.totalPages}
                            total={result.total}
                            pageSize={result.pageSize}
                        />
                    </div>
                </div>
            </div>
        </>
    );
}
