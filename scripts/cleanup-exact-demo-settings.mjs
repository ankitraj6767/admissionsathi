import { readFileSync, writeFileSync, mkdirSync, realpathSync } from 'node:fs';
import { resolve, relative, isAbsolute, sep, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual as eq } from 'node:util';
import { MongoClient, BSON } from 'mongodb';

// Exact public seed fingerprints: repository a6c389d, src/config/{site,settings-schema,homepage-defaults,navigation-fallback}.ts.
// No broad text heuristics, deleted documents, credential access or updates to private settings.
const legacyFooter='Admission Sathi is an independent education discovery and counselling platform. We help students shortlist courses and colleges, understand entrance exams, estimate admission chances and plan education finance — with free expert guidance at every step.';
const settings={
  'contact.phone':[['+91 91555 55555'],''],
  'contact.whatsappNumber':[['+919155555555'],''],
  'contact.address':[['Admission Sathi, 4th Floor, Education Hub, Patna, Bihar 800001'],''],
  'utility.message':[["India's Most Trusted Admission & Career Guidance Platform"],'Explore colleges, courses and admission guidance'],
  'site.footerAbout':[[legacyFooter,legacyFooter.replace('—','-')],'Explore colleges and courses, compare options, plan applications and request admission guidance.'],
  'app.androidUrl':[['https://play.google.com'],''],
  'app.iosUrl':[['https://www.apple.com/app-store/'],''],
  'social.facebook':[['https://facebook.com/'],''],
  'social.instagram':[['https://instagram.com/'],''],
  'social.youtube':[['https://youtube.com/'],''],
  'social.linkedin':[['https://linkedin.com/'],''],
  'social.twitter':[['https://x.com/'],''],
  'social.telegram':[['https://t.me/'],''],
  'whatsapp.groupUrl':[['https://chat.whatsapp.com/'],''],
  'whatsapp.qrImageUrl':[['/brand/whatsapp-qr.svg'],''],
  'legal.dataNotice':[['Fees, cut-offs, rankings and placement figures are collected from public sources and may change. Always confirm with the official institute or authority.'],'Admission information may be incomplete or change. Check official institutional or authority sources before making decisions.'],
};
const stat=(label,value,icon,tone)=>({label,value,icon,tone});
const item=(title,description,icon,tone)=>({title,description,icon,tone});
const arrayRules={
  hero:{field:'trustStats',entries:[
    stat('Top Colleges','1000+','Building2','navy'),stat('Courses','50+','BookOpen','blue'),
    stat('Students Guided','20K+','Users','purple'),stat('Success Rate','95%','CircleCheck','green'),
  ].map(old=>({old}))},
  platform_stats:{field:'stats',entries:[
    stat('Colleges Across India','1000+','Building2','navy'),stat('Courses Available','50+','BookOpen','blue'),
    stat('Students Counselled','1 Lakh+','Users','purple'),stat('Success Rate','95%','TrendingUp','green'),
    stat('Expert Support','24/7','Headphones','orange'),
  ].map(old=>({old}))},
  loan_promo:{field:'highlights',entries:[{old:{label:'Rates from',value:'8.5%'}},{old:{label:'Collateral-free up to',value:'₹ 7.5 L'}}]},
  why_choose_us:{field:'items',entries:[
    {old:item('Free, unbiased counselling','Our counsellors are salaried, not commissioned, so a shortlist is built around you.','HeartHandshake','green'),next:item('Personal guidance','Request a counselling session to talk through your interests and admission options.','Headphones','green')},
    {old:item('Data you can check','Every fee, cut-off and placement figure names its source and the year it applies to.','ShieldCheck','navy'),next:item('Data you can check','Use published sources where available and check important details with the institution before applying.','ShieldCheck','navy')},
    {old:item('Predictions, not promises','Predictors show a probability band from historical cut-offs, never a guaranteed seat.','Target','purple'),next:item('Predictions, not promises','Use historical cut-offs as a guide; they cannot guarantee a seat or an admission outcome.','Target','purple')},
  ]},
};
const descriptionRules={
  student_reviews:['Moderated reviews from students who actually studied there.','Read student perspectives to inform your own research. Check each review’s verification label.'],
  why_choose_us:['No commission-driven shortlists. No hidden fees. Just verified information and guidance.','Compare options, ask questions and make decisions using the information available to you.'],
  counsellors:['Stream specialists who have worked through JoSAA, NEET, CAT and state counselling rounds.','Explore available counselling profiles and request guidance.'],
};
const homeKeys=[...new Set([...Object.keys(arrayRules),...Object.keys(descriptionRules)])];
const navFingerprints=[
  {label:'Android',url:'https://play.google.com',icon:'Play',displayOrder:20},
  {label:'iOS',url:'https://www.apple.com/app-store/',icon:'Apple',displayOrder:30},
];
const hash=x=>createHash('sha256').update(x).digest('hex');
const encode=x=>BSON.EJSON.stringify(x,{relaxed:false});
const oid=(a,b)=>a!=null&&b!=null&&String(a)===String(b);

export function planCleanup(docs) {
  const changes=[];
  const add=(collection,row,label,field,before,after)=>changes.push({collection,id:row._id,label,field,before,after});
  for(const row of docs.sitesettings){
    const rule=settings[row.key];
    if(rule&&row.isPublic===true&&row.isSecret===false&&['string','image','richtext'].includes(row.valueType)&&rule[0].some(v=>eq(row.value,v)))add('sitesettings',row,row.key,'value',row.value,rule[1]);
  }
  for(const row of docs.homepagesections){
    const a=arrayRules[row.key];
    if(a&&Array.isArray(row.config?.[a.field])){
      const before=row.config[a.field];
      const after=before.flatMap(entry=>{
        const match=a.entries.find(x=>eq(entry,x.old));return match?(match.next?[match.next]:[]):[entry];
      });
      if(!eq(before,after))add('homepagesections',row,row.key,'config.'+a.field,before,after);
    }
    const d=descriptionRules[row.key];
    if(d&&eq(row.description,d[0]))add('homepagesections',row,row.key,'description',row.description,d[1]);
  }
  const utility=docs.navigationmenus.filter(m=>m.key==='utility'&&m.location==='utility'&&m.status==='active');
  if(utility.length===1)for(const row of docs.navigationitems){
    if(row.menuKey!=='utility'||!oid(row.menu,utility[0]._id)||row.parent!=null||row.status!=='active'||row.itemType!=='link'||row.openInNewTab!==true||row.visibility!=='public'||row.hasNewBadge!==false||row.isFeatured!==false||row.badge!=null||row.description!=null||row.requiredPermission!=null||row.columnGroup!=null)continue;
    if(docs.navigationitems.some(child=>oid(child.parent,row._id)))continue;
    if(navFingerprints.some(f=>Object.entries(f).every(([key,value])=>eq(row[key],value))))add('navigationitems',row,row.label,'status','active','inactive');
  }
  return changes;
}
export function cleanupDigest(docs,plan,database){
  // Digest plan and all scoped data except timestamps, not just changed fields; an admin edit warrants review.
  const relevant=Object.fromEntries(Object.entries(docs).map(([c,rows])=>[c,rows.map(row=>Object.fromEntries(Object.entries(row).filter(([k])=>!['createdAt','updatedAt'].includes(k))))]));
  return hash(encode({database,relevant,plan,version:1}));
}
function outside(v){return v!==''&&(isAbsolute(v)||v==='..'||v.startsWith('..'+sep));}
export function backup(folder,database,docs,digest){
  const root=realpathSync(process.cwd());
  if(!outside(relative(root,resolve(folder))))throw new Error('Backup directory must be outside checkout');
  mkdirSync(folder,{recursive:true});
  const actual=realpathSync(folder);
  if(!outside(relative(root,actual)))throw new Error('Backup directory must be outside checkout');
  const collections=[];
  for(const [collection,rows] of Object.entries(docs)){
    const body=encode(rows), path=join(actual,collection+'.ejson');
    writeFileSync(path,body,{flag:'wx',mode:0o600});
    const read=readFileSync(path,'utf8');
    if(read!==body||BSON.EJSON.parse(read,{relaxed:false}).length!==rows.length)throw new Error('Backup verification failed: '+collection);
    collections.push({collection,count:rows.length,sha256:hash(read)});
  }
  const body=JSON.stringify({database,digest,createdAt:new Date().toISOString(),collections},null,2);
  const manifest=join(actual,'manifest.json');writeFileSync(manifest,body,{flag:'wx',mode:0o600});
  if(readFileSync(manifest,'utf8')!==body)throw new Error('Backup manifest verification failed');
  return collections;
}
async function snapshot(db,session){
  // Scope reads to known public keys and CMS records. Never read private or secret settings.
  const filters={sitesettings:{key:{$in:Object.keys(settings)},isPublic:true,isSecret:false},homepagesections:{key:{$in:homeKeys}},navigationmenus:{key:'utility'},navigationitems:{menuKey:'utility'}};
  const docs={};
  for(const [collection,filter] of Object.entries(filters))docs[collection]=await db.collection(collection).find(filter,{session}).sort({_id:1}).toArray();
  return docs;
}
async function main(){
 const args=process.argv.slice(2), get=k=>args.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3);
 if(args.some(a=>!/^--(?:database|expect-digest|backup-dir)=/.test(a)&&a!=='--apply'))throw new Error('Unknown flag');
 const apply=args.includes('--apply'), database=get('database'), expected=get('expect-digest'), folder=get('backup-dir');
 if(!database||!/^[A-Za-z0-9_-]+$/.test(database)||!process.env.MONGODB_URI)throw new Error('Explicit --database and temporary MONGODB_URI required');
 if(apply&&(!expected||!(/^[a-f0-9]{64}$/.test(expected))||!folder))throw new Error('--apply requires --expect-digest and --backup-dir outside repository');
 const client=new MongoClient(process.env.MONGODB_URI,{serverSelectionTimeoutMS:15000});
 try{
  await client.connect();const db=client.db(database),session=client.startSession();
  try{
   session.startTransaction({readConcern:{level:'snapshot'},writeConcern:{w:'majority'},readPreference:'primary'});
   const docs=await snapshot(db,session),plan=planCleanup(docs),digest=cleanupDigest(docs,plan,database);
   const summary={database,mode:apply?'apply':'dry-run',digest,proposedChanges:plan.map(({collection,label,field,before,after})=>({
     collection,label,field,...(Array.isArray(before)?{exactMatchedOrReplaced:before.filter(v=>!after.some(a=>eq(a,v))).length,remaining:after.length}:{action:after===''?'clear':field==='status'?'deactivate':'replace exact seed wording'})
   }))};
   if(!apply){await session.abortTransaction();console.log(JSON.stringify(summary,null,2));return;}
   if(digest!==expected)throw new Error('Scope/plan changed; rerun preview and review new digest');
   if(!plan.length)throw new Error('No exact seed matches; nothing written');
   const manifest=backup(resolve(folder),database,docs,digest), now=new Date();
   for(const c of plan){
     const filter={_id:c.id,[c.field]:c.before};
     if(c.collection==='sitesettings')Object.assign(filter,{isPublic:true,isSecret:false});
     const result=await db.collection(c.collection).updateOne(filter,{$set:{[c.field]:c.after,updatedAt:now}},{session});
     if(result.matchedCount!==1||result.modifiedCount!==1)throw new Error('Record changed during cleanup: '+c.label+' '+c.field);
   }
   await session.commitTransaction();
   for(const c of plan){
     if(!await db.collection(c.collection).findOne({_id:c.id,[c.field]:c.after},{projection:{_id:1}}))throw new Error('Post-commit verification failed: '+c.label+' '+c.field);
   }
   console.log(JSON.stringify({...summary,verified:true,backup:manifest},null,2));
  }catch(err){if(session.inTransaction())await session.abortTransaction();throw err;}finally{await session.endSession();}
 }finally{await client.close();}
}
if(process.argv[1]&&resolve(process.argv[1])===resolve(fileURLToPath(import.meta.url)))main().catch(e=>{console.error(e.message);process.exitCode=1;});
