/* eslint-disable no-console */
import { MongoClient, BSON, ObjectId, type Db, type Document, type WithId, type ClientSession } from 'mongodb';
import { createHash } from 'node:crypto';
import { readFileSync, openSync, writeFileSync, fsyncSync, closeSync } from 'node:fs';
import { isAbsolute, relative, resolve } from 'node:path';
import { z } from 'zod';
import dataset from '../data/verified/exams-2027-official.json';
import { EXAM_SEEDS } from '@/db/seeds/data/exam.data';
import { DEMO_DATA_NOTICE } from '@/config/constants';

const seeds = new Map(EXAM_SEEDS.map(s=>[s.slug,s]));
const hosts: Record<string,string[]> = {
    'jee-main':['jeemain.nta.nic.in','www.nta.gov.in','examination.nta.gov.in'],
    'jee-advanced':['jeeadv.ac.in'],'neet-ug':['neet.nta.nic.in','www.nta.gov.in'],
    'neet-pg':['www.natboard.edu.in','natboard.edu.in'],'cuet-ug':['cuet.nta.nic.in'],
    cat:['iimcat.ac.in'],clat:['consortiumofnlus.ac.in','s3.ap-south-1.amazonaws.com'],
    bitsat:['admissions.bits-pilani.ac.in'],gate:['gate2027.iitm.ac.in'],
    xat:['xatonline.in','applications.xatonline.in'],mat:['mat.aima.in','www.aima.in'],
    ailet:['nationallawuniversitydelhi.in','2026.nationallawuniversitydelhi.in'],
    nimcet:['nimcet.admissions.nic.in'],gpat:['natboard.edu.in','www.natboard.edu.in'],
    'ini-cet':['www.aiimsexams.ac.in','aiimsexams.ac.in'],
};
const oldPortals: Record<string,string> = {clat:'https://consortiumofnlus.ac.in/',bitsat:'https://admissions.bits-pilani.ac.in/'};
const hash = (s:string)=>createHash('sha256').update(s).digest('hex');
const ejson = (v:unknown)=>BSON.EJSON.stringify(v,{relaxed:false});
const same = (a:unknown,b:unknown)=>a===undefined||b===undefined?a===b:ejson(a)===ejson(b);
const datePattern=/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}\+05:30)?$/;
export function officialDate(value:string):Date {
    if (!datePattern.test(value)) throw new Error('Unsupported date precision or timezone');
    const d=new Date(value.length===10?value+'T00:00:00+05:30':value);
    if (!Number.isFinite(d.getTime()) || new Date(d.getTime()+330*60000).toISOString().slice(0,value.length===10?10:19)!==value.slice(0,value.length===10?10:19)) throw new Error('Invalid official date');
    return d;
}
const eventSchema=z.object({
    key:z.string().regex(/^[a-z0-9-]+$/).max(60),event:z.string().min(1).max(200),
    date:z.string(),endDate:z.string().optional(),sessionLabel:z.string().max(60).optional(),
    sourceUrl:z.string().url(),tentative:z.boolean(),note:z.string().max(230).optional(),
}).strict();
const schema=z.object({
    cycle:z.literal(2027),verifiedOn:z.literal('2026-12-26'),
    exams:z.array(z.object({slug:z.string(),officialWebsite:z.string().url(),conductingBody:z.string().min(1).max(200),
        identitySource:z.string().url(),cycleNote:z.string().min(1).max(600),events:z.array(eventSchema).max(40)}).strict()).length(15),
}).strict();
type Dataset=z.infer<typeof schema>;
type ExamSource=Dataset['exams'][number];
type Event=ExamSource['events'][number];
function checkUrl(slug:string, value:string) {
    const u=new URL(value);
    if (u.protocol!=='https:'||u.username||u.password||u.port||!hosts[slug]?.includes(u.hostname)
        || (u.hostname==='s3.ap-south-1.amazonaws.com'&&!u.pathname.startsWith('/files2027.consortiumofnlus.ac.in/')))
        throw new Error('Unapproved source host for '+slug);
}
export function validateOfficialExams(input:unknown):Dataset {
    const d=schema.parse(input);
    const used=new Set<string>();
    for (const exam of d.exams) {
        if (!seeds.has(exam.slug)||used.has(exam.slug)) throw new Error('Missing, repeated or unknown exam slug');
        used.add(exam.slug); checkUrl(exam.slug,exam.officialWebsite); checkUrl(exam.slug,exam.identitySource);
        for (const url of exam.cycleNote.match(/https:\/\/[^\s]+/g)??[]) checkUrl(exam.slug,url);
        const keys=new Set<string>();
        for (const date of exam.events) {
            if(keys.has(date.key)) throw new Error('Duplicate event key');keys.add(date.key);
            checkUrl(exam.slug,date.sourceUrl);
            for(const url of date.note?.match(/https:\/\/[^\s]+/g)??[]) checkUrl(exam.slug,url);
            const start=officialDate(date.date), end=date.endDate?officialDate(date.endDate):start;
            if(end<start||start<officialDate('2026-01-01')||end>=officialDate('2028-01-01')) throw new Error('Dates outside reviewed cycle');
        }
    }
    return d;
}
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const anchor=(u:string,label:string)=>'<a href="'+escape(u)+'" rel="noopener noreferrer">'+escape(label)+'</a>';
export function overview(source:ExamSource, verifiedOn:string) {
    const seed=seeds.get(source.slug)!;
    const links=[...new Set([source.identitySource,...source.events.map(e=>e.sourceUrl),...(source.cycleNote.match(/https:\/\/[^\s]+/g)??[])])];
    return '<p>'+escape(seed.name)+' ('+escape(seed.shortName)+'). Conducting authority: '+escape(source.conductingBody)+'.</p>'
        +'<p>'+escape(source.cycleNote)+'</p><p>Official sources reviewed '+verifiedOn+': '
        +links.map((u,i)=>anchor(u,'Issuer source '+(i+1))).join('; ')+'. '+anchor(source.officialWebsite,'Examination portal')
        +'. Dates are subject to subsequent official notices. Refer to the issuer for current fees, eligibility and individual instructions.</p>';
}
function oldOverview(row:Document, source:ExamSource):boolean {
    const seed=seeds.get(source.slug)!;
    return row.overviewHtml==null||row.overviewHtml===''||
        row.overviewHtml==="<p>"+seed.name+" ("+seed.shortName+"). Dates, eligibility and fees must be checked in the authority's official bulletin for the relevant examination cycle.</p>"||
        row.overviewHtml==='<p>'+seed.name+' ('+seed.shortName+') is conducted by '+seed.conductingBody+' for admission to '+seed.category.toLowerCase()+' programmes across India.</p><p>This page collects the exam pattern, eligibility, important dates, syllabus outline and counselling process in one place. '+DEMO_DATA_NOTICE+'</p>';
}
export function identityPatch(row:Document,source:ExamSource,verifiedOn:string):{set:Document;preserved:string[]} {
    const seed=seeds.get(source.slug)!, set:Document={},preserved:string[]=[];
    const put=(key:string,value:unknown,allowed:boolean)=>{if(!same(row[key],value)){if(allowed)set[key]=value;else preserved.push(key);}};
    put('officialWebsite',source.officialWebsite,!row.officialWebsite||row.officialWebsite==='https://example.org'||row.officialWebsite===oldPortals[source.slug]);
    put('conductingBody',source.conductingBody,!row.conductingBody||row.conductingBody===seed.conductingBody||
        (source.slug==='gpat'&&row.conductingBody==='National Board of Examinations in Medical Sciences'));
    put('overviewHtml',overview(source,verifiedOn),oldOverview(row,source));
    // Only single, confirmed examination dates can safely populate the legacy summary.
    // No tentative/multi-session dates or closing times are collapsed into these fields.
    if(['jee-advanced','clat','xat','ailet'].includes(source.slug)){
        const date=source.events.find(e=>e.key==='exam'&&!e.tentative);
        if(date){
            if(row.examDateFrom==null&&row.examDateTo==null){
                set.examDateFrom=officialDate(date.date);
                set.examDateTo=officialDate(date.endDate??date.date);
            }else if(!same(row.examDateFrom,officialDate(date.date))||!same(row.examDateTo,officialDate(date.endDate??date.date)))preserved.push('examDateFrom/examDateTo');
        }
    }
    // Result dates only when issuer explicitly confirmed publication, not a target.
    if(source.slug==='ailet'){
        const result=source.events.find(e=>e.key==='result'&&!e.tentative);
        if(result)put('resultDate',officialDate(result.date),row.resultDate==null);
    }
    return {set,preserved};
}
type Row=WithId<Document>;
type Change={collection:'exams';kind:'update';before:Row;set:Document}|{collection:'examdates';kind:'insert';document:Row};
type Plan={database:string;datasetSha:string;changes:Change[];warnings:string[]};
export function examEventDocument(exam:Row,source:ExamSource,event:Event,order:number,verifiedOn:string):Row {
    const precision=event.date.length===10?'Start date only; no time stated.':'Start time in IST.';
    const endPrecision=event.endDate?(event.endDate.length===10?' End date only; no time stated.':' End time in IST.'):'';
    const description='Issuer: '+event.sourceUrl+'; reviewed '+verifiedOn+'. '+precision+endPrecision
        +(event.tentative?' Tentative; check updated issuer notice.':' Published issuer schedule; check subsequent notices.')
        +(event.note?' '+event.note:'');
    if(description.length>600)throw new Error('Exam date source description exceeds schema capacity');
    return {_id:new ObjectId(hash('official-exam-2027|'+String(exam._id)+'|'+source.slug+'|'+event.key).slice(0,24)),
        exam:exam._id,examShortName:exam.shortName,examYear:2027,event:event.event,description,
        startDate:officialDate(event.date),...(event.endDate?{endDate:officialDate(event.endDate)}:{}),
        isTentative:event.tentative,isKeyDate:true,...(event.sessionLabel?{sessionLabel:event.sessionLabel}:{}),
        displayOrder:order*10+10,status:'active',isDeleted:false};
}
export function buildExamPlan(database:string,d:Dataset,examRows:Row[],dateRows:Row[]):Plan {
    const changes:Change[]=[],warnings:string[]=[];
    for(const source of d.exams) {
        const seed=seeds.get(source.slug)!;
        const matches=examRows.filter(r=>r.slug===source.slug);
        if(matches.length!==1){warnings.push(source.slug+': missing or nonunique exam');continue;}
        const exam=matches[0]!;
        if(exam.name!==seed.name||exam.shortName!==seed.shortName||exam.examYear!==d.cycle||exam.status!=='published'||exam.isDeleted===true||!(exam._id instanceof ObjectId)){
            warnings.push(source.slug+': existing exam identity/cycle/status changed; skipped');continue;
        }
        const patch=identityPatch(exam,source,d.verifiedOn);
        const existing=dateRows.filter(r=>same(r.exam,exam._id)&&r.examYear===d.cycle);
        // Existing independently managed date records take precedence for the whole examined cycle.
        // This prevents contradictory/duplicate event variants that cannot be matched safely by label.
        const planned=source.events.map((e,i)=>examEventDocument(exam,source,e,i,d.verifiedOn));
        const plannedIds=new Set(planned.map(r=>String(r._id)));
        const independent=existing.some(r=>!plannedIds.has(String(r._id)));
        const editedEvent=existing.some(r=>{const expected=planned.find(p=>same(p._id,r._id));return expected&&Object.entries(expected).some(([k,v])=>!same(r[k],v));});
        if(independent||editedEvent){
            for(const key of ['examDateFrom','examDateTo','resultDate'])delete patch.set[key];
        }
        if(Object.keys(patch.set).length)changes.push({collection:'exams',kind:'update',before:exam,set:patch.set});
        warnings.push(...patch.preserved.map(field=>source.slug+': preserved editor field '+field));
        if(independent||editedEvent){
            warnings.push(source.slug+': independent date rows or edited event present; event import skipped');continue;
        }
        for(const document of planned){
            const collision=dateRows.find(r=>same(r._id,document._id));
            if(collision){
                if(Object.entries(document).some(([k,v])=>!same(collision[k],v)))warnings.push(source.slug+': preserved changed event '+document.event);
            }else changes.push({collection:'examdates',kind:'insert',document});
        }
    }
    return {database,datasetSha:hash(JSON.stringify(d)),changes,warnings};
}
export const planHash=(plan:Plan)=>hash(ejson(plan));
const data=validateOfficialExams(dataset);
async function makePlan(db:Db,session?:ClientSession):Promise<Plan>{
    const examRows=await db.collection('exams').find({slug:{$in:data.exams.map(e=>e.slug)}},{session}).sort({_id:1}).toArray();
    const ids=examRows.map(r=>r._id);
    const eventIds=examRows.flatMap(r=>{
        const source=data.exams.find(e=>e.slug===r.slug)!;
        return source.events.map((e,i)=>examEventDocument(r,source,e,i,data.verifiedOn)._id);
    });
    const dateRows=await db.collection('examdates').find({$or:[{exam:{$in:ids},examYear:data.cycle},{_id:{$in:eventIds}}]},{session}).sort({_id:1}).toArray();
    return buildExamPlan(db.databaseName,data,examRows,dateRows);
}
function summary(p:Plan){return {database:p.database,datasetSha:p.datasetSha,sha256:planHash(p),
    examinedSources:data.exams.length,updates:p.changes.filter(c=>c.kind==='update').map(c=>({slug:c.before.slug,fields:Object.keys(c.set)})),
    inserts:p.changes.filter(c=>c.kind==='insert').map(c=>({exam:c.document.examShortName,event:c.document.event,start:c.document.startDate,tentative:c.document.isTentative})),warnings:p.warnings};}
function backupPlan(p:Plan,path:string){
    if(!isAbsolute(path))throw new Error('Backup path must be absolute');
    const inside=relative(resolve(process.cwd()),resolve(path));
    if(!inside||(!inside.startsWith('..')&&!isAbsolute(inside)))throw new Error('Backup must be outside repository');
    const contents=ejson(p),fd=openSync(path,'wx',0o600);
    try{writeFileSync(fd,contents,'utf8');fsyncSync(fd);}finally{closeSync(fd);}
    const readback=readFileSync(path,'utf8');
    if(hash(readback)!==hash(contents)||ejson(BSON.EJSON.parse(readback,{relaxed:false}))!==contents)throw new Error('Backup verification failed');
    console.log('Verified private BSON backup SHA-256:',hash(readback));
}
async function main(){
    const args=process.argv.slice(2), allowed=new Set(['--database','--apply','--expect-plan-sha','--backup']);
    const opts=new Map<string,string|true>();
    for(let i=0;i<args.length;i++){
        const flag=args[i]!;
        if(!allowed.has(flag)||opts.has(flag))throw new Error('Unknown or duplicate option: '+flag);
        if(flag==='--apply'){opts.set(flag,true);continue;}
        const v=args[++i];if(!v||v.startsWith('--'))throw new Error('Missing option value: '+flag);opts.set(flag,v);
    }
    const database=opts.get('--database'), apply=opts.has('--apply'), expected=opts.get('--expect-plan-sha'), backup=opts.get('--backup');
    if(typeof database!=='string'||!/^[\w-]+$/.test(database))throw new Error('Explicit --database required');
    if(apply&&(typeof expected!=='string'||!/^[a-f0-9]{64}$/.test(expected)||typeof backup!=='string'))throw new Error('--apply requires --expect-plan-sha and --backup');
    await import('@/db/load-script-env');
    if(!process.env.MONGODB_URI)throw new Error('MONGODB_URI required in secure environment');
    const client=new MongoClient(process.env.MONGODB_URI,{serverSelectionTimeoutMS:10000,maxPoolSize:2});
    try{
        await client.connect();const db=client.db(database);
        const plan=await makePlan(db);
        console.log(JSON.stringify({mode:apply?'apply':'dry-run',...summary(plan)},null,2));
        if(!apply)return;
        if(planHash(plan)!==expected)throw new Error('Plan drift since preview; no mutation');
        if(!plan.changes.length)return;
        backupPlan(plan,backup as string);
        await client.withSession(session=>session.withTransaction(async()=>{
            const live=await makePlan(db,session);
            if(planHash(live)!==expected)throw new Error('Plan drift after backup; abort');
            for(const change of live.changes){
                if(change.kind==='update'){
                    const updated=await db.collection('exams').updateOne({_id:change.before._id},{$set:{...change.set,updatedAt:new Date()}},{session});
                    if(updated.matchedCount!==1)throw new Error('Exam update match failed');
                }else{
                    const now=new Date();
                    const inserted=await db.collection('examdates').insertOne({...change.document,createdAt:now,updatedAt:now},{session});
                    if(!inserted.acknowledged)throw new Error('Exam date insertion failed');
                }
            }
        },{readConcern:{level:'snapshot'},writeConcern:{w:'majority'},readPreference:'primary'}));
        console.log(JSON.stringify({committed:true,after:summary(await makePlan(db))},null,2));
    }finally{await client.close();}
}
if(process.argv[1]?.endsWith('import-official-exams.ts'))main().catch((error:unknown)=>{
    console.error('Official exam import stopped:',error instanceof Error?error.message.replace(/mongodb(?:\+srv)?:\/\/[^\s]+/gi,'[redacted URI]'):'unexpected error');process.exitCode=1;
});
