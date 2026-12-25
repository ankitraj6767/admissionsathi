import 'server-only';
import { SCHOLARSHIP_SEEDS } from '@/db/seeds/data/finance.data';
import { AICTE_2026_NSP, verifiedAicteDemoScholarship } from '@/config/aicte-scholarships-2026';

// Exact seed identity and explicit demonstration provider, never a fuzzy title.
const identities = SCHOLARSHIP_SEEDS.map(({slug,name,provider}) => ({slug,name,provider}));
const officialSeedFallbacks = identities.filter(verifiedAicteDemoScholarship);
export const excludedScholarshipDemos = identities.filter(row => !verifiedAicteDemoScholarship(row));
export const sourceOnlyScholarshipIdentities = [
    ...officialSeedFallbacks,
    ...officialSeedFallbacks.map(({slug,name}) => ({
        slug,name,provider:'AICTE',applicationUrl:AICTE_2026_NSP.calendarUrl,
        detailsHtml:'<p>Check the National Scholarship Portal for current academic-year guidelines, eligibility, benefit amount and dates.</p>',
        description:name+'. Official scheme information is available on the National Scholarship Portal.',
        applicationStart:null, applicationDeadline:null, amountMin:null, amountMax:null,
        // Mirror !row.amountNote && !row.eligibilityHtml, never hide edited terms.
        amountNote:{$in:[null,'']}, eligibilityHtml:{$in:[null,'']},
    })),
];
export function publicScholarshipFilter() {
    return {status:'published',isDeleted:{$ne:true},$nor:excludedScholarshipDemos};
}
export function isExcludedScholarshipDemo(row: {slug:string;name:string;provider:string}) {
    return excludedScholarshipDemos.some(identity => identity.slug===row.slug && identity.name===row.name && identity.provider===row.provider);
}
