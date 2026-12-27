import 'server-only';
import {createHash} from 'node:crypto';
import raw from '../../data/verified/general-zero-link-programme-reference-r74.json';
import raw2 from '../../data/verified/general-zero-link-programme-reference-r75.json';
import raw3 from '../../data/verified/general-zero-link-programme-reference-r76.json';
import raw4 from '../../data/verified/general-zero-link-programme-reference-r77.json';
import raw5 from '../../data/verified/general-zero-link-programme-reference-r78.json';
import raw6 from '../../data/verified/general-zero-link-programme-reference-r79.json';
import ranked2 from '../../data/verified/nirf-2025-cohort-2.json';
import ranked5 from '../../data/verified/nirf-2025-cohort-5.json';
import ranked from '../../data/verified/nirf-2025-cohort-3.json';
import nongovernment from '../../data/verified/official-nongovernment-institution-identities-1.json';
import {matchesReviewedInstitutionIdentity,rankedSourceMarker} from './reviewed-institution-identity';

const digest='b7362b134c222c567facad30993c62843d4de48c611e7a0d83494b37782d1fce';
const digest2='82b8e17ef3bd1087cd62331163f7df024265c23662333e7aed372d735b4317e5';
const digest3='28e1f5e4a30da8ef48adb34fc45777b04786c07d061f496138d1ec7385924370';
const digest4='333bcb03c758442bffda558a9f21db4ead16529a47497669a17d08e7922895bc';
type Snapshot4=typeof raw4;
const digest5='4d4176c10378b4ebe64730af89ba2f2c616cdeba3d967569d7136a3b14b13a22';
type Snapshot5=typeof raw5;
const digest6='f989b2d89f081c2d802d1a2490c0b4741344df0018ef4a73e70c64e1488bc6be';
type Snapshot6=typeof raw6;
type Snapshot=typeof raw;
type Snapshot2=typeof raw2;
type Snapshot3=typeof raw3;
type College={_id?:unknown;slug?:unknown;name:string;cityName?:string|null;stateName?:string|null;ownership?:string|null;status?:string;isDeleted?:boolean;contact?:{website?:string|null}|null;dataSourceNote?:string|null};
const sourcePart=(u:string)=>new URL(u).hostname.replace(/^www\./,'');
export function assertIssuerSource(url:string,website:string){
    const u=new URL(url),domain=sourcePart(website),host=sourcePart(url);
    const exactKashmirPdf = website==='https://www.skuastkashmir.ac.in/' && url==='https://skuastkashmir.ac.in/frmDownloadPdf.aspx?FN=admission_brochure_uet2024.pdf#page=26' && u.hostname==='skuastkashmir.ac.in';
    const kashmirPdfEndpoint=host==='skuastkashmir.ac.in'&&u.pathname==='/frmDownloadPdf.aspx';
    const exactAttingalTable=website==='https://gcatl.ac.in/'&&url==='https://gcatl.ac.in/?page_id=204'&&u.hostname==='gcatl.ac.in';
    const exactKazirangaMigrationSource=website==='https://www.kazirangauniversity.in/'&&url==='https://www.kzu.ac.in/school/set'&&u.hostname==='www.kzu.ac.in';
    if(u.protocol!=='https:'||u.username||u.password||u.port||((u.search||kashmirPdfEndpoint)&&!exactKashmirPdf&&!exactAttingalTable)||(u.hash&&!/^#page=[1-9][0-9]*$/.test(u.hash))||(host!==domain&&!host.endsWith('.'+domain)&&!exactKazirangaMigrationSource))throw Error('Invalid issuer reference');
}
export function validateGeneralZeroLinkProgrammeReference(input:unknown):Snapshot{
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest)throw Error('Reviewed general programme snapshot differs');
    const ids=new Set<string>(),slugs=new Set<string>();
    for(const {identity:i,profileSlug,publicEvidence:e,programmes} of raw.institutions){
        const identities=[...ranked.institutions,...nongovernment.institutions].filter(x=>x.sourceId===i.sourceId);
        if(identities.length!==1||!Object.entries(i).every(([k,v])=>identities[0][k as keyof typeof identities[0]]===v)||ids.has(i.sourceId)||slugs.has(profileSlug))throw Error('Reviewed institution identity differs');
        ids.add(i.sourceId);slugs.add(profileSlug);
        const marker='rankingSource' in i&&i.rankingSource?rankedSourceMarker(i.sourceId,i.rankingSource):'Official institution identity ('+i.sourceId+'): '+i.governmentSource+'. Campus: '+i.locationSource+'. Rank and other metrics not verified.';
        if(e.sourceNote!==marker||e.publishedProgrammeCount!==0||e.coursesUrl!=='https://admissionsathi-sepia.vercel.app/colleges/'+profileSlug+'/courses')throw Error('Public profile reference differs');
        const titles=new Set<string>();
        for(const p of programmes){
            if(titles.has(p.title)||!p.sources.length)throw Error('Duplicate or absent programme source');
            titles.add(p.title);
            for(const s of p.sources)assertIssuerSource(s.url,i.website);
        }
    }
    return structuredClone(raw);
}
export function validateGeneralZeroLinkProgrammeReference2(input:unknown):Snapshot2{
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest2)throw Error('Reviewed general programme snapshot cohort 2 differs');
    const ids=new Set(raw.institutions.map(g=>g.identity.sourceId));
    const slugs=new Set(raw.institutions.map(g=>g.profileSlug));
    for(const {identity:i,profileSlug,publicEvidence:e,programmes} of raw2.institutions){
        const identities=ranked5.institutions.filter(x=>x.sourceId===i.sourceId);
        if(identities.length!==1||!Object.entries(i).every(([k,v])=>identities[0][k as keyof typeof identities[0]]===v)||ids.has(i.sourceId)||slugs.has(profileSlug))throw Error('Reviewed cohort 2 institution identity differs');
        ids.add(i.sourceId);slugs.add(profileSlug);
        if(e.sourceNote!==rankedSourceMarker(i.sourceId,i.rankingSource)||e.publishedProgrammeCount!==0||e.coursesUrl!=='https://admissionsathi-sepia.vercel.app/colleges/'+profileSlug+'/courses')throw Error('Public cohort 2 profile reference differs');
        const titles=new Set<string>();
        for(const p of programmes){
            if(titles.has(p.title)||!p.sources.length)throw Error('Duplicate or absent programme source');
            titles.add(p.title);
            for(const s of p.sources)assertIssuerSource(s.url,i.website);
        }
    }
    return structuredClone(raw2);
}
export function validateGeneralZeroLinkProgrammeReference3(input:unknown):Snapshot3{
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest3)throw Error('Reviewed general programme snapshot cohort 3 differs');
    const ids=new Set([...raw.institutions,...raw2.institutions].map(g=>g.identity.sourceId));
    const slugs=new Set([...raw.institutions,...raw2.institutions].map(g=>g.profileSlug));
    for(const {identity:i,profileSlug,publicEvidence:e,programmes} of raw3.institutions){
        const identities=[...ranked2.institutions,...ranked5.institutions].filter(x=>x.sourceId===i.sourceId);
        if(identities.length!==1||!Object.entries(i).every(([k,v])=>identities[0][k as keyof typeof identities[0]]===v)||ids.has(i.sourceId)||slugs.has(profileSlug))throw Error('Reviewed cohort 3 institution identity differs');
        ids.add(i.sourceId);slugs.add(profileSlug);
        if(e.sourceNote!==rankedSourceMarker(i.sourceId,i.rankingSource)||e.publishedProgrammeCount!==0||e.coursesUrl!=='https://admissionsathi-sepia.vercel.app/colleges/'+profileSlug+'/courses')throw Error('Public cohort 3 profile reference differs');
        const titles=new Set<string>();
        for(const p of programmes){
            if(titles.has(p.title)||!p.sources.length)throw Error('Duplicate or absent programme source');
            titles.add(p.title);
            for(const s of p.sources)assertIssuerSource(s.url,i.website);
        }
    }
    return structuredClone(raw3);
}
export function validateGeneralZeroLinkProgrammeReference4(input:unknown):Snapshot4{
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest4)throw Error('Reviewed general programme snapshot cohort 4 differs');
    const ids=new Set([...raw.institutions,...raw2.institutions,...raw3.institutions].map(g=>g.identity.sourceId));
    const slugs=new Set([...raw.institutions,...raw2.institutions,...raw3.institutions].map(g=>g.profileSlug));
    for(const {identity:i,profileSlug,publicEvidence:e,programmes} of raw4.institutions){
        const identities=[...ranked2.institutions,...ranked5.institutions].filter(x=>x.sourceId===i.sourceId);
        if(identities.length!==1||!Object.entries(i).every(([k,v])=>identities[0][k as keyof typeof identities[0]]===v)||ids.has(i.sourceId)||slugs.has(profileSlug))throw Error('Reviewed cohort 4 institution identity differs');
        ids.add(i.sourceId);slugs.add(profileSlug);
        if(e.sourceNote!==rankedSourceMarker(i.sourceId,i.rankingSource)||e.publishedProgrammeCount!==0||e.coursesUrl!=='https://admissionsathi-sepia.vercel.app/colleges/'+profileSlug+'/courses')throw Error('Public cohort 4 profile reference differs');
        const titles=new Set<string>();
        for(const p of programmes){
            if(titles.has(p.title)||!p.sources.length)throw Error('Duplicate or absent programme source');
            titles.add(p.title);
            for(const s of p.sources)assertIssuerSource(s.url,i.website);
        }
    }
    return structuredClone(raw4);
}
export function validateGeneralZeroLinkProgrammeReference5(input:unknown):Snapshot5{
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest5)throw Error('Reviewed general programme snapshot cohort 5 differs');
    const ids=new Set([...raw.institutions,...raw2.institutions,...raw3.institutions,...raw4.institutions].map(g=>g.identity.sourceId));
    const slugs=new Set([...raw.institutions,...raw2.institutions,...raw3.institutions,...raw4.institutions].map(g=>g.profileSlug));
    for(const {identity:i,profileSlug,publicEvidence:e,programmes} of raw5.institutions){
        const identities=[...ranked2.institutions,...ranked.institutions,...ranked5.institutions].filter(x=>x.sourceId===i.sourceId);
        if(identities.length!==1||!Object.entries(i).every(([k,v])=>identities[0][k as keyof typeof identities[0]]===v)||ids.has(i.sourceId)||slugs.has(profileSlug))throw Error('Reviewed cohort 5 institution identity differs');
        ids.add(i.sourceId);slugs.add(profileSlug);
        if(e.sourceNote!==rankedSourceMarker(i.sourceId,i.rankingSource)||e.publishedProgrammeCount!==0||e.coursesUrl!=='https://admissionsathi-sepia.vercel.app/colleges/'+profileSlug+'/courses')throw Error('Public cohort 5 profile reference differs');
        const titles=new Set<string>();
        for(const p of programmes){
            if(titles.has(p.title)||!p.sources.length)throw Error('Duplicate or absent programme source');
            titles.add(p.title);
            for(const s of p.sources)assertIssuerSource(s.url,i.website);
        }
    }
    return structuredClone(raw5);
}
export function validateGeneralZeroLinkProgrammeReference6(input:unknown):Snapshot6{
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest6)throw Error('Reviewed general programme snapshot cohort 6 differs');
    const ids=new Set([...raw.institutions,...raw2.institutions,...raw3.institutions,...raw4.institutions,...raw5.institutions].map(g=>g.identity.sourceId));
    const slugs=new Set([...raw.institutions,...raw2.institutions,...raw3.institutions,...raw4.institutions,...raw5.institutions].map(g=>g.profileSlug));
    for(const {identity:i,profileSlug,publicEvidence:e,programmes} of raw6.institutions){
        const identities=[...ranked.institutions,...ranked5.institutions,...nongovernment.institutions].filter(x=>x.sourceId===i.sourceId);
        if(identities.length!==1||!Object.entries(i).every(([k,v])=>identities[0][k as keyof typeof identities[0]]===v)||ids.has(i.sourceId)||slugs.has(profileSlug))throw Error('Reviewed cohort 6 institution identity differs');
        ids.add(i.sourceId);slugs.add(profileSlug);
        const marker='rankingSource' in i&&i.rankingSource?rankedSourceMarker(i.sourceId,i.rankingSource):'Official institution identity ('+i.sourceId+'): '+i.governmentSource+'. Campus: '+i.locationSource+'. Rank and other metrics not verified.';
        if(e.sourceNote!==marker||e.publishedProgrammeCount!==0||e.coursesUrl!=='https://admissionsathi-sepia.vercel.app/colleges/'+profileSlug+'/courses')throw Error('Public cohort 6 profile reference differs');
        const titles=new Set<string>();
        for(const p of programmes){
            if(titles.has(p.title)||!p.sources.length)throw Error('Duplicate or absent programme source');
            titles.add(p.title);
            for(const s of p.sources)assertIssuerSource(s.url,i.website);
        }
    }
    return structuredClone(raw6);
}
let reviewed:Snapshot|null=null;
try{reviewed=validateGeneralZeroLinkProgrammeReference(raw);}catch{/* fail closed */}
let reviewed2:Snapshot2|null=null;
try{reviewed2=validateGeneralZeroLinkProgrammeReference2(raw2);}catch{/* fail closed */}
let reviewed3:Snapshot3|null=null;
try{reviewed3=validateGeneralZeroLinkProgrammeReference3(raw3);}catch{/* fail closed */}
let reviewed4:Snapshot4|null=null;
try{reviewed4=validateGeneralZeroLinkProgrammeReference4(raw4);}catch{/* fail closed */}
let reviewed5:Snapshot5|null=null;
try{reviewed5=validateGeneralZeroLinkProgrammeReference5(raw5);}catch{/* fail closed */}
let reviewed6:Snapshot6|null=null;
try{reviewed6=validateGeneralZeroLinkProgrammeReference6(raw6);}catch{/* fail closed */}
/** Only the exact published profile with a known zero published programme count;
 * not a claim that all-status stored relations are absent. No additional read. */
export function matchGeneralZeroLinkProgrammeReference(college:College,activeProgrammeCount:number|null){
    if(activeProgrammeCount!==0||!college._id||college.status!=='published'||college.isDeleted!==false)return null;
    const matches=[...(reviewed?.institutions??[]),...(reviewed2?.institutions??[]),...(reviewed3?.institutions??[]),...(reviewed4?.institutions??[]),...(reviewed5?.institutions??[]),...(reviewed6?.institutions??[])].filter(({identity:i,profileSlug,publicEvidence:e})=>college.slug===profileSlug&&matchesReviewedInstitutionIdentity(college,i,e.sourceNote)&&
        ('rankingSource' in i&&i.rankingSource?true:college.dataSourceNote===e.sourceNote));
    return matches.length===1?matches[0]:null;
}
