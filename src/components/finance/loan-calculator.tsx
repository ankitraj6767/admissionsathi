'use client';

import { useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { calculateEmi, type EmiResult } from '@/lib/finance/emi';
import { calculateLoanAction } from '@/actions/finance.actions';
import { Field, Input } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import { KeyValueGrid } from '@/components/shared/content-blocks';
import { formatCompactINR, formatCurrency } from '@/lib/utils';
import { getAnonymousId } from '@/lib/analytics/client';

/**
 * Education loan EMI calculator.
 * Computes instantly on the client for responsiveness, then persists the
 * calculation server-side (same pure function) so history stays trustworthy.
 */
export function LoanCalculator({
    defaultAmount = 500000,
    defaultRate = 10.5,
}: {
    defaultAmount?: number;
    defaultRate?: number;
}) {
    const [courseFee, setCourseFee] = useState(defaultAmount);
    const [loanAmount, setLoanAmount] = useState(defaultAmount);
    const [rate, setRate] = useState(defaultRate);
    const [years, setYears] = useState(7);
    const [moratorium, setMoratorium] = useState(12);
    const [processingFee, setProcessingFee] = useState(1);
    const [saving, setSaving] = useState(false);
    const [savedId, setSavedId] = useState<string | null>(null);
    const [showSchedule, setShowSchedule] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);
    const valid = Number.isFinite(courseFee) && courseFee >= 0 && courseFee <= 100_000_000
        && Number.isFinite(loanAmount) && loanAmount >= 10_000 && loanAmount <= 50_000_000
        && Number.isFinite(rate) && rate >= 0 && rate <= 30;


    const result: EmiResult = useMemo(
        () =>
            calculateEmi({
                loanAmount,
                annualRatePercent: rate,
                tenureMonths: years * 12,
                moratoriumMonths: moratorium,
                processingFeePercent: processingFee,
            }),
        [loanAmount, rate, years, moratorium, processingFee],
    );

    useEffect(() => {
        setSavedId(null);
        setSaveError(null);
    }, [courseFee, loanAmount, rate, years, moratorium, processingFee]);

    const onSave = async () => {
        if (!valid) return;
        setSaving(true);
        setSavedId(null);
        setSaveError(null);
        try {
            const response = await calculateLoanAction({
                courseFee, loanAmount, interestRate: rate, tenureMonths: years * 12,
                moratoriumMonths: moratorium, processingFeePercent: processingFee, anonymousId: getAnonymousId(),
            });
            if (response.ok && response.data.calculationId) setSavedId(response.data.calculationId);
            else setSaveError('Calculation could not be saved. Your local estimate is still shown.');
        } catch {
            setSaveError('Calculation could not be saved. Your local estimate is still shown.');
        } finally {
            setSaving(false);
        }
    };

    const downloadCsv = () => {
        if (!valid) return;
        const header = 'Month,Opening balance,EMI,Interest,Principal,Closing balance,Scenario assumptions\n';
        const body = result.schedule
            .map((row) =>
                [row.month, row.openingBalance, row.emi, row.interest, row.principal, row.closingBalance, 'Hypothetical fixed-rate model; upfront disbursal; simple moratorium interest capitalised; not a lender quote'].join(','),
            )
            .join('\n');
        const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `admission-sathi-hypothetical-loan-schedule-${loanAmount}.csv`;
        link.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    void onSave();
                }}
                className="space-y-3 rounded-panel border border-line bg-white p-4 shadow-card"
            >
                <h2 className="text-[15px] font-extrabold text-navy-800">Hypothetical loan details</h2>
                <p className="text-xs leading-relaxed text-ink-soft">Editable example assumptions; not current lender rates or a loan offer. Course fee is saved for reference and does not determine EMI.</p>

                <Field label="Total course fee (₹)" htmlFor="courseFee">
                    <Input
                        id="courseFee"
                        type="number"
                        min={0}
                        max={100000000}
                        value={courseFee}
                        onChange={(e) => setCourseFee(Number(e.target.value))}
                    />
                </Field>

                <Field label="Loan amount (₹)" htmlFor="loanAmount" hint={formatCompactINR(loanAmount)}>
                    <Input
                        id="loanAmount"
                        type="number"
                        min={10000}
                        max={50000000}
                        value={loanAmount}
                        onChange={(e) => setLoanAmount(Number(e.target.value))}
                    />
                </Field>

                <Field label="Assumed fixed annual interest rate (%)" htmlFor="rate">
                    <Input id="rate" type="number" min={0} max={30} step="0.01" value={Number.isFinite(rate) ? rate : ''}
                        onChange={(e) => setRate(e.target.valueAsNumber)} />
                </Field>

                <Field label={`Repayment tenure: ${years} years`} htmlFor="years">
                    <input
                        id="years"
                        type="range"
                        min={1}
                        max={20}
                        step={1}
                        value={years}
                        onChange={(e) => setYears(Number(e.target.value))}
                        className="w-full accent-orange"
                    />
                </Field>

                <Field label={`Moratorium: ${moratorium} months`} htmlFor="moratorium" hint="Assumed time before repayment; simple interest is added to principal">
                    <input
                        id="moratorium"
                        type="range"
                        min={0}
                        max={60}
                        step={1}
                        value={moratorium}
                        onChange={(e) => setMoratorium(Number(e.target.value))}
                        className="w-full accent-orange"
                    />
                </Field>

                <Field label={`Processing fee: ${processingFee}%`} htmlFor="processingFee">
                    <input
                        id="processingFee"
                        type="range"
                        min={0}
                        max={3}
                        step={0.05}
                        value={processingFee}
                        onChange={(e) => setProcessingFee(Number(e.target.value))}
                        className="w-full accent-orange"
                    />
                </Field>

                <Button type="submit" variant="navy" full disabled={!valid} loading={saving} loadingText="Saving…">
                    Save this calculation
                </Button>
                {saveError ? <p role="alert" className="text-sm text-red-alert">{saveError}</p> : null}
                {savedId ? (
                    <p className="text-center text-[11.5px] font-semibold text-green">
                        Saved. Signed-in users can see it under dashboard → loan history.
                    </p>
                ) : null}
            </form>

            <div className="space-y-4">
                {!valid ? <p role="alert" className="rounded-xl border border-line bg-white p-4 text-sm text-ink-soft">Enter valid hypothetical amounts and rate to calculate or download the schedule.</p> : <>
                <div className="rounded-panel border border-line bg-white p-4 shadow-card">
                    <h2 className="mb-3 text-[15px] font-extrabold text-navy-800">Modelled EMI</h2>
                    <p className="text-[30px] font-extrabold leading-none text-navy-800">
                        {formatCurrency(result.emi)}
                        <span className="ml-1 text-[13px] font-semibold text-ink-soft">/ month</span>
                    </p>

                    <KeyValueGrid
                        className="mt-4"
                        columns={4}
                        items={[
                            { label: 'Principal (with moratorium interest)', value: formatCurrency(result.principal) },
                            { label: 'Interest during moratorium', value: formatCurrency(result.moratoriumInterest) },
                            { label: 'Interest during repayment', value: formatCurrency(result.repaymentInterest) },
                            { label: 'All interest (including moratorium)', value: formatCurrency(result.totalInterest) },
                            { label: 'Total principal and interest paid', value: formatCurrency(result.totalRepayment) },
                            { label: 'Processing fee', value: formatCurrency(result.processingFee) },
                            { label: 'Total outflow incl. assumed fee', value: formatCurrency(result.totalCost) },
                            { label: 'EMIs', value: `${result.schedule.length} months` },
                            { label: 'Total commitment', value: `${result.effectiveTenureMonths} months` },
                        ]}
                    />

                    <div className="mt-4 flex flex-wrap gap-2">
                        <Button variant="outline" size="sm" onClick={() => setShowSchedule((s) => !s)}>
                            {showSchedule ? 'Hide' : 'Show'} amortisation schedule
                        </Button>
                        <Button asChild variant="soft" size="sm">
                            {/* Rendered server-side so the figures in the file are ours, not the browser's. */}
                            <a
                                href={`/api/education-loans/summary?amount=${loanAmount}&rate=${rate}&tenure=${years * 12}&moratorium=${moratorium}&fee=${processingFee}`}
                                download
                            >
                                <Download className="h-3.5 w-3.5" aria-hidden />
                                Download summary (PDF)
                            </a>
                        </Button>
                        <Button variant="soft" size="sm" onClick={downloadCsv}>
                            <Download className="h-3.5 w-3.5" aria-hidden />
                            Schedule (CSV)
                        </Button>
                    </div>
                </div>

                {showSchedule ? (
                    <div className="rounded-panel border border-line bg-white p-4 shadow-card">
                        <h3 className="mb-2 text-[14px] font-extrabold text-navy-800">Amortisation schedule</h3>
                        <div className="max-h-[420px] overflow-auto">
                            <table className="w-full text-left text-[11.5px]">
                                <thead className="sticky top-0 bg-white">
                                    <tr className="border-b border-line text-[10px] uppercase tracking-wide text-ink-soft">
                                        <th className="py-2 pr-2">Month</th>
                                        <th className="py-2 pr-2">Opening</th>
                                        <th className="py-2 pr-2">EMI</th>
                                        <th className="py-2 pr-2">Interest</th>
                                        <th className="py-2 pr-2">Principal</th>
                                        <th className="py-2">Closing</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {result.schedule.map((row) => (
                                        <tr key={row.month} className="border-b border-line/60 last:border-0">
                                            <td className="py-1.5 pr-2 font-semibold text-ink">{row.month}</td>
                                            <td className="py-1.5 pr-2 text-ink-soft">{formatCurrency(row.openingBalance)}</td>
                                            <td className="py-1.5 pr-2 text-ink">{formatCurrency(row.emi)}</td>
                                            <td className="py-1.5 pr-2 text-ink-soft">{formatCurrency(row.interest)}</td>
                                            <td className="py-1.5 pr-2 text-ink-soft">{formatCurrency(row.principal)}</td>
                                            <td className="py-1.5 text-ink-soft">{formatCurrency(row.closingBalance)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                ) : null}

                <p className="rounded-[10px] border border-orange-100 bg-orange-50 px-3 py-2 text-[11.5px] text-orange-700">
                    Assumes the entire amount is disbursed at the start, fixed annual interest, simple moratorium interest added to principal, repayment monthly, and the selected fee paid separately. It excludes staged disbursals, insurance, taxes and rate changes. The final instalment may differ by rounding. Confirm the written schedule with the lender.
                </p>
                </>}
            </div>
        </div>
    );
}
