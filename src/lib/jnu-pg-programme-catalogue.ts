import 'server-only';
import {createHash} from 'node:crypto';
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
export const jnuPgCatalogueInfo={
    institution:reviewed.institution,academicCycle:reviewed.academicCycle,reviewedOn:reviewed.reviewedOn,
    prospectusUrl:reviewed.prospectusUrl,admissionsUrl:reviewed.admissionsUrl,total:reviewed.records.length,
};
const PAGE_SIZE=12;
export function getJnuPgProgrammePage(value:unknown){
    const total=reviewed.records.length,pageCount=Math.ceil(total/PAGE_SIZE);
    const page=typeof value==='string'&&/^[1-9][0-9]{0,2}$/.test(value)&&Number(value)<=pageCount?Number(value):1;
    const start=(page-1)*PAGE_SIZE;
    return {page,pageCount,total,first:start+1,last:Math.min(start+PAGE_SIZE,total),records:reviewed.records.slice(start,start+PAGE_SIZE)};
}
export function jnuPgPageHref(page:number){
    return page===1?JNU_PG_PROGRAMME_ROUTE:JNU_PG_PROGRAMME_ROUTE+'?page='+page;
}
