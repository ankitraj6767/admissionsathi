import 'server-only';
import { createHash } from 'node:crypto';
import raw from '../../data/verified/ignou-pg-diploma-catalogue-january-2027.json';
import certificates from '../../data/verified/ignou-certificate-catalogue-january-2027.json';
import prior from '../../data/verified/institution-prospectus-programmes-2026-27.json';

export const IGNOU_PG_DIPLOMA_ROUTE='/official-distance-programme-prospectus/ignou-pg-diplomas';
const digest='55d6ab6e979a772a5c4bf79b4655ccc8d843fd7bc584178d1b69305c9ce5957a';
const pdf='https://www.ignou.ac.in/viewFile/services/common_prospectus/Common-Prospectus-January-2027-V-L-1-1.pdf';
const odl='https://www.ignou.ac.in/schools/ODL/programmes/0';
type Snapshot=typeof raw;
export function validateIgnouPgDiplomaCatalogue(input:unknown):Snapshot {
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest)throw Error('Reviewed IGNOU postgraduate diploma snapshot differs');
    const priorIgnou=prior.institutions.find(g=>g.identity.sourceId==='issuer-ignou-new-delhi');
    if(!priorIgnou||raw.prospectusUrl!==pdf||raw.odlCatalogueUrl!==odl||raw.prospectusSha256!==priorIgnou.prospectusSha256||raw.records.length!==39||raw.odlCatalogueHtmlSha256!==certificates.odlCatalogueHtmlSha256)
        throw Error('Reviewed source context differs');
    const codes=new Set([...priorIgnou.programmes.map(p=>p.code),...certificates.records.map(p=>p.code)]);
    const serials=new Set<number>();
    for(const row of raw.records){
        const expectedPage=row.sourceSerial>=136&&row.sourceSerial<=146?55:row.sourceSerial>=147&&row.sourceSerial<=156?56:row.sourceSerial>=157&&row.sourceSerial<=169?57:row.sourceSerial>=170&&row.sourceSerial<=184?58:row.sourceSerial>=185&&row.sourceSerial<=193?59:null;
        const expectedPages=row.code==='PGDCA_NEW'?[58,59]:[expectedPage];
        if(!expectedPage||JSON.stringify(row.pdfPages)!==JSON.stringify(expectedPages)||codes.has(row.code)||serials.has(row.sourceSerial)||
            !/^[A-Z0-9_]{2,20}$/.test(row.code)||!row.odlListedTitle.endsWith('('+row.code+')')||
            row.studyMode!=='ODL'||row.minimumMonths!==12||row.maximumMonths!==36||
            row.award!=='Postgraduate diploma'||row.code==='PGDCCC')
            throw Error('Invalid or duplicate reviewed IGNOU postgraduate diploma identity');
        codes.add(row.code);serials.add(row.sourceSerial);
    }
    return structuredClone(raw);
}
const reviewed=validateIgnouPgDiplomaCatalogue(raw);
export const ignouPgDiplomaCatalogueInfo={
    institution:reviewed.institution,academicCycle:reviewed.academicCycle,reviewedOn:reviewed.reviewedOn,
    prospectusUrl:reviewed.prospectusUrl,odlCatalogueUrl:reviewed.odlCatalogueUrl,
    total:reviewed.records.length,
};
const PAGE_SIZE=12;
export function getIgnouPgDiplomaPage(value:unknown){
    const total=reviewed.records.length,pageCount=Math.ceil(total/PAGE_SIZE);
    const page=typeof value==='string'&&/^[1-9][0-9]{0,2}$/.test(value)&&Number(value)<=pageCount?Number(value):1;
    const start=(page-1)*PAGE_SIZE;
    return {page,pageCount,total,first:start+1,last:Math.min(start+PAGE_SIZE,total),records:reviewed.records.slice(start,start+PAGE_SIZE)};
}
export function ignouPgDiplomaPageHref(page:number){
    return page===1?IGNOU_PG_DIPLOMA_ROUTE:IGNOU_PG_DIPLOMA_ROUTE+'?page='+page;
}
