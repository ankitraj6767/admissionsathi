import { SectionCard } from '@/components/shared/content-blocks';
import { DashboardEmpty, DashboardIntro } from '@/components/dashboard/dashboard-ui';
import { requireAuthPage } from '@/lib/auth/session';
import { listUserLoanCalculations } from '@/services/finance.service';
import { formatDate } from '@/lib/utils';
import { dashboardAmount, dashboardRate, formatLoanTenure } from '@/lib/dashboard-presentation';

export default async function LoanHistoryPage() {
    const actor = await requireAuthPage();
    const calculations = await listUserLoanCalculations(actor.id, 40);

    return (
        <div className="min-w-0 space-y-4">
            <DashboardIntro title="Saved loan calculations" description={`${calculations.length} recent ${calculations.length === 1 ? 'scenario' : 'scenarios'} shown, up to 40. These are your saved estimates, not current lender terms or approved loan offers.`} actions={[{ label: 'New calculation', href: '/education-loans/calculator' }, { label: 'Explore scholarships', href: '/scholarships' }]} />
            {calculations.length === 0 ? <DashboardEmpty icon="Calculator" title="No saved calculations" description="Use the education loan calculator to estimate repayment and save a scenario for later review." actions={[{ label: 'Open calculator', href: '/education-loans/calculator' }, { label: 'Explore funding', href: '/scholarships' }]} /> : (
                <SectionCard title="Your recent scenarios" icon="Calculator" description="Review the inputs and calculated amounts exactly as saved.">
                    <ul className="grid min-w-0 gap-3 xl:grid-cols-2">
                        {calculations.map(row => (
                            <li key={String(row._id)} className="min-w-0 rounded-2xl border border-line bg-white p-4">
                                <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="text-xs font-semibold text-ink-soft">Loan amount</p>
                                        <p className="mt-1 break-words text-lg font-extrabold text-navy-900 tabular-nums">{dashboardAmount(row.loanAmount)}</p>
                                    </div>
                                    <p className="text-xs text-ink-soft">Saved {formatDate(row.createdAt)}</p>
                                </div>
                                <dl className="mt-3 grid min-w-0 grid-cols-2 gap-2 rounded-xl bg-navy-50/55 p-3 text-xs">
                                    {[
                                        { label: 'Entered rate', value: dashboardRate(row.interestRate) },
                                        { label: 'Tenure', value: formatLoanTenure(row.tenureMonths) },
                                        { label: 'Moratorium', value: formatLoanTenure(row.moratoriumMonths) },
                                        { label: 'Estimated EMI', value: dashboardAmount(row.emi) },
                                        { label: 'Estimated total repayment', value: dashboardAmount(row.totalRepayment) },
                                    ].map(fact => (
                                        <div key={fact.label} className="min-w-0">
                                            <dt className="break-words text-ink-soft">{fact.label}</dt>
                                            <dd className="mt-1 break-words font-bold text-navy-900">{fact.value}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </li>
                        ))}
                    </ul>
                </SectionCard>
            )}
        </div>
    );
}
