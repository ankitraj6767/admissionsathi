import { GujaratMbaCourseSourceEvidence } from '@/components/shared/gujarat-mba-source-linkage';
import { CutnMcomCourseSourceEvidence } from '@/components/shared/cutn-mcom-source-linkage';
import { MbaHistoricalCapDiscovery } from '@/components/courses/mba-historical-cap-discovery';
import { ClatHistoricalCourseCoverage } from '@/components/courses/clat-historical-course-coverage';
import { NcahpCourseAdvisory } from '@/components/courses/ncahp-course-advisory';
import type { Metadata } from 'next';
import { GraduationCap, IndianRupee, ShieldCheck } from 'lucide-react';
import { DecisionJourney } from '@/components/shared/decision-journey';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { DuHistoricalProgrammeCoverage } from '@/components/courses/du-historical-programme-coverage';
import { JosaaHistoricalCourseCoverage } from '@/components/courses/josaa-historical-course-coverage';
import { notFound, redirect } from 'next/navigation';
import { PageHeader } from '@/components/shared/page-header';
import {
    CtaBanner,
    DataNotice,
    FaqAccordion,
    SectionCard,
} from '@/components/shared/content-blocks';
import { CourseCareerEvidence } from '@/components/courses/course-career-evidence';
import { CourseCard, toCourseCard } from '@/components/courses/course-card';
import { getCourseDetail } from '@/services/course.service';
import { ViewCountTracker } from '@/components/analytics/view-count-tracker';
import { GuideContent, GuideFacts, recordedGuideAmount } from '@/components/shared/guide-content';
import { CourseCollegeOption } from '@/components/courses/course-college-option';
import { CourseTabs } from '@/components/courses/course-tabs';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd, buildCourseJsonLd, buildFaqJsonLd } from '@/lib/seo/json-ld';

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    const detail = await getCourseDetail(slug);
    if (!detail || 'redirectTo' in detail) {
        return buildMetadata({ title: 'Course not found', path: `/courses/${slug}`, noIndex: true });
    }
    const { course } = detail;
    return buildMetadata({
        title: course.seo?.title ?? `${course.name} — Eligibility, Fees, Colleges & Career`,
        description:
            course.seo?.description ??
            `${course.name}: eligibility, duration, fees, entrance exams, specialisations, syllabus, top colleges and career options.`,
        path: `/courses/${course.slug}`,
        noIndex: course.seo?.noIndex,
        noFollow: course.seo?.noFollow,
    });
}

export default async function CourseDetailPage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const detail = await getCourseDetail(slug);
    if (!detail) notFound();
    if ('redirectTo' in detail) redirect(`/courses/${detail.redirectTo}`);

    const { course, specializations, colleges, related, articles } = detail;

    const exams = (course.entranceExams ?? []) as unknown as {
        _id: string;
        slug: string;
        shortName: string;
        name: string;
    }[];

    const faqJson = buildFaqJsonLd((course.faqs ?? []).map((f) => ({ question: f.question, answer: f.answer })));



    return (
        <>
            <ViewCountTracker entity="course" id={String(course._id)} slug={course.slug} />
            <JsonLd
                data={[
                    buildCourseJsonLd({
                        name: course.name,
                        slug: course.slug,
                        description: course.overview,
                        level: course.level,
                    }),
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: 'Courses', href: '/courses' },
                        { label: course.name, href: `/courses/${course.slug}` },
                    ]),
                    ...(faqJson ? [faqJson] : []),
                ]}
            />

            <PageHeader
                variant="directory"
                eyebrow={course.categoryName || "Course guide"}
                title={course.name}
                description={[course.level, course.durationLabel].filter(Boolean).join(" · ") || "Explore this programme, institution-level requirements and your next steps."}
                breadcrumbs={[
                    { label: 'Home', href: '/' },
                    { label: 'Courses', href: '/courses' },
                    { label: course.shortName ?? course.name },
                ]}
                actions={
                    <>
                        <Link
                            href={`/colleges/course/${course.slug}`}
                            className="inline-flex min-h-11 items-center rounded-xl bg-navy px-4 text-sm font-bold text-white hover:bg-navy-800"
                        >
                            Browse colleges
                        </Link>
                        <Link
                            href="/admission-planner"
                            className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-4 text-sm font-bold text-navy-700 hover:bg-navy-50"
                        >
                            Open admission planner
                        </Link>
                    </>
                }
            >
                <CourseTabs slug={course.slug} />
            </PageHeader>

            <div className="shell py-6">
                <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
                    <div className="min-w-0 space-y-5">
                        <NcahpCourseAdvisory course={course} />
                        <CutnMcomCourseSourceEvidence course={course} />
                        <GujaratMbaCourseSourceEvidence course={course} />
                        <DecisionJourney
                            id="course-decision-summary"
                            eyebrow="Your course decisions"
                            title="Find the right programme for you"
                            description="Compare the exact institution programme, its admission route and your budget before deciding."
                            steps={[
                                {
                                    title: 'Check the entry requirements', icon: ShieldCheck,
                                    detail: 'Confirm qualification, subjects, exam route and admission cycle with the institution.',
                                    action: 'Check eligibility', href: `/courses/${course.slug}/admission`,
                                },
                                {
                                    title: 'Understand the costs', icon: IndianRupee,
                                    detail: 'Read the recorded fee basis and source; a missing amount does not mean a zero fee.',
                                    action: 'Review fee details', href: `/courses/${course.slug}/fees`,
                                },
                                {
                                    title: 'Build a shortlist', icon: GraduationCap,
                                    detail: 'Explore institution programme links and check the current degree, duration and availability.',
                                    action: 'Explore college options', href: `/colleges/course/${course.slug}`,
                                },
                            ]}
                        />
                        <SectionCard title="Course overview" icon={course.icon ?? 'GraduationCap'}>
                            <GuideFacts
                                className="mb-4"
                                items={[
                                    { label: 'Level', value: course.level || 'Not recorded' },
                                    { label: 'Duration', value: course.durationLabel || 'Not recorded' },
                                    { label: 'Study modes', value: course.studyModes?.join(', ') || 'Not recorded' },
                                    ...(course.degreeFamilyMatch ? [{label:course.degreeFamilyMatch.label+' matching institutions',value:course.degreeFamilyMatch.total}] : [{ label: 'Stored exact-course count', value: course.collegeCount ?? 'Not recorded' }]),
                                ]}
                            />
                            <GuideContent html={course.overview} missing="A detailed overview is not published in our catalogue. Check the exact curriculum and award with individual institutions." />
                        </SectionCard>

                        <SectionCard title="Eligibility" icon="ShieldCheck" description="General catalogue guidance, not an eligibility decision. Check the specific programme and admission cycle.">
                            <GuideContent html={course.eligibility} missing="Eligibility requirements are not recorded. Verify your qualification, subjects and category against each institution’s official admission notice." />
                            <Link href={`/courses/${course.slug}/admission`} className="mt-2 inline-flex min-h-10 items-center text-sm font-semibold text-navy-700 underline underline-offset-2">Review admission requirements →</Link>
                        </SectionCard>

                        <SectionCard title="Admission process" icon="Route">
                            <GuideContent html={course.admissionProcess} missing="The admission route is not recorded. Individual institutions may use different entrance exams, merit lists or counselling rounds." />
                            {exams.length > 0 ? (
                                <div className="mt-3 flex flex-wrap gap-1.5">
                                    {exams.map((exam) => (
                                        <Link key={String(exam._id)} href={`/exams/${exam.slug}`} className="chip">
                                            {exam.shortName}
                                        </Link>
                                    ))}
                                </div>
                            ) : null}
                            <Link href={`/courses/${course.slug}/admission#course-institution-admission-sources`} className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">Review linked institution admission sources →</Link>
                        </SectionCard>

                        <DuHistoricalProgrammeCoverage course={course} />
                        <JosaaHistoricalCourseCoverage course={course} />
                        <ClatHistoricalCourseCoverage course={course} />
                        <MbaHistoricalCapDiscovery course={course} />
                        <SectionCard title="Recorded course fee range" icon="IndianRupee" description="Indicative catalogue amounts, not a current institutional fee quote. Verify the applicable academic cycle, fee basis and category.">
                            <GuideFacts
                                items={[
                                    { label: 'Recorded fee (from)', value: recordedGuideAmount(course.averageFee?.min, course.averageFee?.currency) },
                                    { label: 'Recorded fee (up to)', value: recordedGuideAmount(course.averageFee?.max, course.averageFee?.currency) },
                                    { label: 'Currency', value: course.averageFee?.currency || 'Not recorded' },
                                ]}
                            />
                            <DataNotice className="mt-3" note={course.averageFee?.note} />
                            <Link href={`/courses/${course.slug}/fees`} className="mt-2 inline-flex min-h-10 items-center text-sm font-semibold text-navy-700 underline underline-offset-2">Compare recorded college fees →</Link>
                        </SectionCard>

                        {specializations.length > 0 ? (
                            <SectionCard
                                title="Specialisations"
                                icon="ListChecks"
                                description={`${specializations.length} catalogue specialisations`}
                                actions={
                                    <Link href={`/courses/${course.slug}/specializations`} className="link-more">
                                        View all →
                                    </Link>
                                }
                            >
                                <ul className="grid gap-2 sm:grid-cols-2">
                                    {specializations.slice(0, 8).map((spec) => (
                                        <li
                                            key={String(spec._id)}
                                            className="rounded-[10px] border border-line px-3 py-2.5 text-[12.5px]"
                                        >
                                            <p className="font-bold text-ink">{spec.name}</p>
                                            {spec.description ? (
                                                <p className="mt-0.5 line-clamp-2 text-[11.5px] text-ink-soft">{spec.description}</p>
                                            ) : null}
                                        </li>
                                    ))}
                                </ul>
                            </SectionCard>
                        ) : null}

                        <SectionCard title="Syllabus" icon="BookOpenCheck">
                            <GuideContent html={course.syllabusHtml} missing="The syllabus is not recorded. Confirm the curriculum from each university’s current programme handbook." />
                        </SectionCard>

                        <SectionCard title="Career guidance and recorded outcomes" icon="Compass" description="Investigate career directions, not salary or placement guarantees.">
                            <CourseCareerEvidence course={course} />
                        </SectionCard>

                        {course.degreeFamilyMatch ? <SectionCard title={course.degreeFamilyMatch.label+' institution directory'} icon="Building2" description="Matches exact published programme relationships and reviewed degree specialisations.">
                            <p className="text-sm font-bold text-navy-900">{course.degreeFamilyMatch.total.toLocaleString('en-IN')} matching institutions</p>
                            <p className="mt-2 text-sm leading-relaxed text-ink-soft">{course.degreeFamilyMatch.active.toLocaleString('en-IN')} with active matching catalogue programme records{course.degreeFamilyMatch.officialReferences>0?` and ${course.degreeFamilyMatch.officialReferences.toLocaleString('en-IN')} additional official JoSAA 2026–27 source references`:''}. Matches include reviewed degree specialisations, not just the generic course record. They do not establish current seats, tuition or admissions.</p>
                            <Link href={`/colleges/course/${course.slug}`} className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Browse matching degree-family institutions →</Link>
                        </SectionCard> : null}
                        {colleges.length > 0 ? (
                            <SectionCard
                                title={`Institution programmes linked to ${course.shortName ?? course.name}`}
                                icon="Building2"
                                description="Up to six recorded programme examples from published institutions, not a complete or current admission list."
                                actions={
                                    <Link href={`/colleges/course/${course.slug}`} className="link-more">
                                        Browse directory →
                                    </Link>
                                }
                            >
                                <div className="grid min-w-0 gap-3 xl:grid-cols-2">
                                    {colleges.slice(0, 6).map((row) => <CourseCollegeOption key={String(row._id)} row={row} />)}
                                </div>
                            </SectionCard>
                        ) : (
                            <SectionCard title="College options" icon="Building2">
                                <GuideContent missing="No exact programme examples are linked to this particular course record. That does not mean the course is unavailable. Check institution websites and browse related courses." />
                                <Link href="/college-match" className="mt-2 inline-flex min-h-10 items-center text-sm font-semibold text-navy-700 underline underline-offset-2">Find matching colleges →</Link>
                            </SectionCard>
                        )}

                        {course.faqs?.length ? (
                            <SectionCard title="FAQs" icon="CircleHelp">
                                <FaqAccordion faqs={course.faqs.map((f) => ({ question: f.question, answer: f.answer }))} />
                            </SectionCard>
                        ) : null}

                        <CtaBanner
                            title={`Is ${course.shortName ?? course.name} right for you?`}
                            description="Get a free counselling session to match this course with your marks, budget and career goal."
                            ctaLabel="Book free counselling"
                            ctaUrl={`/book-counselling?course=${course.slug}`}
                        />
                    </div>

                    <aside className="min-w-0 space-y-4">
                        <SectionCard title="Plan your next step" icon="ListChecks" description="Build a shortlist and confirm the official requirements.">
                            <div className="grid gap-2">
                                <Link href="/college-match" className="flex min-h-11 items-center rounded-xl bg-navy px-3 text-sm font-bold text-white hover:bg-navy-800">Find matching colleges →</Link>
                                <Link href="/scholarship-finder" className="flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-semibold text-navy-700 hover:bg-navy-50">Explore scholarship sources →</Link>
                                <Link href="/institution-admission-notices" className="flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-semibold text-navy-700 hover:bg-navy-50">Check official institution notices →</Link>
                                <Link href="/compare-colleges" className="flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-semibold text-navy-700 hover:bg-navy-50">Compare shortlisted colleges →</Link>
                                <Link href={`/book-counselling?course=${course.slug}`} className="flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-semibold text-navy-700 hover:bg-navy-50">Get free guidance →</Link>
                            </div>
                        </SectionCard>
                        <SectionCard title="Quick facts" icon="Info">
                            <ul className="space-y-2 text-[12.5px]">
                                <li className="flex items-center justify-between gap-2">
                                    <span className="text-ink-soft">Category</span>
                                    <span className="font-bold text-ink">{course.categoryName || 'Not recorded'}</span>
                                </li>
                                <li className="flex items-center justify-between gap-2">
                                    <span className="text-ink-soft">Level</span>
                                    <span className="font-bold text-ink">{course.level || 'Not recorded'}</span>
                                </li>
                                <li className="flex items-center justify-between gap-2">
                                    <span className="text-ink-soft">Duration</span>
                                    <span className="font-bold text-ink">{course.durationLabel || 'Not recorded'}</span>
                                </li>
                                <li className="flex items-center justify-between gap-2">
                                    <span className="text-ink-soft">{course.degreeFamilyMatch ? 'Matching institutions' : 'Stored exact-course count'}</span>
                                    <span className="font-bold text-ink">{course.degreeFamilyMatch?.total ?? course.collegeCount ?? 'Not recorded'}</span>
                                </li>
                            </ul>
                        </SectionCard>

                        {course.skills?.length ? (
                            <SectionCard title="Skills you build" icon="Sparkles">
                                <ul className="flex flex-wrap gap-1.5">
                                    {course.skills.map((skill) => (
                                        <li key={skill} className="chip">
                                            {skill}
                                        </li>
                                    ))}
                                </ul>
                            </SectionCard>
                        ) : null}

                        {articles.length > 0 ? (
                            <SectionCard title="Related reading" icon="Newspaper">
                                <ul className="space-y-2">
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
                    </aside>
                </div>

                {related.length > 0 ? (
                    <section className="mt-6">
                        <h2 className="section-title mb-3">Related courses</h2>
                        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                            {related.map((item) => (
                                <CourseCard key={String(item._id)} course={toCourseCard(item)} />
                            ))}
                        </div>
                    </section>
                ) : null}
            </div>
        </>
    );
}
