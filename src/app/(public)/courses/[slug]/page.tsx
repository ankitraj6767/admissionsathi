import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { notFound, redirect } from 'next/navigation';
import { PageHeader } from '@/components/shared/page-header';
import {
    CtaBanner,
    DataNotice,
    FaqAccordion,
    SectionCard,
} from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { CourseCard, toCourseCard } from '@/components/courses/course-card';
import { getCourseDetail } from '@/services/course.service';
import { ViewCountTracker } from '@/components/analytics/view-count-tracker';
import { GuideContent, GuideFacts, recordedGuideAmount } from '@/components/shared/guide-content';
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
                        durationMonths: course.durationMonths,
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
                        <SectionCard title="Course overview" icon={course.icon ?? 'GraduationCap'}>
                            <GuideFacts
                                className="mb-4"
                                items={[
                                    { label: 'Level', value: course.level || 'Not recorded' },
                                    { label: 'Duration', value: course.durationLabel || 'Not recorded' },
                                    { label: 'Study modes', value: course.studyModes?.join(', ') || 'Not recorded' },
                                    { label: 'Catalogue college count', value: course.collegeCount ?? 'Not recorded' },
                                ]}
                            />
                            <GuideContent html={course.overview} missing="A detailed overview is not published in our catalogue. Check the exact curriculum and award with individual institutions." />
                        </SectionCard>

                        <SectionCard title="Eligibility" icon="ShieldCheck">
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
                        </SectionCard>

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

                        <SectionCard title="Career & salary" icon="TrendingUp" description="Recorded indicative figures vary by role, institution, geography and experience; they are not placement guarantees.">
                            <GuideFacts
                                className="mb-3"
                                items={[
                                    {
                                        label: 'Recorded salary (from)',
                                        value: recordedGuideAmount(course.averageSalary?.min, 'INR'),
                                    },
                                    {
                                        label: 'Recorded salary (up to)',
                                        value: recordedGuideAmount(course.averageSalary?.max, 'INR'),
                                    },
                                ]}
                            />
                            <GuideContent html={course.careerHtml} missing="Detailed career guidance is not yet recorded for this programme." />
                            <DataNotice className="mt-3" note={course.averageSalary?.note} />

                            {course.jobRoles?.length ? (
                                <div className="mt-3">
                                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-ink-soft">Job roles</p>
                                    <div className="flex flex-wrap gap-1.5">
                                        {course.jobRoles.map((role) => (
                                            <Badge key={role} tone="navy" size="lg">
                                                {role}
                                            </Badge>
                                        ))}
                                    </div>
                                </div>
                            ) : null}

                            {course.topRecruiters?.length ? (
                                <div className="mt-3">
                                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-ink-soft">
                                        Top recruiters
                                    </p>
                                    <div className="flex flex-wrap gap-1.5">
                                        {course.topRecruiters.map((recruiter) => (
                                            <Badge key={recruiter} tone="neutral" size="lg">
                                                {recruiter}
                                            </Badge>
                                        ))}
                                    </div>
                                </div>
                            ) : null}
                        </SectionCard>

                        {colleges.length > 0 ? (
                            <SectionCard
                                title={`Colleges offering ${course.shortName ?? course.name}`}
                                icon="Building2"
                                actions={
                                    <Link href={`/colleges/course/${course.slug}`} className="link-more">
                                        Browse directory →
                                    </Link>
                                }
                            >
                                <ul className="divide-y divide-line">
                                    {colleges.slice(0, 6).map((row) => (
                                        <li key={String(row._id)} className="flex flex-wrap items-start justify-between gap-3 py-3">
                                            <div className="min-w-0">
                                                <Link
                                                    href={`/colleges/${row.collegeSlug}`}
                                                    className="block break-words text-sm font-bold text-ink hover:text-navy-700"
                                                >
                                                    {row.collegeName}
                                                </Link>
                                                <p className="text-[11px] text-ink-soft">
                                                    {row.durationLabel || 'Duration not recorded'} · {row.studyMode || 'Mode not recorded'}
                                                    {row.totalSeats != null ? ` · ${row.totalSeats} seats recorded` : ' · Seats not recorded'}
                                                </p>
                                            </div>
                                            <Link href={`/colleges/${row.collegeSlug}/fees`} className="min-w-0 rounded-xl bg-navy-50 px-3 py-2 text-xs font-semibold text-navy-700 hover:underline"><span className="block">Recorded annual fee</span><span className="block font-bold">{recordedGuideAmount(row.annualFee, 'INR')}</span><span className="block mt-1">College fee sources →</span></Link>
                                        </li>
                                    ))}
                                </ul>
                            </SectionCard>
                        ) : (
                            <SectionCard title="College options" icon="Building2">
                                <GuideContent missing="No college programme records are linked in this catalogue. That does not mean the course is unavailable. Check institution websites and browse related courses." />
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
                                <Link href={`/courses/${course.slug}/admission`} className="flex min-h-11 items-center justify-between rounded-xl bg-navy px-3 py-2 text-sm font-bold text-white hover:bg-navy-800">Check eligibility →</Link>
                                <Link href="/college-match" className="flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-semibold text-navy-700 hover:bg-navy-50">Find matching colleges →</Link>
                                <Link href="/scholarships" className="flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-semibold text-navy-700 hover:bg-navy-50">Explore scholarships →</Link>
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
                                    <span className="text-ink-soft">Catalogue college count</span>
                                    <span className="font-bold text-ink">{course.collegeCount ?? 'Not recorded'}</span>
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
