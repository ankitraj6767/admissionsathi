import { safeCatalogueEvidenceUrl } from '@/lib/catalogue-quality';
import { validPublicEvidenceUrl } from '@/lib/public-evidence-url';
import mapping2 from '../../data/verified/programmes-2-mapping.json';
import mapping3 from '../../data/verified/programmes-3-mapping.json';

/** Exact reviewed issuer families shared by the source manifest, admin editor
 * and public stored-provenance projection. Unknown/manual rows are recorded
 * references only; no issuer verification is inferred from their hostname. */
export const programmeIssuerHosts: Readonly<Record<string, string | string[]>> = {
    'IR-E-U-0456': 'iitm.ac.in', 'IR-E-I-1074': 'iitd.ac.in', 'IR-E-U-0306': 'iitb.ac.in', 'IR-E-I-1075': 'iitk.ac.in',
    'IR-M-S-8890': 'iima.ac.in', 'IR-M-S-8903': 'iimb.ac.in', 'IR-M-S-8909': 'iimk.ac.in', 'IR-M-S-8959': 'iiml.ac.in',
    'IR-D-N-15': ['aiims.edu','aiimsexams.ac.in'], 'IR-D-C-45654': ['cmch-vellore.edu','cmcvellore.ac.in'],
    'IR-L-U-0238': 'nls.ac.in', 'IR-L-U-0111': ['nludelhi.ac.in','nationallawuniversitydelhi.in'],
    ...mapping2.officialDomainAllowlist, ...mapping3.officialDomainAllowlist,
};
export const programmeAdmissionsPortalHosts = ['josaa.nic.in','jeeadv.ac.in','mcc.nic.in','consortiumofnlus.ac.in'] as const;

export function safeRecordedProgrammeSource(value:unknown,sourceId?:string,kind:'programme'|'admissions'='programme'):string|null{
    if((sourceId!==undefined&&typeof sourceId!=='string')||!validPublicEvidenceUrl(value))return null;
    const url=safeCatalogueEvidenceUrl(value);
    if(!url)return null;
    if(sourceId&&Object.hasOwn(programmeIssuerHosts,sourceId)){
        const domains=[programmeIssuerHosts[sourceId]!].flat();
        const allowed=kind==='admissions'?[...domains,...programmeAdmissionsPortalHosts]:domains;
        const host=new URL(url).hostname;
        if(!allowed.some(domain=>host===domain||host.endsWith('.'+domain)))return null;
    }
    return url;
}
export function safeProgrammeReviewedDay(value:unknown,now=new Date()):string|undefined{
    if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return undefined;
    const date=new Date(value+'T00:00:00Z');
    if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value)return undefined;
    return value>='2000-01-01'&&value<=new Date(now.getTime()+330*60_000).toISOString().slice(0,10)?value:undefined;
}
/** Only fields the actual public pages need. Keep safe original exact strings
 * for manifest identity joins; never copy raw editor notes/additional URLs. */
export function publicProgrammeProvenance(value:unknown){
    if(!value||typeof value!=='object'||Array.isArray(value))return undefined;
    const record=value as Record<string,unknown>;
    const sourceId=typeof record.sourceId==='string'&&/^[a-zA-Z0-9:_-]{1,128}$/.test(record.sourceId)?record.sourceId:'';
    if(record.sourceId!==undefined&&record.sourceId!==null&&record.sourceId!==''&&!sourceId)return {sourceId:'',programmeSourceUrl:'',admissionsUrl:'',retrievedOn:''};
    const programmeSourceUrl=safeRecordedProgrammeSource(record.programmeSourceUrl,sourceId)?record.programmeSourceUrl as string:'';
    const admissionsUrl=safeRecordedProgrammeSource(record.admissionsUrl,sourceId,'admissions')?record.admissionsUrl as string:'';
    const retrievedOn=programmeSourceUrl||admissionsUrl?safeProgrammeReviewedDay(record.retrievedOn)??'':'';
    return {sourceId,programmeSourceUrl,admissionsUrl,retrievedOn};
}
