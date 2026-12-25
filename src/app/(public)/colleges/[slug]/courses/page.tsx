import { resolveProgrammeFeeSchedules } from '@/lib/programme-fee-fallback';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { notFound } from 'next/navigation';
import { CtaBanner, SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { SafeLink } from '@/components/shared/safe-link';
import { getCollegeDetail, getCollegeDetailCourses, checkCollegeProgrammeRelations } from '@/services/college.service';
import { formatCompactINR, formatDate } from '@/lib/utils';
import { safeWebUrl } from '@/lib/url';
import { ProgrammeFeeScheduleLink } from '@/components/colleges/programme-fee-schedules';
import { ProgrammeRecognitionEvidence } from '@/components/colleges/programme-recognition-evidence';
import { getProgrammeRecognitionEvidence } from '@/lib/programme-recognition-evidence';
import { OfficialProgrammeReferences } from '@/components/colleges/official-programme-references';
import { resolveProgrammeReferences } from '@/lib/programme-reference-fallback';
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
    const sourced = courses.filter((course) => safeWebUrl(course.provenance?.programmeSourceUrl)).length;
    const websiteHref = safeWebUrl(college.contact?.website);
    const scheduleCounts = new Map(courses.map((course) => [String(course._id), resolveProgrammeFeeSchedules(college, course).schedules.length]));
    const recognition = getProgrammeRecognitionEvidence(college, courses);
    const programmeReferences = await resolveProgrammeReferences(college, courses, (id) => checkCollegeProgrammeRelations(id));
    const curriculumSources = getProgrammeCurriculumSources(college, courses, programmeReferences);

    return (
        <div className="space-y-4">
            <SectionCard
                title={`Courses & fees at ${college.shortName ?? college.name}`}
                icon="GraduationCap"
                description={`${courses.length} published programme records across ${levels.length} levels · ${sourced} with a recorded programme source. This may not be the complete institution catalogue.`}
            >
                {courses.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-line bg-muted/40 p-5 text-sm">
                        <p className="font-extrabold text-navy-900">No published programmes yet</p>
                        <p className="mt-1 leading-relaxed text-ink-soft">This is a gap in our catalogue, not evidence the college has no courses. Check the institution for its complete offer.</p>
                        {websiteHref ? <SafeLink href={websiteHref} className="mt-3 min-h-11 font-semibold text-navy-700 underline underline-offset-2">Institution website</SafeLink> : null}
                    </div>
                ) : (
                    <div className="min-w-0 space-y-6">
                        <div className="rounded-2xl border border-navy-100 bg-navy-50/60 p-4">
                            <p className="text-sm font-bold text-navy-900">Check the evidence before applying</p>
                            <p className="mt-1 text-xs leading-relaxed text-ink-soft">Recorded fees, seat counts, dates and admission status may be incomplete or stale. Confirm the current admissions cycle on the linked institution pages. An unrecorded value is not a zero or a closed application.</p>
                            <Link href="/admission-planner" className="mt-2 inline-flex min-h-10 items-center text-xs font-bold text-navy-700 underline underline-offset-2">Organise your application deadlines →</Link>
                        </div>
                        {levels.length > 1 ? (
                            <nav aria-label="Programme levels" className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-semibold text-ink-soft">Jump to level:</span>
                                {levels.map(([level, rows], index) => <a key={level} href={`#programme-level-${index}`} className="inline-flex min-h-10 items-center gap-2 rounded-pill border border-line bg-white px-3 text-xs font-bold text-navy-700 hover:bg-navy-50">{level}<span className="text-ink-soft">{rows.length}</span></a>)}
                            </nav>
                        ) : null}
                        {levels.map(([level, rows], index) => (
                            <div key={level} id={`programme-level-${index}`} className="min-w-0 scroll-mt-28">
                                <h3 className="mb-3 flex items-center gap-2 border-b border-line pb-2 text-base font-extrabold text-navy-800">
                                    {level}
                                    <Badge tone="neutral">{rows.length}</Badge>
                                </h3>
                                <div className="grid gap-3 md:hidden">
                                    {rows.map((row) => (
                                        <article key={String(row._id)} className="min-w-0 rounded-2xl border border-line bg-white p-4">
                                            <h4 className="break-words text-base font-extrabold text-navy-900">{row.courseName}</h4>
                                            <p className="mt-1 text-xs text-ink-soft">{row.durationLabel || 'Duration not recorded'}{row.studyMode ? ' · ' + row.studyMode : ' · Mode not recorded'}</p>
                                            <dl className="mt-3 grid grid-cols-2 gap-3 rounded-xl bg-muted p-3 text-xs">
                                                <div><dt className="text-ink-soft">Recorded annual fee</dt><dd className="mt-1 font-semibold">{row.annualFee != null ? formatCompactINR(row.annualFee) : 'Not recorded'}</dd></div>
                                                <div><dt className="text-ink-soft">Recorded total fee</dt><dd className="mt-1 font-semibold">{row.totalFee != null ? formatCompactINR(row.totalFee) : 'Not recorded'}</dd></div>
                                                <div><dt className="text-ink-soft">Admission deadline</dt><dd className="mt-1 font-semibold">{row.applicationDeadline ? formatDate(row.applicationDeadline) : 'Not recorded'}</dd></div>
                                                <div><dt className="text-ink-soft">Seats</dt><dd className="mt-1 font-semibold">{row.totalSeats ?? 'Not recorded'}</dd></div>
                                                <div><dt className="text-ink-soft">Status</dt><dd className="mt-1 font-semibold">{row.admissionOpen === true ? 'Reported open' : row.admissionOpen === false ? 'Reported closed' : 'Check admissions'}</dd></div>
                                            </dl>
                                            {row.provenance?.retrievedOn ? <p className="mt-3 text-xs text-ink-soft">Source reviewed {formatDate(row.provenance.retrievedOn)}</p> : null}
                                            <div className="mt-2">
                                                <ProgrammeFeeScheduleLink collegeSlug={college.slug} id={String(row._id)} count={scheduleCounts.get(String(row._id)) ?? 0} />
                                            </div>
                                            <div className="mt-3 flex flex-wrap gap-2">
                                                <SafeLink href={safeWebUrl(row.provenance?.programmeSourceUrl)} className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold text-navy-700" fallback={<span className="text-xs text-ink-soft">Programme source not recorded</span>}>Programme source</SafeLink>
                                                <SafeLink href={safeWebUrl(row.provenance?.admissionsUrl)} className="min-h-11 rounded-xl bg-navy px-3 text-sm font-semibold text-white" fallback={<span className="text-xs text-ink-soft">Admissions source not recorded</span>}>Official admissions</SafeLink>
                                            </div>
                                        </article>
                                    ))}
                                </div>
                                <div className="hidden overflow-x-auto md:block">
                                    <table className="w-full text-left text-[12.5px]">
                                        <thead>
                                            <tr className="border-b border-line text-[10.5px] uppercase tracking-wide text-ink-soft">
                                                <th scope="col" className="py-2 pr-3">Course</th>
                                                <th scope="col" className="py-2 pr-3">Duration</th>
                                                <th scope="col" className="py-2 pr-3">Mode</th>
                                                <th scope="col" className="py-2 pr-3">Seats</th>
                                                <th scope="col" className="py-2 pr-3">Recorded annual fee</th>
                                                <th scope="col" className="py-2 pr-3">Recorded total fee</th>
                                                <th scope="col" className="py-2 pr-3">Deadline / status</th>
                                                <th scope="col" className="py-2">Official source</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {rows.map((row) => (
                                                <tr key={String(row._id)} className="border-b border-line/70 last:border-0">
                                                    <td className="py-2.5 pr-3 font-semibold text-ink">{row.courseName}</td>
                                                    <td className="py-2.5 pr-3 text-ink-soft">{row.durationLabel || "Not recorded"}</td>
                                                    <td className="py-2.5 pr-3 text-ink-soft">{row.studyMode || "Not recorded"}</td>
                                                    <td className="py-2.5 pr-3 text-ink-soft">{row.totalSeats ?? 'Not recorded'}</td>
                                                    <td className="py-2.5 pr-3 font-bold text-ink">{row.annualFee != null ? formatCompactINR(row.annualFee) : "Not recorded"}</td>
                                                    <td className="py-2.5 pr-3 text-ink-soft">{row.totalFee != null ? formatCompactINR(row.totalFee) : "Not recorded"}</td>
                                                    <td className="py-2.5 pr-3 text-ink-soft">{row.applicationDeadline ? formatDate(row.applicationDeadline) : "Not recorded"}<span className="mt-1 block text-xs">{row.admissionOpen === true ? 'Reported open' : row.admissionOpen === false ? 'Reported closed' : 'Check admissions'}</span></td>
                                                    <td className="py-2.5 text-ink-soft">
                                                        <div className="flex flex-col gap-1">
                                                            <ProgrammeFeeScheduleLink collegeSlug={college.slug} id={String(row._id)} count={scheduleCounts.get(String(row._id)) ?? 0} />
                                                            <SafeLink href={safeWebUrl(row.provenance?.programmeSourceUrl)} className="font-semibold text-navy-700 underline underline-offset-2" fallback={<span>Not recorded</span>}>Programme</SafeLink>
                                                            <SafeLink href={safeWebUrl(row.provenance?.admissionsUrl)} className="font-semibold text-navy-700 underline underline-offset-2">Admissions</SafeLink>
                                                            {row.provenance?.retrievedOn ? <span className="text-[11px] text-ink-soft">Reviewed {formatDate(row.provenance.retrievedOn)}</span> : null}
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </SectionCard>

            <OfficialProgrammeReferences programmes={programmeReferences} />
            <ProgrammeCurriculumSources rows={curriculumSources} sourceOnly={courses.length === 0} />
            <ProgrammeRecognitionEvidence rows={recognition} />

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
