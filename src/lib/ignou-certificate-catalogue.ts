import 'server-only';
import { createHash } from 'node:crypto';
import raw from '../../data/verified/ignou-certificate-catalogue-january-2027.json';
import prior from '../../data/verified/institution-prospectus-programmes-2026-27.json';

export const IGNOU_CERTIFICATE_ROUTE='/official-distance-programme-prospectus/ignou-certificates';
const digest='a47a4f38c22e28e778b68e2591237ef80b3fc4798d4ed14b2d05ba03bf4ab819';
const pdf='https://www.ignou.ac.in/viewFile/services/common_prospectus/Common-Prospectus-January-2027-V-L-1-1.pdf';
const odl='https://www.ignou.ac.in/schools/ODL/programmes/0';
type Snapshot=typeof raw;
export function validateIgnouCertificateCatalogue(input:unknown):Snapshot {
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest)throw Error('Reviewed IGNOU certificate snapshot differs');
    const priorIgnou=prior.institutions.find(g=>g.identity.sourceId==='issuer-ignou-new-delhi');
    if(!priorIgnou||raw.prospectusUrl!==pdf||raw.odlCatalogueUrl!==odl||raw.prospectusSha256!==priorIgnou.prospectusSha256||raw.records.length!==32)
        throw Error('Reviewed source context differs');
    const codes=new Set(priorIgnou.programmes.map(p=>p.code));
    const serials=new Set<number>();
    for(const row of raw.records){
        const expectedPage=row.sourceSerial>=238&&row.sourceSerial<=253?64:row.sourceSerial>=254&&row.sourceSerial<=268?65:row.sourceSerial>=269&&row.sourceSerial<=283?66:null;
        if(!expectedPage||row.pdfPage!==expectedPage||codes.has(row.code)||serials.has(row.sourceSerial)||
            !/^[A-Z0-9_]{2,20}$/.test(row.code)||!row.odlListedTitle.endsWith('('+row.code+')')||
            row.studyMode!=='ODL'||row.minimumMonths!==6||row.maximumMonths!==24||
            !['Certificate','Advanced certificate'].includes(row.award))
            throw Error('Invalid or duplicate reviewed IGNOU certificate identity');
        codes.add(row.code);serials.add(row.sourceSerial);
    }
    return structuredClone(raw);
}
const reviewed=validateIgnouCertificateCatalogue(raw);
export const ignouCertificateCatalogueInfo={
    institution:reviewed.institution,academicCycle:reviewed.academicCycle,reviewedOn:reviewed.reviewedOn,
    prospectusUrl:reviewed.prospectusUrl,odlCatalogueUrl:reviewed.odlCatalogueUrl,
    total:reviewed.records.length,
};
const PAGE_SIZE=12;
export function getIgnouCertificatePage(value:unknown){
    const total=reviewed.records.length,pageCount=Math.ceil(total/PAGE_SIZE);
    const page=typeof value==='string'&&/^[1-9][0-9]{0,2}$/.test(value)&&Number(value)<=pageCount?Number(value):1;
    const start=(page-1)*PAGE_SIZE;
    return {page,pageCount,total,first:start+1,last:Math.min(start+PAGE_SIZE,total),records:reviewed.records.slice(start,start+PAGE_SIZE)};
}
export function ignouCertificatePageHref(page:number){
    return page===1?IGNOU_CERTIFICATE_ROUTE:IGNOU_CERTIFICATE_ROUTE+'?page='+page;
}
