import 'server-only';
import {createHash} from 'node:crypto';
import raw from '../../data/verified/uoh-integrated-programme-catalogue-2026-27.json';

export const UOH_INTEGRATED_PROGRAMME_ROUTE='/official-uoh-integrated-programmes';
const digest='a17e4e101c4fb5ed7b60775e7436fc0362f57cde3f2e6986c2faae4e7d34ed18';
const pdf='https://acad.uohyd.ac.in/downloads/pros2026.pdf';
const pdfDigest='f245bfcf3af4e56cae876e9d98a0e37693a529528083419f4cf1edc6cd0e5425';
type Snapshot=typeof raw;
export function validateUohIntegratedProgrammeCatalogue(input:unknown):Snapshot{
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest)throw Error('Reviewed UoH integrated source snapshot differs');
    if(raw.institution!=='University of Hyderabad'||raw.academicCycle!=='2026-27'||raw.prospectusUrl!==pdf||
        raw.prospectusSha256!==pdfDigest||raw.admissionsUrl!=='https://acad.uohyd.ac.in/'||raw.records.length!==18)
        throw Error('Reviewed UoH integrated source context differs');
    const ids=new Set<string>(),rows=new Set<number>();
    for(const r of raw.records){
        if(ids.has(r.id)||! /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(r.id)||r.programmeCode!==null||r.studyMode!==null||
            r.sourcePages.length<1||r.sourcePages.length>2||!r.eligibilityReference||!r.meritBasis)
            throw Error('Invalid reviewed UoH route identity');
        ids.add(r.id);
        if(r.admissionRoute==='CUET-UG 2026'){
            if(r.sourceRow===null||!Number.isInteger(r.sourceRow)||r.sourceRow<1||r.sourceRow>16||rows.has(r.sourceRow)||
                r.durationSemesters!==10||!r.corePapers.length||r.sourcePages.some(p=>p<19||p>25)||
                new Set([...r.corePapers,...r.qualifyingPapers].map(p=>p.code)).size!==r.corePapers.length+r.qualifyingPapers.length)
                throw Error('Invalid reviewed CUET-UG route');
            rows.add(r.sourceRow);
        } else if(r.sourceRow!==null||r.corePapers.length||r.qualifyingPapers.length||
            (r.id==='integrated-mtech-materials-engineering'?(r.admissionRoute!=='JEE Main rank + JoSAA/CSAB counselling'||r.durationSemesters!==10):
            r.id==='mtech-microelectronics-vlsi-design'?(r.admissionRoute!=='Valid GATE score + UoH counselling'||r.durationSemesters!==4):true))
            throw Error('Invalid separate historical entrance route');
    }
    if(rows.size!==16)throw Error('Incomplete reviewed CUET-UG scope');
    return structuredClone(raw);
}
const reviewed=validateUohIntegratedProgrammeCatalogue(raw);
export const uohIntegratedProgrammeInfo={
    institution:reviewed.institution,academicCycle:reviewed.academicCycle,reviewedOn:reviewed.reviewedOn,
    prospectusUrl:reviewed.prospectusUrl,admissionsUrl:reviewed.admissionsUrl,total:reviewed.records.length,
};
const PAGE_SIZE=12;
export function getUohIntegratedProgrammePage(value:unknown){
    const total=reviewed.records.length,pageCount=Math.ceil(total/PAGE_SIZE);
    const page=typeof value==='string'&&/^[1-9][0-9]{0,2}$/.test(value)&&Number(value)<=pageCount?Number(value):1;
    const start=(page-1)*PAGE_SIZE;
    return {page,pageCount,total,first:start+1,last:Math.min(start+PAGE_SIZE,total),records:reviewed.records.slice(start,start+PAGE_SIZE)};
}
export function uohIntegratedProgrammePageHref(page:number){
    return page===1?UOH_INTEGRATED_PROGRAMME_ROUTE:UOH_INTEGRATED_PROGRAMME_ROUTE+'?page='+page;
}
