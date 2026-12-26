/* eslint-disable no-console */
// Deliberately preview-only: no MongoClient, connection, insertion or --apply.
import {BSON,ObjectId} from 'mongodb';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import manifest from '../data/verified/official-exam-resource-catalogue.json';
import {validateOfficialResourceCatalogue,officialResourceMetadata,type OfficialResourceEntry} from '../src/lib/official-resource-reference';
type Row={_id?:unknown;slug?:unknown;title?:unknown;externalUrl?:unknown;fileUrl?:unknown;videoUrl?:unknown;officialReference?:{sourceId?:unknown}|null;type?:unknown;status?:unknown;isDeleted?:unknown};
type ExamRow={_id?:unknown;slug?:unknown;shortName?:unknown;examYear?:unknown;status?:unknown;isDeleted?:unknown};
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const ejson=(x:unknown)=>BSON.EJSON.stringify(x,{relaxed:false});
const normal=(v:unknown)=>typeof v==='string'?v.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim():'';
function canonicalUrl(v:unknown){
    if(typeof v!=='string')return '';
    try{const u=new URL(v);return ['http:','https:'].includes(u.protocol)?u.hostname.toLowerCase().replace(/^www\./,'')+u.pathname.replace(/\/$/,'')+u.search:'';}catch{return '';}
}
const identityId=(r:OfficialResourceEntry)=>new ObjectId(hash('official-exam-resource-reference|'+r.sourceId).slice(0,24));
export function fieldsForOfficialResource(r:OfficialResourceEntry){
    // Not an executable write plan: future schema and access UI approval are prerequisites.
    return {_id:identityId(r),title:r.title,slug:r.slug,type:r.type,description:r.description,
        externalUrl:r.externalUrl,relatedExamName:r.relatedExamName,
        ...(r.yearFrom===r.yearTo?{year:r.yearTo}:{}),
        officialReference:officialResourceMetadata(r),isFree:null,requiresLogin:null,
        status:'draft',isDeleted:false,isFeatured:false,viewCount:0,downloadCount:0};
}
function collision(r:OfficialResourceEntry,row:Row){
    return String(row._id)===String(identityId(r))||row.slug===r.slug||row.officialReference?.sourceId===r.sourceId
        ||normal(row.title)===normal(r.title)||[row.externalUrl,row.fileUrl,row.videoUrl].some(url=>canonicalUrl(url)===canonicalUrl(r.externalUrl));
}
/** Requires the full resource identity metadata snapshot, including all statuses and soft-deleted rows. */
export function previewOfficialResourcePlan(existing:Row[],exams:ExamRow[]=[]){
    if(!Array.isArray(existing)||!Array.isArray(exams))throw new Error('Expected complete identity metadata arrays');
    const data=validateOfficialResourceCatalogue(manifest),warnings:string[]=[];
    const insertions=data.records.flatMap(r=>{
        if(existing.some(row=>collision(r,row))){warnings.push(r.sourceId+': existing identity or asset/source collision; retained untouched');return [];}
        const fields=fieldsForOfficialResource(r);
        // Historical reference rows never acquire a mismatched modern exam cycle pointer.
        const matches=r.yearFrom===r.yearTo?exams.filter(e=>e.slug===r.examSlug&&e.shortName===r.relatedExamName
            &&e.examYear===r.yearTo&&e.status==='published'&&e.isDeleted===false&&e._id instanceof ObjectId):[];
        return [{...fields,...(matches.length===1?{relatedExam:matches[0]!._id}:{})}];
    });
    return {mode:'preview-only' as const,writeAllowed:false as const,requirements:['Approved metadata-only external-reference schema and separate public source link gate','Review all collisions including protected draft, deleted, archived and existing asset records','No material or entitlement is hosted or inferred'],manifestSha256:hash(JSON.stringify(data)),insertions,warnings};
}
export const officialResourcePlanHash=(p:ReturnType<typeof previewOfficialResourcePlan>)=>hash(ejson(p));
if(process.argv[1]&&resolve(process.argv[1])===resolve(import.meta.filename)){
    const argv=process.argv.slice(2);
    if(argv.length!==2||argv[0]!=='--snapshot')throw new Error('Usage: preview-official-resources.ts --snapshot <complete offline metadata BSON EJSON file>; no --apply exists');
    const snapshot=BSON.EJSON.parse(readFileSync(argv[1]!,'utf8')) as {resources:Row[];exams?:ExamRow[]};
    const p=previewOfficialResourcePlan(snapshot.resources,snapshot.exams??[]);
    console.log(JSON.stringify({mode:p.mode,writeAllowed:p.writeAllowed,planSha256:officialResourcePlanHash(p),requirements:p.requirements,
        insertions:p.insertions.map(r=>({sourceId:r.officialReference.sourceId,slug:r.slug,status:r.status,externalUrl:r.externalUrl})),warnings:p.warnings},null,2));
}
