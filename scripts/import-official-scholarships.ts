/* eslint-disable no-console */
// Dry-run by default, backed-up, reviewed-digest transaction; no destructive actions.
import { BSON, MongoClient, ObjectId, type Db, type Document, type WithId, type ClientSession } from 'mongodb';
import { z } from 'zod';
import { createHash } from 'node:crypto';
import { openSync, writeFileSync, fsyncSync, closeSync, readFileSync } from 'node:fs';
import { isAbsolute, relative, resolve } from 'node:path';
import source from '../data/verified/scholarships-2026-27-official.json';

const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const ejson=(v:unknown)=>BSON.EJSON.stringify(v,{relaxed:false});
const same=(a:unknown,b:unknown)=>a===undefined||b===undefined?a===b:ejson(a)===ejson(b);
const nspCalendar='https://scholarships.gov.in/All-Scholarships';
const nspStudent='https://scholarships.gov.in/Students';
const authorityHosts=new Set(['scholarships.gov.in','socialjustice.gov.in','www.socialjustice.gov.in','tribal.nic.in','www.tribal.nic.in']);
const legacyNames:Record<string,string>={
    'pragati-scholarship-girls':'Pragati Scholarship for Girl Students in Technical Education',
    'saksham-scholarship':'Saksham Scholarship for Differently Abled Students',
};
const oldDetails='<p>Check the National Scholarship Portal for current academic-year guidelines, eligibility, benefit amount and dates.</p>';
const schema=z.object({
    academicYear:z.literal('2026-27'),retrievedOn:z.literal('2026-12-26'),applicationPortal:z.literal(nspStudent),
    schemes:z.array(z.object({
        slug:z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100),name:z.string().min(1).max(220),provider:z.string().min(1).max(200),
        benefitType:z.enum(['Fixed Amount','Monthly Stipend','Other']),amountNote:z.string().min(1).max(200),
        targetLevels:z.array(z.enum(['Undergraduate','Postgraduate','Diploma','Integrated'])).min(1),
        targetCategories:z.array(z.string().min(1).max(40)).optional(),genderRestriction:z.literal('Female').optional(),
        maxFamilyIncome:z.number().int().positive().optional(),
        eligibility:z.array(z.string().min(1).max(700)).min(1),benefits:z.array(z.string().min(1).max(700)).min(1),
        sources:z.array(z.string().url()).min(1),calendarSource:z.literal(nspCalendar),
        opening:z.string(),deadline:z.string(),deadlineContext:z.string().max(500).optional(),
        tracks:z.array(z.string().max(100)).optional(),legacyName:z.string().max(220).optional()
    }).strict()).min(8).max(12)
}).strict();
export type VerifiedScholarships=z.infer<typeof schema>;
type Scheme=VerifiedScholarships['schemes'][number];
export function indiaDate(value:string):Date{
    if(!/^\d{4}-\d{2}-\d{2}$/.test(value))throw new Error('Date-only ISO format required');
    const d=new Date(value+'T00:00:00+05:30');
    if(!Number.isFinite(d.getTime())||new Date(d.getTime()+330*60_000).toISOString().slice(0,10)!==value)throw new Error('Invalid calendar date');
    return d;
}
function officialURL(value:string){
    const u=new URL(value);
    if(u.protocol!=='https:'||u.username||u.password||u.port||!authorityHosts.has(u.hostname))throw new Error('Unapproved official source host');
}
export function validateScholarships(input:unknown):VerifiedScholarships{
    const d=schema.parse(input), slugs=new Set<string>(), identities=new Set<string>();
    for(const s of d.schemes){
        const id=s.provider.toLowerCase()+'|'+s.name.toLowerCase();
        if(slugs.has(s.slug)||identities.has(id))throw new Error('Duplicate scheme');
        slugs.add(s.slug);identities.add(id);
        if(s.legacyName!==legacyNames[s.slug])throw new Error('Unapproved legacy identity');
        for(const u of [s.calendarSource,...s.sources])officialURL(u);
        const start=indiaDate(s.opening),end=indiaDate(s.deadline);
        if(start>end||start<indiaDate('2026-04-01')||end>indiaDate('2027-03-31'))throw new Error('Deadline outside verified academic-year window');
    }
    return d;
}
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const a=(u:string,label:string)=>'<a href="'+esc(u)+'" rel="noopener noreferrer">'+esc(label)+'</a>';
const ul=(v:string[])=>'<ul>'+v.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul>';
export function scholarshipFields(s:Scheme,d:VerifiedScholarships):Document{
    const dateContext=s.deadlineContext??'The NSP calendar lists a student application deadline for this scheme; verify whether fresh or renewal applications apply to your circumstances.';
    const details='<p>Academic year '+d.academicYear+'. Official NSP calendar reviewed '+d.retrievedOn+'.</p>'
        +'<p>Student application window: '+esc(s.opening)+' to '+esc(s.deadline)+' (Indian calendar dates; no cutoff time inferred). '+esc(dateContext)+'</p>'
        +(s.tracks?.length?'<p>Tracks: '+esc(s.tracks.join('; '))+'. Apply under the correct portal track.</p>':'')
        +'<h3>Benefit basis</h3>'+ul(s.benefits)
        +'<h3>Official source documents</h3><ul><li>'+a(s.calendarSource,'NSP academic-year application calendar')+'</li>'
        +s.sources.map((u,i)=>'<li>'+a(u,'Official guideline or agency notice '+(i+1))+'</li>').join('')+'</ul>'
        +'<p>Source summaries are not an eligibility decision or a guaranteed award. Verify all requirements, documents, applicable course and institution lists, and the latest official notice before applying.</p>';
    const eligibilityHtml=ul(s.eligibility)+'<p>Read the '+a(s.sources[0]!,'official scheme rules')+' in full; institutional verification and scheme selection conditions apply.</p>';
    // Numeric amount fields lack a frequency/unit. Never collapse monthly, annual,
    // conditional fee reimbursement and one-time grants into a comparable total.
    // Using amountNote retains the verified benefit basis on cards/detail without false amounts.
    return {name:s.name,slug:s.slug,provider:s.provider,providerType:'Government',
        description:'AY '+d.academicYear+' · '+s.amountNote+'. Student dates and official rules in the scheme details.',
        detailsHtml:details,eligibilityHtml,benefitType:s.benefitType,amountNote:s.amountNote,
        applicationStart:indiaDate(s.opening),applicationDeadline:indiaDate(s.deadline),applicationUrl:d.applicationPortal,
        targetLevels:s.targetLevels,targetCategories:s.targetCategories??[],
        ...(s.genderRestriction?{genderRestriction:s.genderRestriction}:{}),
        ...(s.maxFamilyIncome!==undefined?{maxFamilyIncome:s.maxFamilyIncome}:{}),
    };
}
type Row=WithId<Document>;
type Change={kind:'insert';document:Row}|{kind:'update';before:Row;set:Document};
type Plan={database:string;datasetSha:string;changes:Change[];warnings:string[]};
const emptyArray=(v:unknown)=>v==null||(Array.isArray(v)&&v.length===0);
function exactCleanedAicte(row:Row,s:Scheme):boolean{
    return !!s.legacyName && row.name===s.legacyName && row.provider==='AICTE' && row.providerType==='Government' && row.benefitType==='Other'
        && row.slug===s.slug && row.applicationUrl===nspCalendar && row.status==='published' && row.isDeleted!==true
        && row.detailsHtml===oldDetails && row.description===row.name+'. Official scheme information is available on the National Scholarship Portal.'
        && ['eligibilityHtml','amountMin','amountMax','amountNote','applicationStart','applicationDeadline','minPercentage','maxFamilyIncome','genderRestriction'].every(k=>row[k]==null||row[k]==='')
        && ['targetLevels','targetCourses','targetCategories','targetStates','documentsRequired'].every(k=>emptyArray(row[k]));
}
function normalized(v:unknown){return typeof v==='string'?v.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim():'';}
export function buildScholarshipPlan(database:string,d:VerifiedScholarships,existing:Row[]):Plan{
    const changes:Change[]=[],warnings:string[]=[];
    for(const s of d.schemes){
        const fields=scholarshipFields(s,d), slugRows=existing.filter(r=>r.slug===s.slug);
        if(slugRows.length>1){warnings.push(s.slug+': nonunique existing slug; not modified');continue;}
        if(slugRows.length===1){
            const row=slugRows[0]!;
            if(Object.entries(fields).every(([k,v])=>same(row[k],v)))continue;
            if(exactCleanedAicte(row,s)){
                // Keep the original record ID, editorial publication state, views and metadata.
                changes.push({kind:'update',before:row,set:fields});
            }else warnings.push(s.slug+': existing record is not the exact cleaned AICTE placeholder; retained');
            continue;
        }
        if(existing.some(r=>normalized(r.name)===normalized(s.name)||(s.legacyName&&normalized(r.name)===normalized(s.legacyName)))){
            warnings.push(s.slug+': similarly named scheme already exists; not duplicated');continue;
        }
        const _id=new ObjectId(hash('official-scholarship-2026-27|'+s.slug).slice(0,24));
        if(existing.some(r=>same(r._id,_id))){warnings.push(s.slug+': deterministic ID collision; not inserted');continue;}
        changes.push({kind:'insert',document:{_id,...fields,targetCourses:[],targetStates:[],documentsRequired:[],faqs:[],
            isFeatured:false,viewCount:0,status:'published',isDeleted:false}});
    }
    return {database,datasetSha:hash(JSON.stringify(d)),changes,warnings};
}
export const scholarshipPlanHash=(p:Plan)=>hash(ejson(p));
const data=validateScholarships(source);
async function makePlan(db:Db,session?:ClientSession):Promise<Plan>{
    const existing=await db.collection('scholarships').find({}, {session}).sort({_id:1}).toArray();
    return buildScholarshipPlan(db.databaseName,data,existing);
}
function summary(p:Plan){return {database:p.database,datasetSha:p.datasetSha,sha256:scholarshipPlanHash(p),
    records:p.changes.map(c=>({kind:c.kind,slug:c.kind==='insert'?c.document.slug:c.before.slug,
        deadline:c.kind==='insert'?c.document.applicationDeadline:c.set.applicationDeadline})),warnings:p.warnings};}
function backup(p:Plan,path:string){
    if(!isAbsolute(path))throw new Error('Backup path must be absolute');
    const outside=relative(resolve(process.cwd()),resolve(path));
    if(!outside||(!outside.startsWith('..')&&!isAbsolute(outside)))throw new Error('Backup path must be outside repository');
    const data=ejson(p),fd=openSync(path,'wx',0o600);
    try{writeFileSync(fd,data,'utf8');fsyncSync(fd);}finally{closeSync(fd);}
    const readback=readFileSync(path,'utf8');
    if(hash(readback)!==hash(data)||ejson(BSON.EJSON.parse(readback,{relaxed:false}))!==data)throw new Error('Backup verification failed');
    console.log('Verified private BSON backup SHA-256:',hash(readback));
}
async function main(){
    const args=process.argv.slice(2),allowed=new Set(['--database','--apply','--expect-plan-sha','--backup']),opts=new Map<string,string|true>();
    for(let i=0;i<args.length;i++){
        const flag=args[i]!;
        if(!allowed.has(flag)||opts.has(flag))throw new Error('Unrecognized or duplicate flag');
        if(flag==='--apply'){opts.set(flag,true);continue;}
        const value=args[++i];if(!value||value.startsWith('--'))throw new Error('Missing argument: '+flag);opts.set(flag,value);
    }
    const database=opts.get('--database'), apply=opts.has('--apply'),expected=opts.get('--expect-plan-sha'),backupPath=opts.get('--backup');
    if(typeof database!=='string'||!/^[\w-]+$/.test(database))throw new Error('Explicit --database required');
    if(apply&&(typeof expected!=='string'||!/^[a-f0-9]{64}$/.test(expected)||typeof backupPath!=='string'))throw new Error('--apply requires expected plan SHA and backup path');
    await import('@/db/load-script-env');
    if(!process.env.MONGODB_URI)throw new Error('MONGODB_URI required in secure environment');
    const client=new MongoClient(process.env.MONGODB_URI,{maxPoolSize:2,serverSelectionTimeoutMS:10000});
    try{
        await client.connect();const db=client.db(database),plan=await makePlan(db);
        console.log(JSON.stringify({mode:apply?'apply':'dry-run',...summary(plan)},null,2));
        if(!apply)return;
        if(scholarshipPlanHash(plan)!==expected)throw new Error('Plan drift since dry-run; no mutation');
        if(!plan.changes.length)return;
        backup(plan,backupPath as string);
        await client.withSession(session=>session.withTransaction(async()=>{
            const live=await makePlan(db,session);
            if(scholarshipPlanHash(live)!==expected)throw new Error('Plan drift after backup; abort');
            for(const c of live.changes){
                const now=new Date();
                if(c.kind==='insert'){
                    const result=await db.collection('scholarships').insertOne({...c.document,publishedAt:now,createdAt:now,updatedAt:now},{session});
                    if(!result.acknowledged)throw new Error('Insertion not acknowledged');
                }else{
                    const result=await db.collection('scholarships').updateOne({_id:c.before._id},{$set:{...c.set,updatedAt:now}},{session});
                    if(result.matchedCount!==1)throw new Error('Existing record changed');
                }
            }
        },{readConcern:{level:'snapshot'},writeConcern:{w:'majority'},readPreference:'primary'}));
        console.log(JSON.stringify({committed:true,after:summary(await makePlan(db))},null,2));
    }finally{await client.close();}
}
if(process.argv[1]?.endsWith('import-official-scholarships.ts'))main().catch((error:unknown)=>{
    console.error('Scholarship import stopped:',error instanceof Error?error.message.replace(/mongodb(?:\+srv)?:\/\/[^\s]+/gi,'[redacted URI]'):'unexpected error');process.exitCode=1;
});
