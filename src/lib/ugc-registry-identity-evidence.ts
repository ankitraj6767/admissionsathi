import 'server-only';
import {createHash} from 'node:crypto';
import {UGC_REGISTRY_SOURCE, getUgcRegistrySourceRecord, safeUgcListedWebsite, type UgcRegistryRecord} from '@/lib/ugc-registry-data';
import eight from '../../data/verified/ugc-additional-eight-source-readiness-r80.json';
import ten from '../../data/verified/ugc-additional-ten-source-readiness-r81.json';
import twelve from '../../data/verified/ugc-additional-twelve-source-readiness-r83.json';

const sha=(s:string)=>createHash('sha256').update(s).digest('hex');
const digest=(x:unknown)=>sha(JSON.stringify(x,null,2)+'\n');
const registryPin='3561975c306ebe5e56583e8744233f49db35d415326b306aff40a72a8231876f';
const cohorts=[
    {report:eight,pin:'36121182417e0214965a86eda6efc747851fa5c91cd37c719cb3ce7ef223e1c3',count:8},
    {report:ten,pin:'0f403ab7431c052fa3da70ddae07e7e324b0eedaebcb5c4022d05f608e1bfd96',count:10},
    {report:twelve,pin:'d88d7219431a12d3d8674ffe748d36a3d25c77a004282c11d18e98ad77b362d9',count:12},
] as const;
const host=(url:URL)=>url.hostname.replace(/^www\./,'');
function issuerLink(value:string,website:string){
    try {
        const u=new URL(value),domain=host(new URL(website)),actual=host(u);
        if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||(u.hash&&!/^#page=[1-9]\d*$/.test(u.hash))||!(actual===domain||actual.endsWith('.'+domain)))return null;
        return u.href;
    }catch{return null;}
}
type Candidate=(typeof cohorts)[number]['report']['candidates'][number];
type Review=Readonly<{candidate:Candidate;reviewedOn:string}>;
const reviews=(()=>{
    const map=new Map<string,Review>();
    if(digest(UGC_REGISTRY_SOURCE)!==registryPin)return map;
    for(const {report,pin,count} of cohorts){
        if(digest(report)!==pin||report.registryManifestSha256!==registryPin||report.registrySnapshot!==UGC_REGISTRY_SOURCE.retrievedOn||report.candidates.length!==count||report.completeCanonicalDrafts!==0||report.liveComparisonIncluded||!report.noImportOrPublication)return new Map<string,Review>();
        for(const candidate of report.candidates){
            if(map.has(candidate.sourceId))return new Map<string,Review>();
            const part=UGC_REGISTRY_SOURCE.parts.find(p=>p.file===candidate.registryFile&&p.kind==='universities');
            if(part?.sha256!==candidate.registryFileSha256)return new Map<string,Review>();
            map.set(candidate.sourceId,{candidate,reviewedOn:report.reviewedOn});
        }
    }
    return map;
})();

/** One fixed source record only; no live profile, alias or database lookup. */
export function getUgcRegistryIdentityEvidence(row:Readonly<UgcRegistryRecord>,retrievedOn:unknown){
    if(row.kind!=='university'||retrievedOn!==UGC_REGISTRY_SOURCE.retrievedOn)return null;
    const review=reviews.get(row.sourceId);
    if(!review)return null;
    const {candidate:c,reviewedOn}=review;
    const source=getUgcRegistrySourceRecord('university',row.sourceId);
    if(!source||source.kind!=='university'||source.sourceRow!==row.sourceRow||source.sourceId!==row.sourceId||row.sourceId!=='ugc-university-'+row.sourceRow)return null;
    const rowHash=sha(JSON.stringify([row.sourceRow,row.name,row.address,row.pincode,row.state,row.status,row.universityType,row.websiteListed]));
    const sourceHash=sha(JSON.stringify([source.sourceRow,source.name,source.address,source.pincode,source.state,source.status,source.universityType,source.websiteListed]));
    if(rowHash!==c.sourceRowSha256||sourceHash!==c.sourceRowSha256||row.name!==c.registryName||row.state!==c.state||row.pincode!==c.listedPostalPin||row.universityType!==c.registryType||row.websiteListed!==c.registryListedWebsite)return null;
    const website=safeUgcListedWebsite(row.websiteListed);
    if(!website||website!==c.officialWebsite)return null;
    const location=issuerLink(c.issuerLocationEvidenceUrl,website),type=issuerLink(c.issuerTypeEvidenceUrl,website);
    if(!location||!type||!/^\d{6}$/.test(c.listedPostalPin)||!['State','Private'].includes(c.registryType)||!['Government','Private'].includes(c.ownershipSourceMapping))return null;
    return {reviewedOn,name:c.issuerReviewedName,legalType:c.registryType==='State'?'State university (government)':'State private university',postalLocality:c.postalCity,state:c.state,pin:c.listedPostalPin,website,location,type};
}
