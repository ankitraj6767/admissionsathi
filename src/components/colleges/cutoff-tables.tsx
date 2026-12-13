'use client';

import { Badge } from '@/components/ui/primitives';
import type { CutoffGroup } from '@/services/college-cutoffs.service';

export function CutoffTables({ groups }: { groups: CutoffGroup[] }) {
    return (
        <div className="space-y-5">
            {groups.map(({ label, rows, count }) => (
                <div key={label}>
                    <h3 className="mb-2 flex flex-wrap items-center gap-2 text-[13px] font-extrabold text-navy-800">
                        {label}
                        <Badge tone="neutral">{count} rows</Badge>
                    </h3>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-[12px]">
                            <thead>
                                <tr className="border-b border-line text-[10px] uppercase tracking-wide text-ink-soft">
                                    <th className="py-2 pr-3">Year</th>
                                    <th className="py-2 pr-3">Round</th>
                                    <th className="py-2 pr-3">Category</th>
                                    <th className="py-2 pr-3">Quota</th>
                                    <th className="py-2 pr-3">Closing rank</th>
                                    <th className="py-2 pr-3">Closing percentile</th>
                                    <th className="py-2">Seats</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rows.map((row) => (
                                    <tr key={row.id} className="border-b border-line/70 last:border-0">
                                        <td className="py-2 pr-3 text-ink-soft">{row.year}</td>
                                        <td className="py-2 pr-3 text-ink-soft">{row.round}</td>
                                        <td className="py-2 pr-3 font-semibold text-ink">{row.category}</td>
                                        <td className="py-2 pr-3 text-ink-soft">{row.quota}</td>
                                        <td className="py-2 pr-3 font-bold text-ink">
                                            {row.closingRank?.toLocaleString('en-IN') ?? '—'}
                                        </td>
                                        <td className="py-2 pr-3 text-ink-soft">
                                            {row.closingPercentile ? row.closingPercentile.toFixed(2) : '—'}
                                        </td>
                                        <td className="py-2 text-ink-soft">{row.seats ?? '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            ))}
        </div>
    );
}
