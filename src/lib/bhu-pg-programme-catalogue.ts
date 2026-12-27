import 'server-only';
import { createHash } from 'node:crypto';
import raw from '../../data/verified/bhu-pg-programme-catalogue-2026-27.json';

export const BHU_PG_PROGRAMME_ROUTE='/official-bhu-pg-programmes';
const digest='55854a110d2b72356e2ab6f2ad52444cf43b44037ee5d18843060ef39692c085';
const pdf='https://storage.bhu.ac.in/strapi-media/uploads/PG_Bulletin_2026_Final_compressed_51f86ccb53.pdf';
const admission='https://admission.bhu.ac.in/';
type Snapshot=typeof raw;
export function validateBhuPgProgrammeCatalogue(input:unknown):Snapshot {
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest)throw Error('Reviewed BHU programme snapshot differs');
    if(raw.prospectusUrl!==pdf||raw.admissionsUrl!==admission||raw.academicCycle!=='2026-27'||raw.records.length!==33)
        throw Error('Reviewed source context differs');
    const codes=new Set<string>();
    for(const r of raw.records){
        if(codes.has(r.code)||!/^PG[0-9]{4}S?$/.test(r.code)||r.level!=='Postgraduate'||r.studyMode!==null||
            !['General Program','Special Program','Professional Program'].includes(r.programmeType)||
            r.durationYears!==(r.code==='PG0491'?3:2)||r.durationSemesters!==r.durationYears*2||
            r.cuetPgPaperCodes.length<1||new Set(r.cuetPgPaperCodes).size!==r.cuetPgPaperCodes.length||
            r.cuetPgPaperCodes.some(p=>! /^(?:SCQP|HUQP|LAQP|COQP)[0-9]{2}$/.test(p))||
            r.pdfPages.length<1||r.pdfPages.length>2||new Set(r.pdfPages).size!==r.pdfPages.length||
            r.pdfPages.some(p=>r.section.startsWith('3.5.')?p<40||p>50:r.section.startsWith('5.1.')?p<55||p>62:true))
            throw Error('Invalid reviewed BHU programme identity');
        codes.add(r.code);
    }
    return structuredClone(raw);
}
const reviewed=validateBhuPgProgrammeCatalogue(raw);
export const bhuPgCatalogueInfo={
    institution:reviewed.institution,academicCycle:reviewed.academicCycle,reviewedOn:reviewed.reviewedOn,
    prospectusUrl:reviewed.prospectusUrl,admissionsUrl:reviewed.admissionsUrl,total:reviewed.records.length,
};
const PAGE_SIZE=12;
export function getBhuPgProgrammePage(value:unknown){
    const total=reviewed.records.length,pageCount=Math.ceil(total/PAGE_SIZE);
    const page=typeof value==='string'&&/^[1-9][0-9]{0,2}$/.test(value)&&Number(value)<=pageCount?Number(value):1;
    const start=(page-1)*PAGE_SIZE;
    return {page,pageCount,total,first:start+1,last:Math.min(start+PAGE_SIZE,total),records:reviewed.records.slice(start,start+PAGE_SIZE)};
}
export function bhuPgPageHref(page:number){
    return page===1?BHU_PG_PROGRAMME_ROUTE:BHU_PG_PROGRAMME_ROUTE+'?page='+page;
}
