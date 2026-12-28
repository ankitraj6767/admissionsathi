import 'server-only';
import {createHash} from 'node:crypto';
import raw from '../../data/verified/jammu-pg-programme-catalogue-2026-27.json';
export const JAMMU_PG_PROGRAMME_ROUTE='/official-jammu-pg-programmes';
const digest='152563207f2af00877dbdfedfa70d683b8ef87cac1eace7fc4272fe723e4217f';
const pdf='https://www.jammuuniversity.ac.in/sites/default/files/inline-files/UoJ%20PG%20Adm-Brochure-IB-2026_c1.pdf';
const exactRows=[1,2,3,4,5,6,7,8,10,11,12,13,14,19,20,21,22,23,24,25,28,29,30,31,32,33,34,35,36,38,40,42,43];
export function validateJammuPgProgrammeCatalogue(input:unknown):typeof raw{
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest)throw Error('Reviewed University of Jammu catalogue differs');
    if(raw.institution!=='University of Jammu'||raw.academicCycle!=='2026-27'||raw.prospectusUrl!==pdf||
        raw.prospectusSha256!=='35d5edf5dc367a1a454dfbc71cd040571e9dce12c53f43b5e2fb2c0e67ddf93d'||
        raw.admissionsUrl!=='https://www.jammuuniversity.ac.in/Adm/2026-27'||raw.records.length!==33)
        throw Error('Invalid University of Jammu source context');
    const ids=new Set<string>(),coordinates=new Set<string>();
    for(const r of raw.records){
        const key=String(r.sourceRow);
        const page=r.sourceRow<=6?30:r.sourceRow<=17?31:r.sourceRow<=27?32:r.sourceRow<=41?33:34;
        if(ids.has(r.id)||coordinates.has(key)||! /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(r.id)||
            !exactRows.includes(r.sourceRow)||r.eligibilityPage!==page||r.durationYears!==2||
            r.programmeCode!==null||r.studyMode!==null||! /^[A-Z]{4}[0-9]{2}$/.test(r.cuetPgPaperCode)||
            r.admissionRoute!=='Historical four-preference PG admission rules'||!r.eligibilityReference)
            throw Error('Invalid reviewed historic University of Jammu programme');
        ids.add(r.id);coordinates.add(key);
    }
    return structuredClone(raw);
}
const reviewed=validateJammuPgProgrammeCatalogue(raw);
export const jammuPgProgrammeInfo={
    institution:reviewed.institution,academicCycle:reviewed.academicCycle,reviewedOn:reviewed.reviewedOn,
    prospectusUrl:reviewed.prospectusUrl,admissionsUrl:reviewed.admissionsUrl,total:reviewed.records.length,
};
const PAGE_SIZE=12;
export function getJammuPgProgrammePage(value:unknown){
    const total=reviewed.records.length,pageCount=Math.ceil(total/PAGE_SIZE);
    const page=typeof value==='string'&&/^[1-9][0-9]{0,2}$/.test(value)&&Number(value)<=pageCount?Number(value):1;
    const start=(page-1)*PAGE_SIZE;
    return {page,pageCount,total,first:start+1,last:Math.min(start+PAGE_SIZE,total),records:reviewed.records.slice(start,start+PAGE_SIZE)};
}
export function jammuPgProgrammePageHref(page:number){
    return page===1?JAMMU_PG_PROGRAMME_ROUTE:JAMMU_PG_PROGRAMME_ROUTE+'?page='+page;
}
