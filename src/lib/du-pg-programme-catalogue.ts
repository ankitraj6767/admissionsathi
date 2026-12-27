import 'server-only';
import {createHash} from 'node:crypto';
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
export const duPgProgrammeInfo={
    institution:reviewed.institution,academicCycle:reviewed.academicCycle,reviewedOn:reviewed.reviewedOn,
    prospectusUrl:reviewed.prospectusUrl,admissionsUrl:reviewed.admissionsUrl,total:reviewed.records.length,
};
const PAGE_SIZE=12;
export function getDuPgProgrammePage(value:unknown){
    const total=reviewed.records.length,pageCount=Math.ceil(total/PAGE_SIZE);
    const page=typeof value==='string'&&/^[1-9][0-9]{0,2}$/.test(value)&&Number(value)<=pageCount?Number(value):1;
    const start=(page-1)*PAGE_SIZE;
    return {page,pageCount,total,first:start+1,last:Math.min(start+PAGE_SIZE,total),records:reviewed.records.slice(start,start+PAGE_SIZE)};
}
export function duPgProgrammePageHref(page:number){
    return page===1?DU_PG_PROGRAMME_ROUTE:DU_PG_PROGRAMME_ROUTE+'?page='+page;
}
