import { recordedGuideAmount } from '@/components/shared/guide-content';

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
        <div className="min-w-0">
            <p className="mb-3 text-xs leading-relaxed text-ink-soft">Programme catalogue amounts are recorded in INR. Do not multiply annual amounts by duration, assume hostel charges are included, or add overlapping amounts into a payable total.</p>
            <ul className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="Recorded programme fees">
                {courses.map(row => (
                    <li key={row.id} className="min-w-0 rounded-xl border border-line bg-white p-3.5">
                        <h3 className="break-words text-sm font-extrabold text-ink">{row.courseName}</h3>
                        <p className="mt-1 text-xs text-ink-soft">{row.durationLabel || 'Duration not recorded'}</p>
                        <dl className="mt-3 divide-y divide-line rounded-xl border border-line bg-muted/30 px-3 text-sm">
                            {[
                                { label: 'Recorded annual fee', value: row.annualFee },
                                { label: 'Recorded total fee', value: row.totalFee },
                                { label: 'Recorded hostel fee (period not stated)', value: row.hostelFee },
                            ].map(item => <div key={item.label} className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 gap-y-1 py-2">
                                <dt className="text-xs text-ink-soft">{item.label}</dt>
                                <dd className="min-w-0 break-words font-semibold text-ink [overflow-wrap:anywhere]">{recordedGuideAmount(item.value, 'INR')}</dd>
                            </div>)}
                        </dl>
                    </li>
                ))}
            </ul>
        </div>
    );
}
