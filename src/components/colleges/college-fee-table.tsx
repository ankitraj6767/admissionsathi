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
    if (!courses.length) return <p className="text-sm text-ink-soft">No programme fee amounts recorded. Consult the institution’s official fee notice.</p>;
    return (
        <div className="overflow-x-auto">
            <table className="w-full text-left text-[12.5px]">
                <thead>
                    <tr className="border-b border-line text-[10.5px] uppercase tracking-wide text-ink-soft">
                        <th scope="col" className="py-2 pr-3">Programme</th>
                        <th scope="col" className="py-2 pr-3">Duration</th>
                        <th scope="col" className="py-2 pr-3">Recorded annual fee</th>
                        <th scope="col" className="py-2 pr-3">Recorded total fee</th>
                        <th scope="col" className="py-2">Recorded hostel fee</th>
                    </tr>
                </thead>
                <tbody>
                    {courses.map((row) => (
                        <tr key={row.id} className="border-b border-line/70 last:border-0">
                            <td className="py-2.5 pr-3 font-semibold text-ink">{row.courseName}</td>
                            <td className="py-2.5 pr-3 text-ink-soft">{row.durationLabel}</td>
                            <td className="py-2.5 pr-3 font-bold text-ink">{row.annualFee != null ? formatCurrency(row.annualFee) : 'Not recorded'}</td>
                            <td className="py-2.5 pr-3 text-ink-soft">{row.totalFee != null ? formatCurrency(row.totalFee) : 'Not recorded'}</td>
                            <td className="py-2.5 text-ink-soft">{row.hostelFee != null ? formatCurrency(row.hostelFee) : 'Not recorded'}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
