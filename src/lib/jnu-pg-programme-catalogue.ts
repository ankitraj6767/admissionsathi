import 'server-only';
import {createHash} from 'node:crypto';
import raw2 from '../../data/verified/jnu-pg-programme-catalogue-cohort2-2026-27.json';
import raw from '../../data/verified/jnu-pg-programme-catalogue-2026-27.json';

export const JNU_PG_PROGRAMME_ROUTE='/official-jnu-pg-programmes';
const digest='9b5323558ba19058fd657b2e0e056912998a170bf7b4a47d6d7db1a4a67030a0';
const pdf='https://www.jnu.ac.in/sites/default/files/admission/e-Prospectus-PG-ADOP-2026-27.pdf';
const pdfDigest='3e4fce65e8cfeb2aa64c05dc77e8b213ad55309712a46a220fdd04ca6e62d828';
const admission='https://www.jnu.ac.in/admissions';
type Snapshot=typeof raw;
const tableScope:Record<number,readonly number[]>={9:[9],15:[11,12,13,14],19:[19],25:[21,24,25],26:[26],29:[28],30:[30],31:[30],33:[33],34:[34],40:[40]};
export function validateJnuPgProgrammeCatalogue(input:unknown):Snapshot{
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest)
        throw Error('Reviewed JNU programme snapshot differs');
    if(raw.prospectusUrl!==pdf||raw.prospectusSha256!==pdfDigest||raw.admissionsUrl!==admission||
        raw.institution!=='Jawaharlal Nehru University'||raw.academicCycle!=='2026-27'||raw.records.length!==31)
        throw Error('Reviewed JNU source context differs');
    const codes=new Set<string>(),numbers=new Set<number>();
    for(const r of raw.records){
        if(codes.has(r.code)||numbers.has(r.codeNumber)||! /^[A-Z]{4}$/.test(r.code)||
            !Number.isInteger(r.codeNumber)||r.codeNumber<100||r.codeNumber>299||r.level!=='Postgraduate'||r.studyMode!==null||
            ![1,2,null].includes(r.durationYears)||![4,null].includes(r.durationSemesters)||
            (r.durationYears===null&&r.durationSemesters===null)||(r.durationYears===1&&r.durationSemesters!==null)||
            !tableScope[r.tablePage]?.includes(r.durationPage)||r.pdfPages.length<1||r.pdfPages.length>2||
            r.pdfPages.length!==new Set([r.tablePage,r.durationPage]).size||
            !r.pdfPages.includes(r.tablePage)||!r.pdfPages.includes(r.durationPage)||
            r.cuetPgPaperCodes.length<1||r.cuetPgPaperCodes.length>20||
            new Set(r.cuetPgPaperCodes).size!==r.cuetPgPaperCodes.length||
            r.cuetPgPaperCodes.some(p=>! /^(?:SCQP|HUQP|LAQP|COQP|MTQP)[0-9]{2}$/.test(p)))
            throw Error('Invalid reviewed JNU programme identity');
        codes.add(r.code);numbers.add(r.codeNumber);
    }
    return structuredClone(raw);
}
const reviewed=validateJnuPgProgrammeCatalogue(raw);
const digest2='a8746f0b859a6d5c74cf2870e24df22743a84572f1fbbfc9f1627151546a8041';
const tableScope2:Record<number,readonly number[]>={9:[],16:[14],25:[22],27:[22],36:[35],37:[37],39:[39],41:[41],44:[43,44]};
const supplementalSources:Record<string,{url:string,lastUpdated:string,sha256:string}>={
    EILM:{url:'https://www.jnu.ac.in/sis/cswe_MA',lastUpdated:'2025-06-20',sha256:'9c83889228d3720747b87c30b0a7738b5d4ec3c176154abb690dbdd190fbf95e'},
    SOCM:{url:'https://www.jnu.ac.in/sss/csss-ma_programme',lastUpdated:'2026-07-30',sha256:'99fbf4f4d2661174240508df76839a58570905258abe622b04b6a07f1eb3991b'},
};
export function validateJnuPgProgrammeCatalogue2(input:unknown):typeof raw2{
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest2)
        throw Error('Reviewed JNU programme cohort2 differs');
    if(raw2.prospectusUrl!==pdf||raw2.prospectusSha256!==pdfDigest||raw2.admissionsUrl!==admission||
        raw2.institution!==reviewed.institution||raw2.academicCycle!==reviewed.academicCycle||raw2.records.length!==11)
        throw Error('Reviewed JNU cohort2 source context differs');
    const codes=new Set(reviewed.records.map(r=>r.code)),numbers=new Set(reviewed.records.map(r=>r.codeNumber));
    for(const r of raw2.records){
        const expected=supplementalSources[r.code],src=r.durationSource;
        const goodDurationSource=expected?
            src!==null&&r.durationPage===null&&src.url===expected.url&&src.lastUpdated===expected.lastUpdated&&
            src.sha256===expected.sha256&&src.reviewedOn===raw2.reviewedOn:
            src===null&&r.durationPage!==null&&tableScope2[r.tablePage]?.includes(r.durationPage);
        if(codes.has(r.code)||! /^[A-Z]{4}$/.test(r.code)||r.admissionRoute!=='CUET-PG 2026'||
            (r.code==='MSTT'?r.codeNumber!==null:r.codeNumber===null||numbers.has(r.codeNumber)||
                !Number.isInteger(r.codeNumber)||(r.code==='URDA'?r.codeNumber!==502:r.codeNumber<100||r.codeNumber>299))||
            r.level!==(r.code==='URDA'?'Advanced Diploma of Proficiency':r.code==='PGDT'?'Postgraduate Diploma':'Postgraduate')||
            r.historicalSchedule!==(r.code==='URDA'?'Part-time (2026–27 prospectus)':null)||r.studyMode!==null||
            ![1,2,null].includes(r.durationYears)||![2,4,null].includes(r.durationSemesters)||
            (r.durationYears===null&&r.durationSemesters===null)||!goodDurationSource||
            r.pdfPages.length<1||r.pdfPages.length>2||
            r.pdfPages.length!==new Set([r.tablePage,...(r.durationPage!==null?[r.durationPage]:[])]).size||
            !r.pdfPages.includes(r.tablePage)||(r.durationPage!==null&&!r.pdfPages.includes(r.durationPage))||
            r.cuetPgPaperCodes.length<1||r.cuetPgPaperCodes.length>20||
            new Set(r.cuetPgPaperCodes).size!==r.cuetPgPaperCodes.length||
            r.cuetPgPaperCodes.some(p=>! /^(?:SCQP|HUQP|LAQP|COQP|MTQP)[0-9]{2}$/.test(p)))
            throw Error('Invalid reviewed JNU cohort2 programme identity');
        codes.add(r.code);if(r.codeNumber!==null)numbers.add(r.codeNumber);
    }
    return structuredClone(raw2);
}
const reviewed2=validateJnuPgProgrammeCatalogue2(raw2);
const records=[...reviewed.records,...reviewed2.records];
export const jnuPgCatalogueInfo={
    institution:reviewed.institution,academicCycle:reviewed.academicCycle,reviewedOn:reviewed.reviewedOn,
    prospectusUrl:reviewed.prospectusUrl,admissionsUrl:reviewed.admissionsUrl,total:records.length,
};
const PAGE_SIZE=12;
export function getJnuPgProgrammePage(value:unknown){
    const total=records.length,pageCount=Math.ceil(total/PAGE_SIZE);
    const page=typeof value==='string'&&/^[1-9][0-9]{0,2}$/.test(value)&&Number(value)<=pageCount?Number(value):1;
    const start=(page-1)*PAGE_SIZE;
    return {page,pageCount,total,first:start+1,last:Math.min(start+PAGE_SIZE,total),records:records.slice(start,start+PAGE_SIZE)};
}
export function jnuPgPageHref(page:number){
    return page===1?JNU_PG_PROGRAMME_ROUTE:JNU_PG_PROGRAMME_ROUTE+'?page='+page;
}
