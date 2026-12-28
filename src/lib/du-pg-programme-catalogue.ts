import 'server-only';
import {createHash} from 'node:crypto';
import raw2 from '../../data/verified/du-pg-programme-catalogue-cohort2-2026-27.json';
import raw from '../../data/verified/du-pg-programme-catalogue-2026-27.json';

export const DU_PG_PROGRAMME_ROUTE='/official-du-pg-programmes';
const digest='c6ec052b4441b5761607645bdefc9b33d3491e3b997049cec51825dddd0a5259';
const pdf='https://admission.uod.ac.in/2025/userfiles/downloads/2025/23122025_Bulletin-of-Information-Two-Year_PG_compressed.pdf';
const pdfDigest='992f3aed7ad332545c6b91944bc03a9eba91e295a4aeec0f79ee70373dcb5570';
const admissions='https://admission.uod.ac.in/';
type Snapshot=typeof raw;
export function validateDuPgProgrammeCatalogue(input:unknown):Snapshot{
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest)
        throw Error('Reviewed DU programme snapshot differs');
    if(raw.institution!=='University of Delhi'||raw.academicCycle!=='2026-27'||
        raw.prospectusUrl!==pdf||raw.prospectusSha256!==pdfDigest||raw.admissionsUrl!==admissions||raw.records.length!==35)
        throw Error('Reviewed DU source context differs');
    const ids=new Set<string>(),titles=new Set<string>();
    for(const r of raw.records){
        const arts=r.faculty==='Faculty of Arts';
        if(ids.has(r.id)||titles.has(r.title)||!/^M\.A\. [A-Z &()./-]+$/.test(r.title)||
            !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(r.id)||r.level!=='Postgraduate'||
            r.programmeCode!==null||r.studyMode!==null||r.durationYears!==2||r.durationSemesters!==null||
            !['Faculty of Arts','Faculty of Social Science'].includes(r.faculty)||r.durationPage!==(arts?14:15)||
            !/^(?:LAQP|HUQP|ACQP|COQP)[0-9]{2}$/.test(r.cuetPgPaperCode)||
            !r.programmeSpecificEligibility.C1||r.programmeSpecificEligibility.C2===''||
            r.eligibilityPages.length<1||r.eligibilityPages.length>2||
            new Set(r.eligibilityPages).size!==r.eligibilityPages.length||
            r.eligibilityPages.some(p=>!Number.isInteger(p)||(arts?p<20||p>34:p<36||p>42)))
            throw Error('Invalid reviewed DU programme identity');
        ids.add(r.id);titles.add(r.title);
    }
    return structuredClone(raw);
}
const reviewed=validateDuPgProgrammeCatalogue(raw);
const digest2='f378c60d19928ac2c6c39fef2d2c3f5872666b80e5d56fca4bb0585f4e60af47';
const sourceScopes:Record<string,{list:number,min:number,max:number}>={
    'Faculty of Science':{list:15,min:44,max:52},
    'Faculty of Mathematical Sciences':{list:16,min:56,max:58},
    'Faculty of Interdisciplinary and Applied Sciences':{list:16,min:61,max:65},
    'Faculty of Commerce':{list:16,min:67,max:67},
    'Faculty of Education':{list:16,min:74,max:74},
    'Faculty of Law':{list:17,min:76,max:76},
    'Faculty of Music':{list:17,min:78,max:81},
    'College of Fine Art':{list:17,min:83,max:83},
    'Cluster Innovation Centre':{list:17,min:85,max:85},
    'Faculty of Medical Sciences':{list:17,min:89,max:89},
};
export function validateDuPgProgrammeCatalogue2(input:unknown):typeof raw2{
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest2)
        throw Error('Reviewed DU programme cohort2 differs');
    if(raw2.institution!==reviewed.institution||raw2.academicCycle!==reviewed.academicCycle||
        raw2.prospectusUrl!==pdf||raw2.prospectusSha256!==pdfDigest||raw2.admissionsUrl!==admissions||raw2.records.length!==34||
        raw2.mptAdmissionNotice.url!=='https://admission.uod.ac.in/userfiles/downloads/2026/14052026_MasterPhysiotherapy.pdf'||
        raw2.mptAdmissionNotice.issuedOn!=='2026-05-14'||raw2.mptAdmissionNotice.sha256!=='ebca9187cfacf61ac3ea39053f119fca560e71e5915e387ee109b5086bbff3c9')
        throw Error('Reviewed DU cohort2 source context differs');
    const ids=new Set(reviewed.records.map(r=>r.id)),titles=new Set(reviewed.records.map(r=>r.title));
    for(const r of raw2.records){
        const scope=sourceScopes[r.faculty];
        if(ids.has(r.id)||titles.has(r.title)||!r.title||! /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(r.id)||
            r.level!=='Postgraduate'||r.programmeCode!==null||r.studyMode!==null||
            r.durationYears!==2||r.durationSemesters!==null||!scope||r.durationPage!==scope.list||
            r.cuetPgPaperCodes.length<1||r.cuetPgPaperCodes.length>4||new Set(r.cuetPgPaperCodes).size!==r.cuetPgPaperCodes.length||
            r.cuetPgPaperCodes.some(p=>! /^(?:LAQP|HUQP|ACQP|COQP|SCQP|MTQP)[0-9]{2}$/.test(p))||
            !r.programmeSpecificEligibility.C1||r.programmeSpecificEligibility.C2===''||
            r.eligibilityPages.length<1||r.eligibilityPages.length>2||
            new Set(r.eligibilityPages).size!==r.eligibilityPages.length||
            r.eligibilityPages.some(p=>!Number.isInteger(p)||p<scope.min||p>scope.max)||
            (r.title==='MASTER OF FINE ART (MFA)'?
                !r.paperSpecializations||Object.keys(r.paperSpecializations).length!==4||
                r.cuetPgPaperCodes.some(p=>!Object.prototype.hasOwnProperty.call(r.paperSpecializations,p)):
                r.paperSpecializations!==null))
            throw Error('Invalid reviewed DU cohort2 programme identity');
        ids.add(r.id);titles.add(r.title);
    }
    return structuredClone(raw2);
}
const reviewed2=validateDuPgProgrammeCatalogue2(raw2);
const records=[...reviewed.records,...reviewed2.records];
export const duPgProgrammeInfo={
    institution:reviewed.institution,academicCycle:reviewed.academicCycle,reviewedOn:reviewed.reviewedOn,
    prospectusUrl:reviewed.prospectusUrl,admissionsUrl:reviewed.admissionsUrl,total:records.length,mptAdmissionNotice:reviewed2.mptAdmissionNotice,
};
const PAGE_SIZE=12;
export function getDuPgProgrammePage(value:unknown){
    const total=records.length,pageCount=Math.ceil(total/PAGE_SIZE);
    const page=typeof value==='string'&&/^[1-9][0-9]{0,2}$/.test(value)&&Number(value)<=pageCount?Number(value):1;
    const start=(page-1)*PAGE_SIZE;
    return {page,pageCount,total,first:start+1,last:Math.min(start+PAGE_SIZE,total),records:records.slice(start,start+PAGE_SIZE)};
}
export function duPgProgrammePageHref(page:number){
    return page===1?DU_PG_PROGRAMME_ROUTE:DU_PG_PROGRAMME_ROUTE+'?page='+page;
}
