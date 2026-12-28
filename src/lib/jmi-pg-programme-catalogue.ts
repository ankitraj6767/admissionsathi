import 'server-only';
import {createHash} from 'node:crypto';
import raw2 from '../../data/verified/jmi-pg-programme-catalogue-cohort2-2026-27.json';
import raw from '../../data/verified/jmi-pg-programme-catalogue-2026-27.json';

export const JMI_PG_PROGRAMME_ROUTE='/official-jmi-pg-programmes';
const digest='8ff789f52df64c48b4734368a74b432e92ce92fa021adcecf7e10703593259df';
const pdf='https://admission.jmi.ac.in/application/assets/pdfFile/prospectus/UniversityProspectus/University_Prospectus_2026_2027.pdf';
const pdfDigest='7691a6e5cf8a4ee3b318064e2eb11b7dd6a9bc9780a72b1ee538aba4f9c9a357';
const admission='https://admission.jmi.ac.in/';
const facultyPages:Record<string,readonly number[]>={
    'Faculty of Humanities and Languages':[30,31],
    'Faculty of Social Sciences':[33,34],
    'Faculty of Sciences':[35],
    'Faculty of Life Sciences':[36],
    'Faculty of Education':[37],
    'Centres of Studies':[46,47],
};
type Snapshot=typeof raw;
export function validateJmiPgProgrammeCatalogue(input:unknown):Snapshot{
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest)throw Error('Reviewed JMI programme snapshot differs');
    if(raw.institution!=='Jamia Millia Islamia'||raw.academicCycle!=='2026-27'||raw.prospectusUrl!==pdf||
        raw.prospectusSha256!==pdfDigest||raw.admissionsUrl!==admission||raw.records.length!==39)
        throw Error('Reviewed JMI source context differs');
    const codes=new Set<string>();
    for(const r of raw.records){
        const cuet=r.code==='M87';
        if(codes.has(r.code)||!/^M[0-9]{2}$/.test(r.code)||!r.title||r.level!=='Postgraduate'||
            r.durationYears!==null||r.studyMode!==null||r.durationSemesters!==(r.code==='M71'?2:4)||
            !facultyPages[r.faculty]?.includes(r.programmeListPage)||
            !Number.isInteger(r.eligibilityPage)||r.eligibilityPage<76||r.eligibilityPage>105||
            r.admissionRoute!==(cuet?'CUET-PG 2026':'JMI entrance test (2026)')||
            r.cuetPgPaperCode!==(cuet?'LAQP20':null)||r.routePage!==(cuet?150:null)||
            r.pdfPages.length!==(cuet?3:2)||new Set(r.pdfPages).size!==r.pdfPages.length||
            !r.pdfPages.includes(r.programmeListPage)||!r.pdfPages.includes(r.eligibilityPage)||
            (cuet&&!r.pdfPages.includes(150))||!r.eligibilityReference||
            typeof r.selfFinanced!=='boolean'||r.historicalSchedule!==(r.code==='M75'?'Evening (historical listing)':null))
            throw Error('Invalid reviewed JMI programme identity');
        codes.add(r.code);
    }
    return structuredClone(raw);
}
const reviewed=validateJmiPgProgrammeCatalogue(raw);
const digest2='c61e59357d5fe3cbd45c9428921f442cad9e39873138dc08abf7f80ead674bbb';
const facultyPages2:Record<string,readonly number[]>={
    'Faculty of Engineering & Technology':[38],
    'Faculty of Fine Arts':[42,43],
    'Centres of Studies':[46,47],
    'Faculty of Management Studies':[44],
    'Faculty of Architecture and Ekistics':[41,42],
    'Faculty of Law':[41],
};
export function validateJmiPgProgrammeCatalogue2(input:unknown):typeof raw2{
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest2)throw Error('Reviewed JMI programme cohort2 differs');
    if(raw2.institution!==reviewed.institution||raw2.academicCycle!==reviewed.academicCycle||raw2.prospectusUrl!==pdf||
        raw2.prospectusSha256!==pdfDigest||raw2.admissionsUrl!==admission||raw2.records.length!==28)
        throw Error('Reviewed JMI cohort2 source context differs');
    const codes=new Set(reviewed.records.map(r=>r.code));
    for(const r of raw2.records){
        const extra=r.code==='M88'?45:r.code==='M59'?134:null;
        const extraPages:readonly number[]=r.additionalSourcePages;
        if(codes.has(r.code)||!/^M[0-9]{2}$/.test(r.code)||!r.title||r.level!=='Postgraduate'||
            r.durationYears!==(r.code==='M59'?2:null)||r.durationSemesters!==(r.code==='M59'?null:4)||r.studyMode!==null||
            !facultyPages2[r.faculty]?.includes(r.programmeListPage)||
            !Number.isInteger(r.eligibilityPage)||r.eligibilityPage<85||r.eligibilityPage>104||
            r.admissionRoute!==(r.code==='M88'?'JMI entrance test (regular/self-financed 2026)':'JMI entrance test (2026)')||
            r.cuetPgPaperCode!==null||r.routePage!==null||
            extraPages.length!==(extra===null?0:1)||(extra!==null&&!extraPages.includes(extra))||
            r.pdfPages.length!==(extra===null?2:3)||new Set(r.pdfPages).size!==r.pdfPages.length||
            !r.pdfPages.includes(r.programmeListPage)||!r.pdfPages.includes(r.eligibilityPage)||
            (extra!==null&&!r.pdfPages.includes(extra))||!r.eligibilityReference||
            typeof r.selfFinanced!=='boolean'||r.historicalSchedule!==null)
            throw Error('Invalid reviewed JMI cohort2 programme identity');
        codes.add(r.code);
    }
    return structuredClone(raw2);
}
const reviewed2=validateJmiPgProgrammeCatalogue2(raw2);
const records=[...reviewed.records,...reviewed2.records];
export const jmiPgProgrammeInfo={
    institution:reviewed.institution,academicCycle:reviewed.academicCycle,reviewedOn:reviewed.reviewedOn,
    prospectusUrl:reviewed.prospectusUrl,admissionsUrl:reviewed.admissionsUrl,total:records.length,
};
const PAGE_SIZE=12;
export function getJmiPgProgrammePage(value:unknown){
    const total=records.length,pageCount=Math.ceil(total/PAGE_SIZE);
    const page=typeof value==='string'&&/^[1-9][0-9]{0,2}$/.test(value)&&Number(value)<=pageCount?Number(value):1;
    const start=(page-1)*PAGE_SIZE;
    return {page,pageCount,total,first:start+1,last:Math.min(start+PAGE_SIZE,total),records:records.slice(start,start+PAGE_SIZE)};
}
export function jmiPgProgrammePageHref(page:number){
    return page===1?JMI_PG_PROGRAMME_ROUTE:JMI_PG_PROGRAMME_ROUTE+'?page='+page;
}
