import { z } from 'zod';
import { getNongovernmentInstitutionFinancialAid, nongovernmentInstitutionFinancialAidReviewedOn } from './nongovernment-institution-financial-aid';
import manifest from '../../data/verified/institution-scholarship-sources-1.json';
import { matchReviewedProgrammeInstitution } from './programme-reference-fallback';
import { getRankNeutralInstitutionScholarshipSources, rankNeutralInstitutionScholarshipSourcesReviewedOn } from './rank-neutral-institution-scholarship-sources';
import { getInstitutionScholarshipSourcesCohort2, institutionScholarshipSourcesCohort2ReviewedOn } from './institution-scholarship-sources-cohort2';

const approvedDomains: Record<string,string> = {
    'IR-E-U-0456':'iitm.ac.in', 'IR-E-I-1074':'iitd.ac.in', 'IR-E-U-0306':'iitb.ac.in',
    'IR-E-I-1075':'iitk.ac.in', 'IR-M-S-8890':'iima.ac.in', 'IR-M-S-8909':'iimk.ac.in',
    'IR-E-U-0013':'iith.ac.in', 'IR-L-U-0238':'nls.ac.in', 'IR-L-U-0111':'nludelhi.ac.in',
    'IR-A-U-0127':'cept.ac.in', 'IR-D-C-45654':'cmch-vellore.edu', 'IR-P-U-0107':'jamiahamdard.ac.in',
    'IR-C-C-6377':'hinducollege.ac.in', 'IR-C-C-6415':'lsr.edu.in', 'IR-G-S-8898':'niftem.ac.in',
};
const text = (max:number) => z.string().trim().min(1).max(max);
const rowSchema = z.object({
    sourceId:z.string().regex(/^IR-[A-Z]-[A-Z]+-\d+$/), institutionName:text(220),
    sourceUrl:z.string().url(), sourceKind:text(100), reviewNote:text(450), cycleLabel:text(100).optional(),
}).strict();
const datasetSchema = z.object({
    schemaVersion:z.literal(1), retrievedOn:z.literal('2026-12-26'),
    scope:z.literal('institution-issued reference routes only; not scholarship catalogue records, award claims or eligibility determinations'),
    rows:z.array(rowSchema).length(15),
}).strict().superRefine((data,ctx)=>{
    const seen=new Set<string>();
    for(const row of data.rows) {
        const issue=(message:string)=>ctx.addIssue({code:'custom',message});
        const domain=Object.hasOwn(approvedDomains,row.sourceId)?approvedDomains[row.sourceId]:undefined;
        if(seen.has(row.sourceId)) issue('Duplicate institution');
        seen.add(row.sourceId);
        const exact=rowSchema.safeParse(manifest.rows.find(r=>r.sourceId===row.sourceId));
        if(!exact.success || JSON.stringify(exact.data)!==JSON.stringify(row)) issue('Unreviewed scholarship reference');
        try {
            const url=new URL(row.sourceUrl);
            if(!domain||url.protocol!=='https:'||url.username||url.password||url.port||url.search
                ||(url.hostname!==domain&&!url.hostname.endsWith('.'+domain))) issue('Unapproved institution aid link');
        } catch { issue('Invalid institution aid link'); }
    }
});
export type InstitutionScholarshipSource = z.infer<typeof rowSchema>;
export function validateInstitutionScholarshipSources(input:unknown) { return datasetSchema.parse(input); }
const reviewed=datasetSchema.safeParse(manifest);
export const institutionScholarshipSourcesReviewedOn=reviewed.success?reviewed.data.retrievedOn:(institutionScholarshipSourcesCohort2ReviewedOn??rankNeutralInstitutionScholarshipSourcesReviewedOn??nongovernmentInstitutionFinancialAidReviewedOn);

/** The institution identity check includes exact published NIRF marker, name,
 * city/state and reviewed website (including only explicitly reviewed aliases).
 * Reference links are independent from, and never replace, admin scholarship data. */
export function getInstitutionScholarshipSources(college:Parameters<typeof matchReviewedProgrammeInstitution>[0] & {ownership?:string|null;scholarshipsHtml?:string|null}): InstitutionScholarshipSource[] {
    const identity=reviewed.success?matchReviewedProgrammeInstitution(college):null;
    const first=reviewed.success&&identity?reviewed.data.rows.filter(row=>row.sourceId===identity.sourceId&&row.institutionName===identity.institutionName):[];
    return [...first,...getInstitutionScholarshipSourcesCohort2(college),...getRankNeutralInstitutionScholarshipSources(college),...getNongovernmentInstitutionFinancialAid(college)];
}
