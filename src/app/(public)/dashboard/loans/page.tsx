import { IntentLink as Link } from '@/components/ui/intent-link';
import { LoanEnquiryWithdrawal } from '@/components/dashboard/loan-enquiry-withdrawal';
import { DashboardReadUnavailable } from '@/components/dashboard/dashboard-read-unavailable';
import { readDashboardSection } from '@/lib/dashboard-read-health';
import { getOwnerLoanEnquiryPage } from '@/services/loan-enquiry-history.service';
import { SectionCard } from '@/components/shared/content-blocks';
import { DashboardEmpty, DashboardIntro } from '@/components/dashboard/dashboard-ui';
import { requireAuthPage } from '@/lib/auth/session';
import { readOwnerLoanCalculationPage } from '@/db/repositories/owner-loan-calculation-page.repository';
import { loanHistoryHref, loanHistoryPages, LOAN_HISTORY_MAX_PAGE, LOAN_SCENARIO_PAGE_SIZE, LOAN_ENQUIRY_PAGE_SIZE, type LoanHistorySection, type LoanHistoryPages } from '@/lib/owner-loan-pagination';
import { formatDate } from '@/lib/utils';
import { dashboardAmount, dashboardRate, formatLoanTenure } from '@/lib/dashboard-presentation';

const pageLink = 'inline-flex min-h-11 items-center justify-center rounded-xl border border-line px-3 py-2 text-sm font-semibold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-600';

function LoanHistoryPagination({ pages, section, hasNext }: { pages: LoanHistoryPages; section: LoanHistorySection; hasNext: boolean }) {
    const page = pages[section];
    const name = section === 'scenarios' ? 'scenario' : 'enquiry';
    return <nav aria-label={`Loan ${name} pages`} className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white p-3">
        {page > 1 ? <Link href={loanHistoryHref(pages, section, page - 1)} className={pageLink}>Newer {name} page</Link> : <span className="text-xs text-ink-soft">First page</span>}
        <span aria-current="page" className="text-sm font-semibold text-ink">Page {page}</span>
        {hasNext && page < LOAN_HISTORY_MAX_PAGE ? <Link href={loanHistoryHref(pages, section, page + 1)} className={pageLink}>Older {name} page</Link> : <span className="text-xs text-ink-soft">{hasNext ? 'Page limit reached; older records may exist' : 'End of results'}</span>}
        {page > 2 && <Link href={loanHistoryHref(pages, section, 1)} className={pageLink}>First {name} page</Link>}
    </nav>;
}

export default async function LoanHistoryPage({ searchParams }: { searchParams?: Promise<{ scenarios?: string | string[]; enquiries?: string | string[] }> } = {}) {
    const actor = await requireAuthPage();
    const pages = loanHistoryPages(await searchParams);
    const [scenarioPage, enquiryPage] = await Promise.all([
        readDashboardSection(() => readOwnerLoanCalculationPage(actor.id, pages.scenarios)),
        readDashboardSection(() => getOwnerLoanEnquiryPage(actor.id, pages.enquiries)),
    ]);
    const calculations = scenarioPage?.items ?? null;
    const enquiries = enquiryPage?.items ?? null;

    return (
        <div className="min-w-0 space-y-4">
            <DashboardIntro title="Your education funding workspace" description={calculations === null ? 'Saved calculations could not be loaded. These are hypothetical estimates, not lender terms or loan offers.' : `${calculations.length} ${calculations.length === 1 ? 'scenario' : 'scenarios'} shown on page ${pages.scenarios}, up to ${LOAN_SCENARIO_PAGE_SIZE} at a time. These are your saved estimates, not current lender terms or approved loan offers.`} actions={[{ label: 'New calculation', href: '/education-loans/calculator' }, { label: 'Explore scholarships', href: '/scholarships' }]} />
            <div id="loan-scenarios" className="scroll-mt-28 space-y-3">
            {calculations === null ? <DashboardReadUnavailable title="Could not load saved loan calculations" /> : calculations.length === 0 ? <DashboardEmpty icon="Calculator" title={pages.scenarios === 1 ? 'No saved calculations' : 'No saved scenarios on this page'} description={pages.scenarios === 1 ? 'Use the education loan calculator to estimate repayment and save a scenario for later review.' : 'Saved scenarios may have changed. Go to a newer page to review them.'} actions={pages.scenarios === 1 ? [{ label: 'Open calculator', href: '/education-loans/calculator' }, { label: 'Explore funding', href: '/scholarships' }] : [{ label: 'Newest scenarios', href: loanHistoryHref(pages, 'scenarios', 1) }]} /> : (
                <SectionCard title="Your saved scenarios" icon="Calculator" description="Review the inputs and calculated amounts exactly as saved. Missing historical inputs are not reconstructed; the account total is not shown.">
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
            {scenarioPage !== null && (scenarioPage.items.length > 0 || pages.scenarios > 1) && <LoanHistoryPagination pages={pages} section="scenarios" hasNext={scenarioPage.hasNext} />}
            </div>
            <SectionCard id="loan-enquiries" title="My loan guidance enquiries" icon="FileText" description="Separate from saved calculations. These are enquiries to Admission Sathi, never applications submitted to a lender or a lender decision.">
                {enquiries === null ? <DashboardReadUnavailable title="Could not load loan enquiries" /> : enquiries.length === 0 ? (
                    <DashboardEmpty icon="FileText" title={pages.enquiries === 1 ? 'No recorded account loan enquiries' : 'No loan enquiries on this page'} description={pages.enquiries === 1 ? 'Only loan enquiries submitted under this signed-in account are included. Guest requests are not matched to your account by email or phone.' : 'The recorded enquiry history may have changed. Go to a newer page to review it.'} actions={pages.enquiries === 1 ? [{ label: 'Request finance counselling', href: '/book-counselling?type=loan' }, { label: 'Official funding resources', href: '/education-funding' }] : [{ label: 'Newest enquiries', href: loanHistoryHref(pages, 'enquiries', 1) }]} />
                ) : (
                    <>
                        <p className="mb-3 text-xs leading-relaxed text-ink-soft">{enquiries.length} {enquiries.length === 1 ? 'enquiry' : 'enquiries'} shown on page {pages.enquiries}, up to {LOAN_ENQUIRY_PAGE_SIZE} at a time. These are recorded team workflow stages, not lender approval, eligibility, rejection or payment status.</p>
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
            {enquiryPage !== null && (enquiryPage.items.length > 0 || pages.enquiries > 1) && <LoanHistoryPagination pages={pages} section="enquiries" hasNext={enquiryPage.hasNext} />}
            </SectionCard>
            <p className="text-xs text-ink-soft">Page counts are not account totals. Pages may shift as new records are saved.</p>
        </div>
    );
}
