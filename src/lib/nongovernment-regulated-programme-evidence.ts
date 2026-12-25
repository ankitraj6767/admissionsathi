import {z} from 'zod';
import manifest from '../../data/verified/nongovernment-regulated-programme-evidence-1.json';
import programmeManifest from '../../data/verified/nongovernment-programme-references-1.json';
import {matchReviewedNongovernmentProgrammeInstitution, validateNongovernmentProgrammeReferences} from './nongovernment-programme-references';
import type {ProgrammeReference} from './programme-reference-fallback';
const text=(n:number)=>z.string().trim().min(1).max(n);
const regulator=z.enum(['INC','PCI','NCAHP','BCI']);
const evidenceKind=z.enum(['policy-conflict','historical-regulator-record','verification-only']);
const schema=z.object({schemaVersion:z.literal(1),reviewedOn:z.literal('2026-12-26'),scope:text(300),rows:z.array(z.object({
    sourceId:z.string().regex(/^issuer-(private|deemed)-[a-z0-9-]+$/),institutionName:text(220),city:text(120),state:text(100),ownership:z.enum(['Private','Deemed']),
    officialWebsite:z.string().url(),programmeName:text(180),programmeSourceUrl:z.string().url(),programmeRetrievedOn:z.literal('2026-12-26'),
    regulator,evidenceKind,cycleLabel:text(200),issuerPolicyUrl:z.string().url(),additionalIssuerUrl:z.string().url().optional(),
    regulatorEvidenceUrl:z.string().url(),regulatorVerificationUrl:z.string().url(),summary:text(700),limitation:text(700),sourceLocator:text(350)
}).strict()).length(6)}).strict();
export type NongovernmentRegulatedProgrammeEvidence=z.infer<typeof schema>['rows'][number];
const officialSources:Record<z.infer<typeof regulator>,ReadonlySet<string>>={
    INC:new Set(['https://indiannursingcouncil.org/uploads/pdf/BSC_19122023_Final.pdf#page=15','https://indiannursingcouncil.org/nursing-institute-for-the-year-2025-26-and-2026-27']),
    PCI:new Set(['https://pci.gov.in/documents/1389/437_EC_Annexure-2.pdf#page=151','https://www.pci.gov.in/en/approved-institute/approved-degree-institutions-us-12/']),
    NCAHP:new Set(['https://maitri.gov.in/adminassets/pdf/11-07-2026_0826am57233.pdf#page=34','https://ncahp.abdm.gov.in/','https://www.pib.gov.in/PressReleasePage.aspx?PRID=2306000&lang=1&reg=48']),
    BCI:new Set(['https://www.barcouncilofindia.org/info/affiliation-and-recognition-for-universities-and-colleges','https://www.barcouncilofindia.org/info/notifications/le']),
};
function sameIssuer(url:string,base:string){
    try {
        const u=new URL(url),d=new URL(base).hostname.replace(/^www\./,'');
        return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(u.hostname===d||u.hostname.endsWith('.'+d));
    }catch{return false;}
}
export function validateNongovernmentRegulatedProgrammeEvidence(input:unknown){
    const decoded=schema.parse(input),expected=schema.parse(manifest);
    if(JSON.stringify(decoded)!==JSON.stringify(expected))throw new Error('Unreviewed professional-programme evidence');
    const programmes=validateNongovernmentProgrammeReferences(programmeManifest),seen=new Set<string>();
    for(const row of decoded.rows){
        const matches=programmes.filter(i=>i.sourceId===row.sourceId&&i.institutionName===row.institutionName
            &&i.city===row.city&&i.state===row.state&&i.ownership===row.ownership&&i.officialWebsite===row.officialWebsite);
        const key=row.sourceId+'\0'+row.programmeName,identity=matches[0];
        if(!identity||matches.length!==1||seen.has(key)||!identity.programmes.some(p=>p.programmeName===row.programmeName
            &&p.programmeSourceUrl===row.programmeSourceUrl&&p.retrievedOn===row.programmeRetrievedOn))throw new Error('Unreviewed programme or ownership');
        if(!sameIssuer(row.issuerPolicyUrl,identity.officialWebsite)||(row.additionalIssuerUrl&&!sameIssuer(row.additionalIssuerUrl,identity.officialWebsite))
            ||!officialSources[row.regulator].has(row.regulatorEvidenceUrl)||!officialSources[row.regulator].has(row.regulatorVerificationUrl))
            throw new Error('Unapproved issuer/regulator source');
        if(row.evidenceKind==='historical-regulator-record'&&!['PCI','INC'].includes(row.regulator))throw new Error('Unsupported historical approval record');
        seen.add(key);
    }
    return decoded;
}
let reviewed:ReturnType<typeof validateNongovernmentRegulatedProgrammeEvidence>|null=null;
try{reviewed=validateNongovernmentRegulatedProgrammeEvidence(manifest);}catch{/* fail closed */}
export const nongovernmentRegulatedProgrammeReviewedOn=reviewed?.reviewedOn;
type College=Parameters<typeof matchReviewedNongovernmentProgrammeInstitution>[0];
/** Source-only programme references have already passed the strict zero-ANY-stored-
 * relations verified read in resolveProgrammeReferences. Do not attach them to
 * existing admin programme records or to an uncertain database read. */
export function getNongovernmentRegulatedProgrammeEvidence(college:College,activeProgrammes:readonly unknown[],
    sourceReferences:readonly ProgrammeReference[]):NongovernmentRegulatedProgrammeEvidence[]{
    if(!reviewed||activeProgrammes.length||college.courses?.length||!sourceReferences.length)return [];
    const identity=matchReviewedNongovernmentProgrammeInstitution(college);
    if(!identity)return [];
    return reviewed.rows.filter(row=>row.sourceId===identity.sourceId&&row.institutionName===identity.institutionName
        &&row.ownership===identity.ownership&&sourceReferences.filter(p=>p.programmeName===row.programmeName
            &&p.programmeSourceUrl===row.programmeSourceUrl&&p.retrievedOn===row.programmeRetrievedOn).length===1);
}
export const nongovernmentRegulatedEvidenceLabels:Record<NongovernmentRegulatedProgrammeEvidence['evidenceKind'],string>={
    'policy-conflict':'Conflicting dated policy: verify latest rule',
    'historical-regulator-record':'Historical regulator record',
    'verification-only':'Verification route only',
};
