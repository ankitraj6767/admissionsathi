import { IntentLink as Link } from '@/components/ui/intent-link';
import { notFound } from 'next/navigation';
import { CtaBanner, SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { SafeLink } from '@/components/shared/safe-link';
import { getCollegeDetail, getCollegeDetailCourses } from '@/services/college.service';
import { formatCompactINR, formatDate } from '@/lib/utils';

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
    const byLevel = courses.reduce<Record<string, typeof courses>>((acc, course) => {
        (acc[course.level] ??= []).push(course);
        return acc;
    }, {});

    return (
        <div className="space-y-4">
            <SectionCard
                title={`Courses & fees at ${college.shortName ?? college.name}`}
                icon="GraduationCap"
                description={`${courses.length} published programme records across ${Object.keys(byLevel).length} levels. Check the official source for current intake and costs.`}
            >
                {courses.length === 0 ? (
                    <p className="text-[13px] text-ink-soft">Course details are being updated.</p>
                ) : (
                    <div className="space-y-5">
                        {Object.entries(byLevel).map(([level, rows]) => (
                            <div key={level}>
                                <h3 className="mb-2 flex items-center gap-2 text-[13px] font-extrabold text-navy-800">
                                    {level}
                                    <Badge tone="neutral">{rows.length}</Badge>
                                </h3>
                                <div className="grid gap-3 md:hidden">
                                    {rows.map((row) => (
                                        <article key={String(row._id)} className="rounded-2xl border border-line bg-white p-4">
                                            <h4 className="text-base font-extrabold text-navy-900">{row.courseName}</h4>
                                            <p className="mt-1 text-xs text-ink-soft">{row.durationLabel || 'Duration not verified'}{row.studyMode ? ' | ' + row.studyMode : ''}</p>
                                            <dl className="mt-3 grid grid-cols-2 gap-3 rounded-xl bg-muted p-3 text-xs">
                                                <div><dt className="text-ink-soft">Annual fee</dt><dd className="mt-1 font-semibold">{row.annualFee != null ? formatCompactINR(row.annualFee) : 'Not verified'}</dd></div>
                                                <div><dt className="text-ink-soft">Admission deadline</dt><dd className="mt-1 font-semibold">{row.applicationDeadline ? formatDate(row.applicationDeadline) : 'Not verified'}</dd></div>
                                                <div><dt className="text-ink-soft">Seats</dt><dd className="mt-1 font-semibold">{row.totalSeats ?? 'Not verified'}</dd></div>
                                                <div><dt className="text-ink-soft">Status</dt><dd className="mt-1 font-semibold">{row.admissionOpen === true ? 'Open' : row.admissionOpen === false ? 'Closed' : 'Not verified'}</dd></div>
                                            </dl>
                                            {row.provenance?.retrievedOn ? <p className="mt-3 text-xs text-ink-soft">Source reviewed {formatDate(row.provenance.retrievedOn)}</p> : null}
                                            <div className="mt-3 flex flex-wrap gap-2">
                                                <SafeLink href={row.provenance?.programmeSourceUrl} className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold text-navy-700" fallback={<span className="text-xs text-ink-soft">Programme source not recorded</span>}>Programme source</SafeLink>
                                                <SafeLink href={row.provenance?.admissionsUrl} className="min-h-11 rounded-xl bg-navy px-3 text-sm font-semibold text-white">Official admissions</SafeLink>
                                            </div>
                                        </article>
                                    ))}
                                </div>
                                <div className="hidden overflow-x-auto md:block">
                                    <table className="w-full text-left text-[12.5px]">
                                        <thead>
                                            <tr className="border-b border-line text-[10.5px] uppercase tracking-wide text-ink-soft">
                                                <th className="py-2 pr-3">Course</th>
                                                <th className="py-2 pr-3">Duration</th>
                                                <th className="py-2 pr-3">Mode</th>
                                                <th className="py-2 pr-3">Seats</th>
                                                <th className="py-2 pr-3">Annual fee</th>
                                                <th className="py-2 pr-3">Total fee</th>
                                                <th className="py-2 pr-3">Deadline</th>
                                                <th className="py-2">Official source</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {rows.map((row) => (
                                                <tr key={String(row._id)} className="border-b border-line/70 last:border-0">
                                                    <td className="py-2.5 pr-3 font-semibold text-ink">{row.courseName}</td>
                                                    <td className="py-2.5 pr-3 text-ink-soft">{row.durationLabel || "Not verified"}</td>
                                                    <td className="py-2.5 pr-3 text-ink-soft">{row.studyMode || "Not verified"}</td>
                                                    <td className="py-2.5 pr-3 text-ink-soft">{row.totalSeats ?? '—'}</td>
                                                    <td className="py-2.5 pr-3 font-bold text-ink">{row.annualFee != null ? formatCompactINR(row.annualFee) : "Not verified"}</td>
                                                    <td className="py-2.5 pr-3 text-ink-soft">{row.totalFee != null ? formatCompactINR(row.totalFee) : "Not verified"}</td>
                                                    <td className="py-2.5 pr-3 text-ink-soft">{row.applicationDeadline ? formatDate(row.applicationDeadline) : "Not verified"}</td>
                                                    <td className="py-2.5 text-ink-soft">
                                                        <div className="flex flex-col gap-1">
                                                            <SafeLink href={row.provenance?.programmeSourceUrl} className="font-semibold text-navy-700 underline underline-offset-2" fallback={<span>Not recorded</span>}>Programme</SafeLink>
                                                            <SafeLink href={row.provenance?.admissionsUrl} className="font-semibold text-navy-700 underline underline-offset-2">Admissions</SafeLink>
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

            <SectionCard title="Explore these courses in detail" icon="BookOpen">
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
            </SectionCard>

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
