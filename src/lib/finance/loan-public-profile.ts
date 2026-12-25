import type { LoanProviderDoc } from '@/db/models/finance.model';
import { recordedLoanDuration, recordedLoanMoney, recordedLoanPositiveFlag, recordedLoanRange, recordedLoanRate } from './catalogue-trust';
import { hasRecordedLoanTerms, loanProviderIdentityEvidence } from './loan-provider-evidence';

export const LOAN_PROFILE_FIELDS = [
    {key:'rate',label:'Recorded interest (%) · period not recorded'},
    {key:'amount',label:'Recorded maximum amount (INR)'},
    {key:'collateralFree',label:'Recorded collateral-free limit (INR)'},
    {key:'security',label:'Recorded security threshold (INR)'},
    {key:'moratorium',label:'Recorded moratorium'},
    {key:'tenure',label:'Recorded maximum tenure'},
    {key:'fee',label:'Recorded processing fee (%)'},
    {key:'feeNote',label:'Recorded fee note'},
    {key:'turnaround',label:'Recorded processing time'},
    {key:'abroad',label:'Study abroad coverage'},
] as const;
export type LoanProfileField = typeof LOAN_PROFILE_FIELDS[number]['key'];
export type LoanPublicProfile = {
    name:string;
    slug:string;
    providerType:LoanProviderDoc['providerType'];
    summary?:string;
    featured:boolean;
    hasTerms:boolean;
    evidence:ReturnType<typeof loanProviderIdentityEvidence>;
    metrics:Record<LoanProfileField,string>;
};

/** Public UI projection, not raw documents or any application credentials. */
export function publicLoanProfile(provider:LoanProviderDoc):LoanPublicProfile {
    return {
        name:provider.name,slug:provider.slug,providerType:provider.providerType,summary:provider.summary,
        featured:Boolean(provider.isFeatured),hasTerms:hasRecordedLoanTerms(provider),evidence:loanProviderIdentityEvidence(provider),
        metrics:{
            rate:recordedLoanRange(provider.interestRateMin,provider.interestRateMax),
            amount:recordedLoanMoney(provider.maxLoanAmount),
            collateralFree:recordedLoanMoney(provider.maxLoanAmountWithoutCollateral),
            security:recordedLoanMoney(provider.collateralRequiredAbove),
            moratorium:recordedLoanDuration(provider.moratoriumMonths,'months'),
            tenure:recordedLoanDuration(provider.maxTenureYears,'years'),
            fee:recordedLoanRate(provider.processingFeePercent),
            feeNote:provider.processingFeeNote?.trim()||'Not recorded',
            turnaround:provider.processingTimeDays?.trim()||'Not recorded',
            abroad:recordedLoanPositiveFlag(provider.coversAbroad),
        },
    };
}
