import 'server-only';
import {createHash} from 'node:crypto';
import raw from '../../data/verified/cup-pg-programme-catalogue-2026-27.json';
export const CUP_PG_PROGRAMME_ROUTE='/official-cup-pg-programmes';
const digest='9a504a5e6924f49eec4d633224725085cabedf45bfc28ef2759c5662c73c335e';
const pdf='https://www.cup.edu.in/sites/default/files/Admissions_2026-27/PG%20Prospectus%202026_27%2028_4_26.pdf';
const exactRows=[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,21,22,23,24,25,26,29,31,32,33,34,35,36,37,38,41,42,43,44,45,46,47,48];
export function validateCupPgProgrammeCatalogue(input:unknown):typeof raw{
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest)throw Error('Reviewed Central University of Punjab catalogue differs');
    if(raw.institution!=='Central University of Punjab'||raw.academicCycle!=='2026-27'||raw.prospectusUrl!==pdf||
        raw.prospectusSha256!=='4a5694d54d720b669cd271d3839ebfab06aed4a0a6cf47320b672c86bb4573ea'||
        raw.admissionsUrl!=='https://www.cup.edu.in/pg-admissions-2026-27'||raw.records.length!==41)
        throw Error('Invalid Central University of Punjab source context');
    const ids=new Set<string>(),coordinates=new Set<string>();
    for(const r of raw.records){
        const key=String(r.sourceRow);
        const page=r.sourceRow<=3?6:r.sourceRow<=16?7:r.sourceRow<=24?8:r.sourceRow<=36?9:r.sourceRow<=43?10:11;
        if(ids.has(r.id)||coordinates.has(key)||! /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(r.id)||
            !exactRows.includes(r.sourceRow)||r.eligibilityPage!==page||r.durationYears!==2||
            r.programmeCode!==null||r.studyMode!==null||r.cuetPgPaperCode!==null||r.durationSemesters!==4||
            r.continuationPage!==(r.sourceRow===36?10:null)||
            r.admissionRoute!=='Historical CUET-2026 merit rule'||!r.eligibilityReference)
            throw Error('Invalid reviewed historic Central University of Punjab programme');
        ids.add(r.id);coordinates.add(key);
    }
    return structuredClone(raw);
}
const reviewed=validateCupPgProgrammeCatalogue(raw);
export const cupPgProgrammeInfo={
    institution:reviewed.institution,academicCycle:reviewed.academicCycle,reviewedOn:reviewed.reviewedOn,
    prospectusUrl:reviewed.prospectusUrl,admissionsUrl:reviewed.admissionsUrl,total:reviewed.records.length,
};
const PAGE_SIZE=12;
export function getCupPgProgrammePage(value:unknown){
    const total=reviewed.records.length,pageCount=Math.ceil(total/PAGE_SIZE);
    const page=typeof value==='string'&&/^[1-9][0-9]{0,2}$/.test(value)&&Number(value)<=pageCount?Number(value):1;
    const start=(page-1)*PAGE_SIZE;
    return {page,pageCount,total,first:start+1,last:Math.min(start+PAGE_SIZE,total),records:reviewed.records.slice(start,start+PAGE_SIZE)};
}
export function cupPgProgrammePageHref(page:number){
    return page===1?CUP_PG_PROGRAMME_ROUTE:CUP_PG_PROGRAMME_ROUTE+'?page='+page;
}
