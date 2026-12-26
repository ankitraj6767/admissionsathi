import { z } from 'zod';
import manifest from '../../data/verified/institution-contact-evidence-1.json';
import { matchReviewedProgrammeInstitution } from './programme-reference-fallback';
import { getRanklessInstitutionContactEvidence, ranklessInstitutionContactReviewedOn } from './institution-contact-evidence-cohort2';
import { getThirdInstitutionContactEvidence, thirdInstitutionContactReviewedOn } from './institution-contact-evidence-cohort3';
import { getFourthInstitutionContactEvidence, fourthInstitutionContactReviewedOn } from './institution-contact-evidence-cohort4';
import { getFifthInstitutionContactEvidence, fifthInstitutionContactReviewedOn } from './institution-contact-evidence-cohort5';
import { getNongovernmentInstitutionContactEvidence, nongovernmentInstitutionContactReviewedOn } from './nongovernment-institution-contact-evidence';

const domains: Record<string,string> = {
    'IR-E-U-0456':'iitm.ac.in','IR-E-I-1074':'iitd.ac.in','IR-E-I-1075':'iitk.ac.in',
    'IR-M-S-8890':'iima.ac.in','IR-M-S-8909':'iimk.ac.in','IR-M-S-8918':'iimidr.ac.in',
    'IR-L-U-0238':'nls.ac.in','IR-L-U-0111':'nludelhi.ac.in','IR-L-N-18':'nalsar.ac.in',
    'IR-D-C-45654':'cmcvellore.ac.in','IR-A-U-0127':'cept.ac.in','IR-P-U-0107':'jamiahamdard.ac.in',
    'IR-G-S-8898':'niftem.ac.in','IR-A-U-0627':'spav.ac.in','IR-G-U-0257':'kau.in',
};
const txt = (max:number)=>z.string().trim().min(1).max(max);
const officeSchema=z.object({
    label:txt(160),sourceUrl:z.string().url(),sourceNote:txt(500),
    email:z.string().email().optional(),
    phone:z.string().regex(/^(?:\+91\d{10}|0\d{10}|1800\d{7})$/).optional(),
    address:txt(300).optional(),cycleLabel:txt(120).optional(),
}).strict().refine(o=>!!(o.phone||o.email),'Published office contact required');
const rowSchema=z.object({
    sourceId:z.string().regex(/^IR-[A-Z]-[A-Z]+-\d+$/),institutionName:txt(220),
    offices:z.array(officeSchema).min(1).max(3),
}).strict();
const schema=z.object({
    schemaVersion:z.literal(1),retrievedOn:z.literal('2026-12-26'),
    scope:z.literal('public institution-issued admission office references only; not admissions status or personalised contact advice'),
    rows:z.array(rowSchema).length(15),
}).strict().superRefine((data,ctx)=>{
    const seen=new Set<string>();
    for(const row of data.rows) {
        const issue=(message:string)=>ctx.addIssue({code:'custom',message});
        const domain=Object.hasOwn(domains,row.sourceId)?domains[row.sourceId]:undefined;
        const hostAllowed=(host:string)=>!!domain&&(host===domain||host.endsWith('.'+domain));
        if(seen.has(row.sourceId)) issue('Duplicate institution');
        seen.add(row.sourceId);
        const exact=rowSchema.safeParse(manifest.rows.find(r=>r.sourceId===row.sourceId));
        if(!exact.success||JSON.stringify(exact.data)!==JSON.stringify(row)) issue('Unreviewed office reference');
        for(const o of row.offices) {
            try {
                const u=new URL(o.sourceUrl);
                const allowedQuery=row.sourceId==='IR-G-U-0257'&&u.pathname==='/kauonline/main/prospectus_view.php'&&u.search==='?id=200';
                if(u.protocol!=='https:'||u.username||u.password||u.port||!hostAllowed(u.hostname)||(u.search&&!allowedQuery)) issue('Unapproved issuer URL');
            } catch { issue('Invalid source URL'); }
            if(o.email&&!hostAllowed(o.email.split('@')[1]??'')) issue('Unapproved office mailbox');
        }
    }
});
export type InstitutionContactEvidence=z.infer<typeof rowSchema>;
export function validateInstitutionContactEvidence(input:unknown) { return schema.parse(input); }
const reviewed=schema.safeParse(manifest);
export const institutionContactReviewedOn=reviewed.success?reviewed.data.retrievedOn:(ranklessInstitutionContactReviewedOn??thirdInstitutionContactReviewedOn??fourthInstitutionContactReviewedOn??fifthInstitutionContactReviewedOn??nongovernmentInstitutionContactReviewedOn);

/** Keep source references separate from administrator contact fields. Require
 * exact published identity, provenance, name, location and reviewed website. */
export function getInstitutionContactEvidence(college:Parameters<typeof matchReviewedProgrammeInstitution>[0]):InstitutionContactEvidence[] {
    if(reviewed.success){
        const identity=matchReviewedProgrammeInstitution(college);
        if(identity){
            const existing=reviewed.data.rows.filter(row=>row.sourceId===identity.sourceId&&row.institutionName===identity.institutionName);
            if(existing.length)return existing;
        }
    }
    const existing=getRanklessInstitutionContactEvidence(college);
    if(existing.length)return existing;
    const third=getThirdInstitutionContactEvidence(college);
    if(third.length)return third;
    const fourth=getFourthInstitutionContactEvidence(college);
    if(fourth.length)return fourth;
    const fifth=getFifthInstitutionContactEvidence(college);
    return fifth.length?fifth:getNongovernmentInstitutionContactEvidence(college);
}
