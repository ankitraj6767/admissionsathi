import 'server-only';
import {createHash} from 'node:crypto';
import raw from '../../data/verified/sikkim-pg-programme-catalogue-2026-27.json';
export const SIKKIM_PG_PROGRAMME_ROUTE='/official-sikkim-pg-programmes';
const digest='97342dfe10290059fabb9be20930530b11b87511235ca4299cb5a5e44849678b';
const pdf='https://cus.ac.in/images/content/dynamic/noti/2026/admission%202026/Prospectus%20for%20UG-PG%20%282026-27%29.pdf';
const exactRows:Record<number,number[]>={20:[1,2,3,4,6,7,8,9,10],21:[2,3,4,5,7,8,9,10,11,12],22:[1,2,3,4,5,6,9,10,11],23:[1,3,4,5,6,7]};
export function validateSikkimPgProgrammeCatalogue(input:unknown):typeof raw{
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest)throw Error('Reviewed Sikkim University catalogue differs');
    if(raw.institution!=='Sikkim University'||raw.academicCycle!=='2026-27'||raw.prospectusUrl!==pdf||
        raw.prospectusSha256!=='6a6e198fc79ad5ec9b9abaf8c905ae5824491d7788f6bb7abb6deb9a51e8f8a6'||
        raw.admissionsUrl!=='https://cus.ac.in/index.php/en/admission-landing-page-2026-27'||raw.records.length!==34)
        throw Error('Invalid Sikkim University source context');
    const ids=new Set<string>(),coordinates=new Set<string>();
    for(const r of raw.records){
        const key=r.sourcePage+':'+r.sourcePageRow;
        if(ids.has(r.id)||coordinates.has(key)||! /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(r.id)||
            !exactRows[r.sourcePage]?.includes(r.sourcePageRow)||r.durationSemesters!==4||r.programmeCode!==null||
            r.cuetPgPaperCode!==null||r.studyMode!==null||r.admissionRoute!=='CUET for postgraduate admission, 2026–27'||
            Boolean(r.additionalSelection)!==(r.degree==='MBA')||!r.eligibilityReference||!r.department)
            throw Error('Invalid reviewed historic Sikkim University programme');
        ids.add(r.id);coordinates.add(key);
    }
    return structuredClone(raw);
}
const reviewed=validateSikkimPgProgrammeCatalogue(raw);
export const sikkimPgProgrammeInfo={
    institution:reviewed.institution,academicCycle:reviewed.academicCycle,reviewedOn:reviewed.reviewedOn,
    prospectusUrl:reviewed.prospectusUrl,admissionsUrl:reviewed.admissionsUrl,total:reviewed.records.length,
};
const PAGE_SIZE=12;
export function getSikkimPgProgrammePage(value:unknown){
    const total=reviewed.records.length,pageCount=Math.ceil(total/PAGE_SIZE);
    const page=typeof value==='string'&&/^[1-9][0-9]{0,2}$/.test(value)&&Number(value)<=pageCount?Number(value):1;
    const start=(page-1)*PAGE_SIZE;
    return {page,pageCount,total,first:start+1,last:Math.min(start+PAGE_SIZE,total),records:reviewed.records.slice(start,start+PAGE_SIZE)};
}
export function sikkimPgProgrammePageHref(page:number){
    return page===1?SIKKIM_PG_PROGRAMME_ROUTE:SIKKIM_PG_PROGRAMME_ROUTE+'?page='+page;
}
