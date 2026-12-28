import 'server-only';
import {createHash} from 'node:crypto';
import raw from '../../data/verified/uoh-pg-programme-catalogue-2026-27.json';

export const UOH_PG_PROGRAMME_ROUTE='/official-uoh-pg-programmes';
const digest='ac1a371e3f0b1690072db352246091bbd4ca4c6efb41cebbcb636c2383fb4380';
const pdf='https://acad.uohyd.ac.in/downloads/pros2026.pdf';
const mapping='https://acad.uohyd.ac.in/downloads/CUET_PG_26.PDF';
const pdfDigest='f245bfcf3af4e56cae876e9d98a0e37693a529528083419f4cf1edc6cd0e5425';
const mappingDigest='7378a24226657bb58b6ba559237a852b8dd205aad950028e33dee4f7048d928a';
const admission='https://acad.uohyd.ac.in/';
const withheld=new Set([3,9,29,42]);
type Snapshot=typeof raw;
export function validateUohPgProgrammeCatalogue(input:unknown):Snapshot{
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest)throw Error('Reviewed UoH programme snapshot differs');
    if(raw.institution!=='University of Hyderabad'||raw.academicCycle!=='2026-27'||
        raw.prospectusUrl!==pdf||raw.prospectusSha256!==pdfDigest||raw.mappingUrl!==mapping||
        raw.mappingSha256!==mappingDigest||raw.admissionsUrl!==admission||raw.records.length!==38)
        throw Error('Reviewed UoH source context differs');
    const ids=new Set<string>(),rows=new Set<number>(),mappingRows=new Set<number>();
    for(const r of raw.records){
        if(ids.has(r.id)||rows.has(r.sourceRow)||mappingRows.has(r.mappingRow)||! /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(r.id)||
            !Number.isInteger(r.sourceRow)||r.sourceRow<1||r.sourceRow>42||withheld.has(r.sourceRow)||
            !Number.isInteger(r.mappingRow)||r.mappingRow<1||r.mappingRow>42||
            !Number.isInteger(r.mappingPage)||r.mappingPage<1||r.mappingPage>11||r.level!=='Postgraduate'||
            !['M.SC','MA','MPH','M.ED','MPA','MVA','MBA'].includes(r.degree)||r.programmeCode!==null||
            r.durationYears!==null||r.durationSemesters!==(r.sourceRow===32?6:4)||r.studyMode!==null||
            r.admissionRoute!=='CUET-PG 2026'||!/^(?:SCQP|HUQP|LAQP|COQP)[0-9]{2}$/.test(r.cuetPgPaperCode)||
            r.eligibilityPages.length<1||r.eligibilityPages.length>2||new Set(r.eligibilityPages).size!==r.eligibilityPages.length||
            r.eligibilityPages.some(p=>!Number.isInteger(p)||p<28||p>38)||!r.eligibilityReference||
            r.weightagePage!==(r.proposedWeightage?42:null))
            throw Error('Invalid reviewed UoH programme identity');
        ids.add(r.id);rows.add(r.sourceRow);mappingRows.add(r.mappingRow);
    }
    return structuredClone(raw);
}
const reviewed=validateUohPgProgrammeCatalogue(raw);
export const uohPgProgrammeInfo={
    institution:reviewed.institution,academicCycle:reviewed.academicCycle,reviewedOn:reviewed.reviewedOn,
    prospectusUrl:reviewed.prospectusUrl,mappingUrl:reviewed.mappingUrl,admissionsUrl:reviewed.admissionsUrl,total:reviewed.records.length,
};
const PAGE_SIZE=12;
export function getUohPgProgrammePage(value:unknown){
    const total=reviewed.records.length,pageCount=Math.ceil(total/PAGE_SIZE);
    const page=typeof value==='string'&&/^[1-9][0-9]{0,2}$/.test(value)&&Number(value)<=pageCount?Number(value):1;
    const start=(page-1)*PAGE_SIZE;
    return {page,pageCount,total,first:start+1,last:Math.min(start+PAGE_SIZE,total),records:reviewed.records.slice(start,start+PAGE_SIZE)};
}
export function uohPgProgrammePageHref(page:number){
    return page===1?UOH_PG_PROGRAMME_ROUTE:UOH_PG_PROGRAMME_ROUTE+'?page='+page;
}
