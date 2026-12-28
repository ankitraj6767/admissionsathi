import 'server-only';
import {createHash} from 'node:crypto';
import raw from '../../data/verified/cuk-one-year-pg-programme-catalogue-2026-27.json';
export const CUK_ONE_YEAR_PG_ROUTE='/official-cuk-one-year-pg-programmes';
const digest='f0214f70b91c8df283f8aa19652b4305c398412d31774812dda15b68f939c4eb';
const pdf='https://cms.api.cuk.ac.in/uploads/2026/10/Instructions_for_Admission_PG_programmes_2026-27.pdf';
const exactRows=[1,2,3,4,6,7,8,9,10,11,12,13,14,15];
export function validateCukOneYearPgCatalogue(input:unknown):typeof raw{
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest)throw Error('Reviewed Central University of Karnataka one-year catalogue differs');
    if(raw.institution!=='Central University of Karnataka'||raw.academicCycle!=='2026-27'||raw.noticeDate!=='2026-05-21'||raw.noticeUrl!==pdf||
        raw.noticeSha256!=='7c3c7619b3507eb839bea42ee07d455df08544b56b15dc64dca46754f799a911'||
        raw.admissionsUrl!=='https://www.cuk.ac.in/admissions/postgraduate'||raw.records.length!==14)
        throw Error('Invalid Central University of Karnataka historical scope');
    const ids=new Set<string>(),coordinates=new Set<number>();
    for(const r of raw.records){
        if(ids.has(r.id)||coordinates.has(r.sourceRow)||! /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(r.id)||
            !exactRows.includes(r.sourceRow)||r.sourcePage!==(r.sourceRow<=8?2:3)||r.durationYears!==1||r.durationSemesters!==null||
            r.programmeCode!==null||r.studyMode!==null||r.cuetPgPaperCode!==null||r.programmeEligibility!==null||
            r.qualifyingExam!=='CUET (PG)-2026'||!r.sourceLabel.endsWith(' (One Year)'))
            throw Error('Invalid reviewed historic Central University of Karnataka programme');
        ids.add(r.id);coordinates.add(r.sourceRow);
    }
    return structuredClone(raw);
}
const reviewed=validateCukOneYearPgCatalogue(raw);
export const cukOneYearPgInfo={
    institution:reviewed.institution,academicCycle:reviewed.academicCycle,reviewedOn:reviewed.reviewedOn,
    noticeDate:reviewed.noticeDate,noticeUrl:reviewed.noticeUrl,admissionsUrl:reviewed.admissionsUrl,total:reviewed.records.length,
};
const PAGE_SIZE=7;
export function getCukOneYearPgPage(value:unknown){
    const total=reviewed.records.length,pageCount=Math.ceil(total/PAGE_SIZE);
    const page=typeof value==='string'&&/^[1-9][0-9]{0,2}$/.test(value)&&Number(value)<=pageCount?Number(value):1;
    const start=(page-1)*PAGE_SIZE;
    return {page,pageCount,total,first:start+1,last:Math.min(start+PAGE_SIZE,total),records:reviewed.records.slice(start,start+PAGE_SIZE)};
}
export function cukOneYearPgPageHref(page:number){
    return page===1?CUK_ONE_YEAR_PG_ROUTE:CUK_ONE_YEAR_PG_ROUTE+'?page='+page;
}
