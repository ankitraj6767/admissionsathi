import { IntentLink as Link } from '@/components/ui/intent-link';
import { LoanEnquiryWithdrawal } from '@/components/dashboard/loan-enquiry-withdrawal';
import { DashboardReadUnavailable } from '@/components/dashboard/dashboard-read-unavailable';
import { readDashboardSection } from '@/lib/dashboard-read-health';
import { getOwnerLoanEnquiryHistory } from '@/services/loan-enquiry-history.service';
import { SectionCard } from '@/components/shared/content-blocks';
import { DashboardEmpty, DashboardIntro } from '@/components/dashboard/dashboard-ui';
import { requireAuthPage } from '@/lib/auth/session';
import { listUserLoanCalculations } from '@/services/finance.service';
import { formatDate } from '@/lib/utils';
import { dashboardAmount, dashboardRate, formatLoanTenure } from '@/lib/dashboard-presentation';

export default async function LoanHistoryPage() {
    const actor = await requireAuthPage();
    const [calculations, enquiries] = await Promise.all([
        readDashboardSection(() => listUserLoanCalculations(actor.id, 40)),
        readDashboardSection(() => getOwnerLoanEnquiryHistory(actor.id, 30)),
    ]);

    return (
        <div className="min-w-0 space-y-4">
            <DashboardIntro title="Your education funding workspace" description={calculations === null ? 'Saved calculations could not be loaded. These are hypothetical estimates, not lender terms or loan offers.' : `${calculations.length} recent ${calculations.length === 1 ? 'scenario' : 'scenarios'} shown, up to 40. These are your saved estimates, not current lender terms or approved loan offers.`} actions={[{ label: 'New calculation', href: '/education-loans/calculator' }, { label: 'Explore scholarships', href: '/scholarships' }]} />
            {calculations === null ? <DashboardReadUnavailable title="Could not load saved loan calculations" /> : calculations.length === 0 ? <DashboardEmpty icon="Calculator" title="No saved calculations" description="Use the education loan calculator to estimate repayment and save a scenario for later review." actions={[{ label: 'Open calculator', href: '/education-loans/calculator' }, { label: 'Explore funding', href: '/scholarships' }]} /> : (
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
                                        { label: 'Recorded course fee', value: dashboardAmount(row.courseFee) },
                                        { label: 'Entered rate', value: dashboardRate(row.interestRate) },
                                        { label: 'Tenure', value: formatLoanTenure(row.tenureMonths) },
                                        { label: 'Moratorium', value: formatLoanTenure(row.moratoriumMonths) },
                                        { label: 'Estimated EMI', value: dashboardAmount(row.emi) },
                                        { label: 'Entered processing fee', value: dashboardRate(row.processingFeePercent) },
                                        { label: 'Recorded total interest', value: dashboardAmount(row.totalInterest) },
                                        { label: 'Recorded total repayment', value: dashboardAmount(row.totalRepayment) },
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
            <SectionCard title="My loan guidance enquiries" icon="FileText" description="Separate from saved calculations. These are enquiries to Admission Sathi, never applications submitted to a lender or a lender decision.">
                {enquiries === null ? <DashboardReadUnavailable title="Could not load loan enquiries" /> : enquiries.length === 0 ? (
                    <DashboardEmpty icon="FileText" title="No recorded account loan enquiries" description="Only loan enquiries submitted under this signed-in account are included. Guest requests are not matched to your account by email or phone." actions={[{ label: 'Request finance counselling', href: '/book-counselling?type=loan' }, { label: 'Official funding resources', href: '/education-funding' }]} />
                ) : (
                    <>
                        <p className="mb-3 text-xs leading-relaxed text-ink-soft">{enquiries.length} recent {enquiries.length === 1 ? 'enquiry' : 'enquiries'} shown, up to 30. These are recorded team workflow stages, not lender approval, eligibility, rejection or payment status.</p>
                        <ul className="space-y-2">
                            {enquiries.map(enquiry => <li key={enquiry.id} className="min-w-0 rounded-xl border border-line p-3">
                                <h3 className="break-words text-sm font-bold text-navy-900">Reference {enquiry.reference ?? 'not recorded'}</h3>
                                <p className="mt-1 text-sm font-semibold text-ink">{enquiry.stage.label}</p>
                                <p className="mt-1 text-xs leading-relaxed text-ink-soft">{enquiry.stage.detail}</p>
                                <p className="mt-1 text-xs text-ink-soft">Recorded {formatDate(enquiry.createdAt ?? undefined)} · Record updated {formatDate(enquiry.updatedAt ?? undefined)}{enquiry.withdrawnAt ? ' · Withdrawn ' + formatDate(enquiry.withdrawnAt) : ''}</p>
                                {enquiry.withdrawalRevision ? <LoanEnquiryWithdrawal enquiryId={enquiry.id} revision={enquiry.withdrawalRevision} /> : enquiry.withdrawalRequiresSupport ? <p className="mt-2 text-xs leading-relaxed text-ink-soft">Online withdrawal is not available for this record. <Link href="/contact" className="font-bold underline">Contact support</Link> with your reference to review the request. Manage any counselling bookings separately.</p> : null}
                            </li>)}
                        </ul>
                        <div className="mt-3 flex flex-wrap gap-2">
                            <Link href="/contact" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">Ask support about an enquiry</Link>
                            <Link href="/dashboard/bookings" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">Check counselling bookings</Link>
                        </div>
                    </>
                )}
            </SectionCard>
        </div>
    );
}
