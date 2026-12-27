import 'server-only';
import { createHash } from 'node:crypto';
import raw4 from '../../data/verified/bhu-pg-programme-catalogue-cohort4-2026-27.json';
import raw3 from '../../data/verified/bhu-pg-programme-catalogue-cohort3-2026-27.json';
import raw2 from '../../data/verified/bhu-pg-programme-catalogue-cohort2-2026-27.json';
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
const digest2='1d6d4679528a43909ee755d233084aacbc31bfa1f60aabb910178c0b2e461a69';
function inReviewedPageScope(section:string,p:number){
    if(section.startsWith('5.2.'))return p>=75&&p<=76;
    if(section.startsWith('5.3.'))return p>=78&&p<=79;
    if(section.startsWith('7.'))return p>=91&&p<=97;
    if(section.startsWith('9.'))return p>=109&&p<=117;
    if(section.startsWith('10.'))return p>=119&&p<=122;
    return false;
}
export function validateBhuPgProgrammeCatalogue2(input:unknown):typeof raw2 {
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest2)
        throw Error('Reviewed BHU programme cohort2 differs');
    if(raw2.prospectusUrl!==pdf||raw2.admissionsUrl!==admission||raw2.academicCycle!==reviewed.academicCycle||
        raw2.institution!==reviewed.institution||raw2.prospectusSha256!==reviewed.prospectusSha256||raw2.records.length!==33)
        throw Error('Reviewed cohort2 source context differs');
    const codes=new Set(reviewed.records.map(r=>r.code));
    for(const r of raw2.records){
        if(codes.has(r.code)||!/^PG(?:[0-9]{4}|A[0-9]{3})S?$/.test(r.code)||r.level!=='Postgraduate'||r.studyMode!==null||
            !['General Program','Special Program','Professional Program'].includes(r.programmeType)||
            r.durationYears!==2||r.durationSemesters!==4||
            r.cuetPgPaperCodes.length<1||new Set(r.cuetPgPaperCodes).size!==r.cuetPgPaperCodes.length||
            r.cuetPgPaperCodes.some(p=>! /^(?:HUQP|COQP)[0-9]{2}$/.test(p))||
            r.pdfPages.length<1||r.pdfPages.length>2||new Set(r.pdfPages).size!==r.pdfPages.length||
            r.pdfPages.some(p=>!inReviewedPageScope(r.section,p)))
            throw Error('Invalid reviewed BHU cohort2 programme identity');
        codes.add(r.code);
    }
    return structuredClone(raw2);
}
const reviewed2=validateBhuPgProgrammeCatalogue2(raw2);
const digest3='4927c158b0e799062c915382a405f55475534d2d654f5da35ebd987585098b3b';
function inCohort3PageScope(section:string,p:number){
    if(section.startsWith('3.1'))return p>=26&&p<=31;
    if(section==='3.2.1')return p===33;
    if(section==='3.2.2')return p===34;
    if(section==='3.3.1')return p===36;
    if(section==='3.4')return p===38;
    if(section==='4')return p===52;
    if(/^5\.1\.(?:1[2-9]|2[0-3])$/.test(section))return p>=63&&p<=73;
    return false;
}
export function validateBhuPgProgrammeCatalogue3(input:unknown):typeof raw3 {
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest3)
        throw Error('Reviewed BHU programme cohort3 differs');
    if(raw3.prospectusUrl!==pdf||raw3.admissionsUrl!==admission||raw3.academicCycle!==reviewed.academicCycle||
        raw3.institution!==reviewed.institution||raw3.prospectusSha256!==reviewed.prospectusSha256||raw3.records.length!==30)
        throw Error('Reviewed cohort3 source context differs');
    const codes=new Set([...reviewed.records,...reviewed2.records].map(r=>r.code));
    for(const r of raw3.records){
        if(codes.has(r.code)||!/^PG[0-9]{4}S?$/.test(r.code)||r.level!=='Postgraduate'||r.studyMode!==null||
            !['General Program','General /Special Program','Special Program','Professional Program','Special Fee Program','Vocational Program'].includes(r.programmeType)||
            r.durationYears!==2||r.durationSemesters!==4||
            r.cuetPgPaperCodes.length<1||new Set(r.cuetPgPaperCodes).size!==r.cuetPgPaperCodes.length||
            r.cuetPgPaperCodes.some(p=>! /^(?:SCQP|HUQP|LAQP|COQP|MTQP|ACQP)[0-9]{2}$/.test(p))||
            r.pdfPages.length<1||r.pdfPages.length>2||new Set(r.pdfPages).size!==r.pdfPages.length||
            r.pdfPages.some(p=>!inCohort3PageScope(r.section,p)))
            throw Error('Invalid reviewed BHU cohort3 programme identity');
        codes.add(r.code);
    }
    return structuredClone(raw3);
}
const reviewed3=validateBhuPgProgrammeCatalogue3(raw3);
const digest4='4b3c8a45ecb892b9b4ae2ce563c7cf96f1af4e0b8eb12d6d380e540313b7ba5a';
const acharyaPages:Record<string,readonly number[]>={'8.1':[99],'8.2':[100],'8.3':[101],'8.4':[102],'8.5':[102,103],'8.6':[103,104,105,106],'8.7':[106,107],'8.8':[107]};
export function validateBhuPgProgrammeCatalogue4(input:unknown):typeof raw4 {
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest4)
        throw Error('Reviewed BHU programme cohort4 differs');
    if(raw4.prospectusUrl!==pdf||raw4.admissionsUrl!==admission||raw4.academicCycle!==reviewed.academicCycle||
        raw4.institution!==reviewed.institution||raw4.prospectusSha256!==reviewed.prospectusSha256||raw4.records.length!==19)
        throw Error('Reviewed cohort4 source context differs');
    const codes=new Set([...reviewed.records,...reviewed2.records,...reviewed3.records].map(r=>r.code));
    for(const r of raw4.records){
        if(codes.has(r.code)||!/^PG0(?:28[1-9]|29[0-9]|300)$/.test(r.code)||r.code==='PG0293'||r.level!=='Postgraduate'||r.studyMode!==null||
            !/^(?:ACHARYA|ACHARAYA) IN /.test(r.title)||r.additionalSelection!==null||
            r.programmeType!==(r.code==='PG0300'?'Special Fee Program':'General Program')||
            r.durationYears!==2||r.durationSemesters!==4||r.cuetPgPaperCodes.length!==1||
            (r.code==='PG0300'?r.cuetPgPaperCodes[0]!=='COQP21':!/^ACQP[0-9]{2}$/.test(r.cuetPgPaperCodes[0]))||
            r.pdfPages.length<1||r.pdfPages.length>2||new Set(r.pdfPages).size!==r.pdfPages.length||
            r.pdfPages.some(p=>!acharyaPages[r.section]?.includes(p)))
            throw Error('Invalid reviewed BHU Acharya programme identity');
        codes.add(r.code);
    }
    return structuredClone(raw4);
}
const reviewed4=validateBhuPgProgrammeCatalogue4(raw4);
const records=[...reviewed.records,...reviewed2.records,...reviewed3.records,...reviewed4.records];
export const bhuPgCatalogueInfo={
    institution:reviewed.institution,academicCycle:reviewed.academicCycle,reviewedOn:reviewed.reviewedOn,
    prospectusUrl:reviewed.prospectusUrl,admissionsUrl:reviewed.admissionsUrl,total:records.length,
};
const PAGE_SIZE=12;
export function getBhuPgProgrammePage(value:unknown){
    const total=records.length,pageCount=Math.ceil(total/PAGE_SIZE);
    const page=typeof value==='string'&&/^[1-9][0-9]{0,2}$/.test(value)&&Number(value)<=pageCount?Number(value):1;
    const start=(page-1)*PAGE_SIZE;
    return {page,pageCount,total,first:start+1,last:Math.min(start+PAGE_SIZE,total),records:records.slice(start,start+PAGE_SIZE)};
}
export function bhuPgPageHref(page:number){
    return page===1?BHU_PG_PROGRAMME_ROUTE:BHU_PG_PROGRAMME_ROUTE+'?page='+page;
}
