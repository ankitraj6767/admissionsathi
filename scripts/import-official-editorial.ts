/* eslint-disable no-console */
// Source-linked editorial seed: insert-only, dry-run default, digest-checked backed-up transaction.
import { MongoClient, BSON, ObjectId, type Db, type Document, type WithId, type ClientSession } from 'mongodb';
import { z } from 'zod';
import { createHash } from 'node:crypto';
import { openSync, writeFileSync, fsyncSync, closeSync, readFileSync } from 'node:fs';
import { isAbsolute, relative, resolve } from 'node:path';
import dataset from '../data/verified/admission-editorial-2026-12-26.json';

const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const ejson=(x:unknown)=>BSON.EJSON.stringify(x,{relaxed:false});
const shortNames:Record<string,string>={'jee-main':'JEE Main','jee-advanced':'JEE Advanced',gate:'GATE','neet-ug':'NEET UG','cuet-ug':'CUET UG',xat:'XAT'};
const hosts=new Set(['cdnbbsr.s3waas.gov.in','jeemain.nta.nic.in','gate2027.iitm.ac.in','neet.nta.nic.in',
    'www.nta.gov.in','mcc.nic.in','aaccc.gov.in','www.nirfindia.org','josaa.nic.in','csab.nic.in',
    'nad.digilocker.gov.in','cuet.nta.nic.in','xatonline.in','applications.xatonline.in','scholarships.gov.in']);
const sourceSchema=z.object({label:z.string().min(4).max(180),url:z.string().url()}).strict();
const sectionSchema=z.object({heading:z.string().min(3).max(170),paragraphs:z.array(z.string().min(35).max(2200)).min(1).max(5),
    refs:z.array(z.number().int().nonnegative()).min(1).max(7),steps:z.array(z.string().min(8).max(500)).min(1).max(8).optional()}).strict();
const shared={
    slug:z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(130),
    title:z.string().min(10).max(250),excerpt:z.string().min(30).max(490),
    relatedExamSlugs:z.array(z.string().regex(/^[a-z0-9-]+$/)).max(4),
    sources:z.array(sourceSchema).min(1).max(8),sections:z.array(sectionSchema).min(2).max(8),
};
const articleSchema=z.object({...shared,kind:z.literal('article'),
    category:z.enum(['Admission Guidance','Counselling','Exam Preparation','Course Guidance','Career Guidance','Scholarships','Fees & Finance']),
    tags:z.array(z.string().min(1).max(60)).min(2).max(10)}).strict();
const newsSchema=z.object({...shared,kind:z.literal('news'),
    category:z.enum(['counselling','exam_date','registration','admit_card','result','deadline','college_notification']),
    expiryDate:z.string()}).strict();
const dataSchema=z.object({reviewedOn:z.literal('2026-12-26'),records:z.array(z.discriminatedUnion('kind',[articleSchema,newsSchema])).min(6).max(12)}).strict();
export type EditorialManifest=z.infer<typeof dataSchema>;
type Entry=EditorialManifest['records'][number];
const normal=(v:unknown)=>typeof v==='string'?v.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim():'';
function indiaMidnight(date:string){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw new Error('Invalid date-only expiry');
    const d=new Date(date+'T00:00:00+05:30');
    if(!Number.isFinite(d.getTime())||new Date(d.getTime()+330*60000).toISOString().slice(0,10)!==date)throw new Error('Invalid calendar date');
    return d;
}
export function editorialExpiry(date:string):Date{
    // Internal display expiry: inclusive Indian calendar day, NOT an external filing cutoff.
    return new Date(indiaMidnight(date).getTime()+86400000-1);
}
function validOfficialSource(value:string){
    const u=new URL(value);
    if(u.protocol!=='https:'||u.username||u.password||u.port||!hosts.has(u.hostname))throw new Error('Unapproved official source');
    if(u.hostname==='cdnbbsr.s3waas.gov.in'&&!u.pathname.startsWith('/s3f8e59f4b2fe7c5705bf878bbd494ccdf/'))throw new Error('Unapproved JEE source path');
}
export function validateEditorialManifest(input:unknown):EditorialManifest{
    const m=dataSchema.parse(input),slugs=new Set<string>(),titles=new Set<string>();
    for(const e of m.records){
        if(slugs.has(e.slug)||titles.has(normal(e.title)))throw new Error('Duplicate editorial content');
        slugs.add(e.slug);titles.add(normal(e.title));
        if(new Set(e.relatedExamSlugs).size!==e.relatedExamSlugs.length||e.relatedExamSlugs.some(s=>!shortNames[s]))throw new Error('Unknown or duplicate exam identity');
        const urls=new Set<string>();
        for(const source of e.sources){
            validOfficialSource(source.url);
            if(urls.has(source.url))throw new Error('Duplicated source link');urls.add(source.url);
        }
        const used=new Set<number>();
        for(const sec of e.sections){
            if(sec.refs.some(i=>i>=e.sources.length)||new Set(sec.refs).size!==sec.refs.length)throw new Error('Invalid section source reference');
            sec.refs.forEach(i=>used.add(i));
        }
        if(used.size!==e.sources.length)throw new Error('Unused source entry');
        if(e.kind==='news'){
            const expiry=indiaMidnight(e.expiryDate);
            if(expiry<indiaMidnight(m.reviewedOn)||expiry>indiaMidnight('2027-03-31'))throw new Error('News expiry outside the checked cycle');
        }
    }
    return m;
}
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const link=(label:string,url:string)=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer nofollow">'+esc(label)+'</a>';
export function renderEditorialContent(entry:Entry,reviewedOn:string):string{
    // Only escaped strings and strictly allow-listed HTTPS links become HTML.
    // No raw input HTML or non-allowlisted attributes are admitted.
    return '<p><strong>Source review: '+esc(reviewedOn)+' (IST).</strong> This is original editorial guidance based on the linked official sources. Verify subsequent notices; this is not an official admission offer or eligibility decision.</p>'
        +entry.sections.map(sec=>'<h2>'+esc(sec.heading)+'</h2>'+sec.paragraphs.map(p=>'<p>'+esc(p)+'</p>').join('')
            +(sec.steps?.length?'<ul>'+sec.steps.map(p=>'<li>'+esc(p)+'</li>').join('')+'</ul>':'')
            +'<p><em>Official reference: </em>'+sec.refs.map(i=>link(entry.sources[i]!.label,entry.sources[i]!.url)).join('; ')+'.</p>').join('')
        +'<h2>Official source directory</h2><ul>'+entry.sources.map(s=>'<li>'+link(s.label,s.url)+'</li>').join('')+'</ul>'
        +(entry.kind==='news'?'<p>This dated update is retained for reference. Its editorial display expiry is not an externally specified application cutoff.</p>':'')
        +'<p>Check the current academic-year issuer notice, your candidate account and institution requirements before acting.</p>';
}
type Row=WithId<Document>;
type Collection='articles'|'newsposts';
type Change={collection:Collection;document:Row};
type Plan={database:string;datasetSha:string;changes:Change[];warnings:string[]};
function articleMinutes(e:Entry){
    const text=e.sections.flatMap(s=>[s.heading,...s.paragraphs,...(s.steps??[])]).join(' ');
    return Math.max(1,Math.ceil(text.trim().split(/\s+/).length/200));
}
export function buildEditorialPlan(database:string,m:EditorialManifest,articles:Row[],news:Row[],exams:Row[]):Plan{
    const warnings:string[]=[],changes:Change[]=[];
    const existing=[...articles,...news];
    for(const entry of m.records){
        const collection=entry.kind==='article'?'articles':'newsposts';
        const targeted=entry.kind==='article'?articles:news;
        if(targeted.some(row=>row.slug===entry.slug)){
            warnings.push(entry.slug+': existing slug retained (insert-only)');continue;
        }
        if(existing.some(row=>normal(row.title)===normal(entry.title))){
            warnings.push(entry.slug+': existing same-title editorial record retained');continue;
        }
        const id=new ObjectId(hash('official-editorial-2026-12-26|'+collection+'|'+entry.slug).slice(0,24));
        if(targeted.some(row=>String(row._id)===String(id))){
            warnings.push(entry.slug+': deterministic ID collision; skipped');continue;
        }
        const related:Row[]=[];
        for(const slug of entry.relatedExamSlugs){
            const matching=exams.filter(r=>r.slug===slug&&r.shortName===shortNames[slug]&&r.examYear===2027&&r.status==='published'&&r.isDeleted!==true&&r._id instanceof ObjectId);
            if(matching.length===1)related.push(matching[0]!);
            else warnings.push(entry.slug+': exam relationship not uniquely verified for '+slug);
        }
        const common={_id:id,slug:entry.slug,title:entry.title,category:entry.category,
            contentHtml:renderEditorialContent(entry,m.reviewedOn),status:'published',isDeleted:false,isFeatured:false,viewCount:0};
        if(entry.kind==='article'){
            changes.push({collection,document:{...common,excerpt:entry.excerpt,tags:entry.tags,
                authorName:'Admission Sathi Editorial',readingTimeMinutes:articleMinutes(entry),
                relatedExams:related.map(r=>r._id),relatedColleges:[],relatedCourses:[],relatedArticles:[],
                faqs:[],tableOfContents:[],slugHistory:[],revisions:[],isTrending:false,__v:0}});
        }else{
            changes.push({collection,document:{...common,summary:entry.excerpt,priority:0,badge:'Update',
                internalUrl:'/news/'+entry.slug,externalUrl:entry.sources[0]!.url,
                ...(related[0]?{targetExam:related[0]._id,targetExamName:related[0].shortName}:{}),
                expiryDate:editorialExpiry(entry.expiryDate),showInTrending:true,clickCount:0,__v:0}});
        }
    }
    return {database,datasetSha:hash(JSON.stringify(m)),changes,warnings};
}
export const editorialPlanHash=(p:Plan)=>hash(ejson(p));
const manifest=validateEditorialManifest(dataset);
async function makePlan(db:Db,session?:ClientSession):Promise<Plan>{
    // Only inspect metadata for existing content, not private editorial drafts or article bodies.
    // Serialize within a transaction: driver sessions cannot parallelize snapshot operations.
    const articles=await db.collection('articles').find({}, {session,projection:{slug:1,title:1}}).sort({_id:1}).toArray();
    const news=await db.collection('newsposts').find({}, {session,projection:{slug:1,title:1}}).sort({_id:1}).toArray();
    const exams=await db.collection('exams').find({slug:{$in:Object.keys(shortNames)}},
        {session,projection:{slug:1,shortName:1,examYear:1,status:1,isDeleted:1}}).sort({_id:1}).toArray();
    return buildEditorialPlan(db.databaseName,manifest,articles,news,exams);
}
function summary(p:Plan){
    return {database:p.database,manifestSha:p.datasetSha,sha256:editorialPlanHash(p),records:p.changes.map(c=>({collection:c.collection,slug:c.document.slug})),warnings:p.warnings};
}
function backup(p:Plan,path:string){
    if(!isAbsolute(path))throw new Error('Backup path must be absolute');
    const outside=relative(resolve(process.cwd()),resolve(path));
    if(!outside||(!outside.startsWith('..')&&!isAbsolute(outside)))throw new Error('Backup must be outside repository');
    const data=ejson(p),fd=openSync(path,'wx',0o600);
    try{writeFileSync(fd,data,'utf8');fsyncSync(fd);}finally{closeSync(fd);}
    const restored=readFileSync(path,'utf8');
    if(hash(restored)!==hash(data)||ejson(BSON.EJSON.parse(restored,{relaxed:false}))!==data)throw new Error('Backup verification failed');
    console.log('Verified private BSON insertion plan SHA-256:',hash(restored));
}
async function main(){
    const argv=process.argv.slice(2),allowed=new Set(['--database','--apply','--expect-plan-sha','--backup']),opts=new Map<string,string|true>();
    for(let i=0;i<argv.length;i++){
        const flag=argv[i]!;
        if(!allowed.has(flag)||opts.has(flag))throw new Error('Unsupported or repeated argument');
        if(flag==='--apply'){opts.set(flag,true);continue;}
        const value=argv[++i];if(!value||value.startsWith('--'))throw new Error('Missing argument: '+flag);opts.set(flag,value);
    }
    const database=opts.get('--database'),apply=opts.has('--apply'),expected=opts.get('--expect-plan-sha'),path=opts.get('--backup');
    if(typeof database!=='string'||!/^[\w-]+$/.test(database))throw new Error('Explicit --database required');
    if(apply&&(typeof expected!=='string'||!/^[a-f0-9]{64}$/.test(expected)||typeof path!=='string'))throw new Error('--apply requires reviewed plan SHA and backup path');
    await import('@/db/load-script-env');
    if(!process.env.MONGODB_URI)throw new Error('MONGODB_URI required in secure environment');
    const client=new MongoClient(process.env.MONGODB_URI,{maxPoolSize:2,serverSelectionTimeoutMS:10000});
    try{
        await client.connect();const db=client.db(database),plan=await makePlan(db);
        console.log(JSON.stringify({mode:apply?'apply':'dry-run',...summary(plan)},null,2));
        if(!apply)return;
        if(editorialPlanHash(plan)!==expected)throw new Error('Plan changed since review; no mutation');
        if(!plan.changes.length)return;
        backup(plan,path as string);
        await client.withSession(session=>session.withTransaction(async()=>{
            const live=await makePlan(db,session);
            if(editorialPlanHash(live)!==expected)throw new Error('Plan drift after backup; abort');
            for(const c of live.changes){
                const now=new Date();
                const dates=c.collection==='articles'?{publishedAt:now}:{publishDate:now};
                const result=await db.collection(c.collection).insertOne({...c.document,...dates,createdAt:now,updatedAt:now},{session});
                if(!result.acknowledged)throw new Error('Insert not acknowledged');
            }
        },{readConcern:{level:'snapshot'},writeConcern:{w:'majority'},readPreference:'primary'}));
        console.log(JSON.stringify({committed:true,after:summary(await makePlan(db))},null,2));
    }finally{await client.close();}
}
if(process.argv[1]?.endsWith('import-official-editorial.ts'))main().catch((error:unknown)=>{
    console.error('Editorial import stopped:',error instanceof Error?error.message.replace(/mongodb(?:\+srv)?:\/\/[^\s]+/gi,'[redacted URI]'):'unexpected error');
    process.exitCode=1;
});
