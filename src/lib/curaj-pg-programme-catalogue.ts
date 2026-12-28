import 'server-only';
import {createHash} from 'node:crypto';
import raw from '../../data/verified/curaj-pg-programme-catalogue-2026-27.json';
export const CURAJ_PG_PROGRAMME_ROUTE='/official-curaj-pg-programmes';
const digest='2ec814d04f0f12cd53e87ada3caed7d9e199109771f80854ddd32098e25d4c2b';
const pdf='https://curaj.ac.in/public/files/University%20Admissions%20Prospectus%202026-27.pdf';
const mapping='https://curaj.ac.in/public/files/Eligiblity%20Criteria%20for%20PG%20Programmes%202026-27.pdf';
const withheld=new Set([8,11,14,17,20,23,24,25,29,32,33,34]);
export function validateCurajPgProgrammeCatalogue(input:unknown):typeof raw{
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest)throw Error('Reviewed CURAJ catalogue differs');
    if(raw.institution!=='Central University of Rajasthan'||raw.academicCycle!=='2026-27'||raw.prospectusUrl!==pdf||
        raw.prospectusSha256!=='f8aa3350dd8433e3d59557aaf06b9640b7acc5be3534ac3782e8e7c11247c08c'||
        raw.mappingUrl!==mapping||raw.mappingSha256!=='843a2582f43744ba964420199985f325fce4eb6309c4d16cce91d039564392cf'||
        raw.admissionsUrl!=='https://www.curaj.ac.in/acts/admission-2026-27'||raw.records.length!==22)
        throw Error('Invalid CURAJ source context');
    const ids=new Set<string>(),rows=new Set<number>();
    for(const r of raw.records){
        if(ids.has(r.id)||rows.has(r.sourceRow)||! /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(r.id)||
            !Number.isInteger(r.sourceRow)||r.sourceRow<1||r.sourceRow>34||withheld.has(r.sourceRow)||
            r.durationYears!==2||r.programmeCode!==null||r.studyMode!==null||r.admissionRoute!=='CUET-PG 2026'||
            !Number.isInteger(r.durationPage)||r.durationPage<23||r.durationPage>88||
            !r.eligibilityPages.length||r.eligibilityPages.some(p=>p<13||p>15)||
            r.mappingPage!==(r.sourceRow<=11?1:r.sourceRow<=20?2:r.sourceRow<=25?3:4)||
            r.mappingExtraPage!==(r.sourceRow===21?2:null)||
            (r.cuetPgPaperCodes.length===0)!==(r.sourceRow===5)||
            r.cuetPgPaperCodes.some(p=>!/^(?:SCQP|HUQP|LAQP|COQP)[0-9]{2}$/.test(p))||
            new Set(r.cuetPgPaperCodes).size!==r.cuetPgPaperCodes.length||
            r.orderedPreference!==[3,9].includes(r.sourceRow)||!r.eligibilityReference)
            throw Error('Invalid reviewed CURAJ programme');
        ids.add(r.id);rows.add(r.sourceRow);
    }
    return structuredClone(raw);
}
const reviewed=validateCurajPgProgrammeCatalogue(raw);
export const curajPgProgrammeInfo={
    institution:reviewed.institution,academicCycle:reviewed.academicCycle,reviewedOn:reviewed.reviewedOn,
    prospectusUrl:reviewed.prospectusUrl,mappingUrl:reviewed.mappingUrl,admissionsUrl:reviewed.admissionsUrl,total:reviewed.records.length,
};
const PAGE_SIZE=12;
export function getCurajPgProgrammePage(value:unknown){
    const total=reviewed.records.length,pageCount=Math.ceil(total/PAGE_SIZE);
    const page=typeof value==='string'&&/^[1-9][0-9]{0,2}$/.test(value)&&Number(value)<=pageCount?Number(value):1;
    const start=(page-1)*PAGE_SIZE;
    return {page,pageCount,total,first:start+1,last:Math.min(start+PAGE_SIZE,total),records:reviewed.records.slice(start,start+PAGE_SIZE)};
}
export function curajPgProgrammePageHref(page:number){
    return page===1?CURAJ_PG_PROGRAMME_ROUTE:CURAJ_PG_PROGRAMME_ROUTE+'?page='+page;
}
