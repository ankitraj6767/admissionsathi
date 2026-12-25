'use client';

import { formatCurrency } from '@/lib/utils';

interface FeeRow {
    id: string;
    courseName: string;
    durationLabel: string;
    annualFee?: number;
    totalFee?: number;
    hostelFee?: number;
}

export function CollegeFeeTable({ courses }: { courses: FeeRow[] }) {
    if (!courses.length) return <p className="text-sm text-ink-soft">Programme tuition is not independently verified yet. Consult the official institution website for current fees.</p>;
    return (
        <div className="overflow-x-auto">
            <table className="w-full text-left text-[12.5px]">
                <thead>
                    <tr className="border-b border-line text-[10.5px] uppercase tracking-wide text-ink-soft">
                        <th className="py-2 pr-3">Programme</th>
                        <th className="py-2 pr-3">Duration</th>
                        <th className="py-2 pr-3">Annual tuition</th>
                        <th className="py-2 pr-3">Total tuition</th>
                        <th className="py-2">Hostel (annual)</th>
                    </tr>
                </thead>
                <tbody>
                    {courses.map((row) => (
                        <tr key={row.id} className="border-b border-line/70 last:border-0">
                            <td className="py-2.5 pr-3 font-semibold text-ink">{row.courseName}</td>
                            <td className="py-2.5 pr-3 text-ink-soft">{row.durationLabel}</td>
                            <td className="py-2.5 pr-3 font-bold text-ink">{row.annualFee != null ? formatCurrency(row.annualFee) : 'Not verified'}</td>
                            <td className="py-2.5 pr-3 text-ink-soft">{row.totalFee != null ? formatCurrency(row.totalFee) : 'Not verified'}</td>
                            <td className="py-2.5 text-ink-soft">{row.hostelFee ? formatCurrency(row.hostelFee) : '—'}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
