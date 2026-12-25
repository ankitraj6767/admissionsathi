'use client';

import { useState } from 'react';
import { ArrowUpRight, Info } from 'lucide-react';
import Image from 'next/image';
import { IntentLink as Link } from '@/components/ui/intent-link';
import {
    bestComparisonIndexes,
    comparisonRowHasDifferences,
    comparisonValueMissing,
    formatComparisonValue,
    type ComparisonRow,
    type ComparisonSourceStatus,
} from '@/lib/college-comparison';
import type { ComparisonPayload } from '@/services/comparison.service';

function sourceBadge(status: ComparisonSourceStatus) {
    if (status === 'source-recorded') return { label: 'Source recorded', style: 'bg-navy-50 text-navy-700' };
    if (status === 'demonstration') return { label: 'Demonstration', style: 'bg-orange-50 text-orange-700' };
    return { label: 'Source not confirmed', style: 'bg-muted text-ink-soft' };
}

function CellValue({ row, index, strongest }: { row: ComparisonRow; index: number; strongest: boolean }) {
    const value = row.values[index];
    const missing = comparisonValueMissing(value);
    return (
        <div className="min-w-0 break-words">
            <span className={missing ? 'font-medium text-ink-soft' : strongest ? 'font-extrabold text-navy-700' : 'font-semibold text-ink'}>
                {formatComparisonValue(row.label, value)}
            </span>
            {strongest && (
                <span className="mt-1 block text-[11px] font-bold text-navy-700">
                    Lower reported rank
                </span>
            )}
        </div>
    );
}

export function ComparisonMatrix({ comparison }: { comparison: ComparisonPayload }) {
    const [differencesOnly, setDifferencesOnly] = useState(false);
    const [group, setGroup] = useState('all');
    const { colleges, rows } = comparison;
    const groups = Array.from(new Set(rows.map((row) => row.group)));
    const visibleRows = rows.filter((row) => (group === 'all' || row.group === group)
        && (!differencesOnly || colleges.length < 2 || comparisonRowHasDifferences(row)));
    const visibleGroups = groups.filter((current) => visibleRows.some((row) => row.group === current));
    const evidenceRows = rows.filter((row) => row.group !== 'Data coverage');
    const reset = () => { setDifferencesOnly(false); setGroup('all'); };
    const gridColumns = colleges.length === 1 ? 'grid-cols-1' : 'grid-cols-2';

    return (
        <div className="min-w-0 space-y-4 print:space-y-2">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 print:hidden">
                {colleges.map((college, index) => {
                    const coverage = evidenceRows.filter((row) => !comparisonValueMissing(row.values[index])).length;
                    const badge = sourceBadge(college.sourceStatus);
                    return (
                        <article key={college.id} className="min-w-0 rounded-xl border border-navy-100 bg-white p-3 shadow-sm">
                            <div className="flex min-w-0 gap-3">
                                <Image src={college.logoUrl ?? '/brand/college-placeholder.svg'} alt="" width={40} height={40}
                                    className="h-10 w-10 shrink-0 rounded-lg border border-line bg-white object-contain" />
                                <div className="min-w-0">
                                    <Link href={`/colleges/${college.slug}`} className="block break-words text-sm font-extrabold text-navy-800 hover:underline">
                                        {college.shortName ?? college.name}
                                    </Link>
                                    <p className="mt-0.5 break-words text-xs text-ink-soft">{college.location}</p>
                                </div>
                            </div>
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                                <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${badge.style}`}>{badge.label}</span>
                                <span className="text-xs font-medium text-ink-soft">{coverage} of {evidenceRows.length} fields reported</span>
                            </div>
                            <div className="mt-3 border-t border-line pt-2">
                                <p className="text-xs font-bold text-ink-soft">Inspect details &amp; available sources</p>
                                <div className="mt-1 flex flex-wrap gap-x-3">
                                    {['courses', 'fees', 'placements'].map((topic) => (
                                        <Link key={topic} href={`/colleges/${college.slug}/${topic}`} className="inline-flex min-h-11 items-center gap-1 text-xs font-bold capitalize text-navy-700 hover:underline">
                                            {topic}<ArrowUpRight className="h-3 w-3" aria-hidden />
                                        </Link>
                                    ))}
                                </div>
                            </div>
                        </article>
                    );
                })}
            </div>

            <aside className="rounded-xl border border-navy-100 bg-navy-50 p-3 text-sm leading-relaxed text-navy-800 print:border-gray-300 print:bg-white print:text-black">
                <Info className="mr-1 inline h-4 w-4" aria-hidden /> <strong>Compare like for like.</strong> “Not reported” is not zero or a negative result. Source notes and reporting years are shown as recorded;
                fees vary by programme, and placements depend on the reporting cohort. Field coverage measures recorded values, not quality or independent verification. Verify important facts with the institute or official authority.
                {colleges.some((college) => college.sourceStatus === 'demonstration') && (
                    <p className="mt-2 font-bold text-orange-700">One or more demonstration entries have their institutional figures hidden.</p>
                )}
            </aside>

            <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl bg-muted p-3 print:hidden">
                <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
                    <input type="checkbox" checked={differencesOnly && colleges.length >= 2} disabled={colleges.length < 2}
                        onChange={(event) => setDifferencesOnly(event.target.checked)}
                        className="h-5 w-5 shrink-0 accent-navy-700" />
                    Only show differences
                </label>
                <label className="flex min-w-0 flex-wrap items-center gap-2 text-sm font-semibold text-ink">
                    Topic
                    <select value={group} onChange={(event) => setGroup(event.target.value)}
                        className="min-h-11 min-w-0 max-w-full rounded-lg border border-line bg-white px-3 text-sm text-ink">
                        <option value="all">All topics</option>
                        {groups.map((item) => <option value={item} key={item}>{item}</option>)}
                    </select>
                </label>
                <p role="status" className="text-xs text-ink-soft">{visibleRows.length} comparison {visibleRows.length === 1 ? 'metric' : 'metrics'}</p>
            </div>

            <nav aria-label="Comparison topics" className="flex flex-wrap gap-2 print:hidden">
                {['all', ...groups].map((topic) => (
                    <button key={topic} type="button" aria-pressed={group === topic} onClick={() => setGroup(topic)}
                        className={`min-h-11 rounded-full border px-3 text-xs font-bold ${group === topic ? 'border-navy-700 bg-navy-700 text-white' : 'border-line bg-white text-navy-700 hover:bg-navy-50'}`}>
                        {topic === 'all' ? 'All topics' : topic}
                    </button>
                ))}
            </nav>
            <p className="hidden print:block print:text-xs print:text-black">Shortlist: {colleges.map((college) => college.name).join(" · ")}<br />Printed view: {group === 'all' ? 'All topics' : group}{differencesOnly && colleges.length >= 2 ? ' · differences only' : ''} · {visibleRows.length} metrics. Visit the college profiles for updated evidence.</p>

            {visibleRows.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line p-6 text-center">
                    <p className="font-bold text-navy-800">No differences in this view</p>
                    <p className="mt-1 text-sm text-ink-soft">Show all metrics to see the complete recorded comparison.</p>
                    <button type="button" className="mt-2 min-h-11 rounded-lg px-3 text-sm font-bold text-navy-700 hover:bg-navy-50 print:hidden"
                        onClick={reset}>Show all metrics</button>
                </div>
            ) : (
                <>
                    {/* On phones every metric presents all colleges at once, without horizontal swiping. */}
                    <div className="grid gap-4 md:hidden print:hidden">
                        {visibleGroups.map((current) => (
                            <section key={current} className="rounded-xl border border-line">
                                <h3 className="rounded-t-xl bg-navy-50 px-3 py-2 text-sm font-extrabold text-navy-800">{current}</h3>
                                <dl className="divide-y divide-line">
                                    {visibleRows.filter((row) => row.group === current).map((row) => {
                                        const strongest = bestComparisonIndexes(row);
                                        return (
                                            <div key={row.label} className="px-3 py-3">
                                                <dt className="text-sm font-bold text-ink">{row.label}</dt>
                                                <dd className={`mt-2 grid gap-2 ${gridColumns}`}>
                                                    {colleges.map((college, index) => (
                                                        <div key={college.id} className="min-w-0 rounded-lg bg-muted p-2 text-xs">
                                                            <span className="mb-1 block break-words font-semibold text-ink-soft">{college.shortName ?? college.name}</span>
                                                            <CellValue row={row} index={index} strongest={strongest.has(index)} />
                                                        </div>
                                                    ))}
                                                </dd>
                                            </div>
                                        );
                                    })}
                                </dl>
                            </section>
                        ))}
                    </div>
                    {/* Desktop keeps the familiar aligned table; print uses this layout too. */}
                    <div className="hidden max-h-[65vh] min-w-0 max-w-full overflow-auto rounded-xl border border-line md:block print:block print:max-h-none print:overflow-visible"
                        tabIndex={0} role="region" aria-label="Scrollable college comparison table">
                        <table className="w-full min-w-[36rem] border-separate border-spacing-0 text-left text-sm print:min-w-0 print:table-fixed print:text-[10px]">
                            <caption className="sr-only">Side-by-side college comparison. Missing information is labelled not reported. Column headings stay visible while scrolling.</caption>
                            <thead className="sticky top-0 z-20 bg-white print:static print:table-header-group">
                                <tr className="border-b border-line">
                                    <th scope="col" className="sticky left-0 z-30 min-w-[9rem] border-b border-line bg-white px-3 py-3 text-xs uppercase tracking-wide text-ink-soft print:static print:min-w-0 print:p-1">
                                        Parameter
                                    </th>
                                    {colleges.map((college) => (
                                        <th scope="col" key={college.id} className="min-w-[10rem] border-b border-line bg-white px-3 py-3 align-bottom print:min-w-0 print:p-1">
                                            <Link href={`/colleges/${college.slug}`} className="block break-words text-sm font-extrabold text-navy-800 hover:underline">{college.shortName ?? college.name}</Link>
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            {visibleGroups.map((current) => (
                                <tbody key={current}>
                                        <tr>
                                            <th scope="rowgroup" colSpan={colleges.length + 1} className="bg-navy-50 px-3 py-2 text-xs font-extrabold uppercase tracking-wide text-navy-700">
                                                {current}
                                            </th>
                                        </tr>
                                        {visibleRows.filter((row) => row.group === current).map((row) => {
                                            const strongest = bestComparisonIndexes(row);
                                            return (
                                                <tr key={row.label} className="print:break-inside-avoid">
                                                    <th scope="row" className="sticky left-0 z-10 border-b border-line bg-white px-3 py-3 text-left align-top text-xs font-bold text-ink print:static print:p-1">{row.label}</th>
                                                    {colleges.map((college, index) => (
                                                        <td key={college.id} className="border-b border-line px-3 py-3 align-top text-[13px] print:p-1 print:text-[10px]">
                                                            <CellValue row={row} index={index} strongest={strongest.has(index)} />
                                                        </td>
                                                    ))}
                                                </tr>
                                            );
                                        })}
                                </tbody>
                            ))}
                        </table>
                    </div>
                </>
            )}

            <p className="text-xs leading-relaxed text-ink-soft">
                A lower rank is highlighted only when the available recorded ranks have the same known ranking year and scope and a recorded source. It is not an admission recommendation.
                Print captures the displayed view. The PDF export includes the complete matrix, regardless of the selected view.
            </p>
        </div>
    );
}
