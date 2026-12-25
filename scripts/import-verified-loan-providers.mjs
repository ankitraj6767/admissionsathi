/** Identity-only verified provider importer. Dry run is default; no external network reads. */
import { readFileSync, mkdirSync, writeFileSync, realpathSync } from 'node:fs';
import { resolve, join, relative, isAbsolute, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { MongoClient, ObjectId, BSON } from 'mongodb';
import { z } from 'zod';
import financeModels from '../src/db/models/finance.model.ts';
import trust from '../src/lib/finance/catalogue-trust.ts';
const { LoanProvider } = financeModels;
const { isDemoLoanProvider } = trust;
const hash = body => createHash('sha256').update(body).digest('hex');
const encode = value => BSON.EJSON.stringify(value,{relaxed:false});
const canonical = value => String(value??'').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g,'');
const classificationSource='https://www.financialservices.gov.in/public-sector-banks';

// Reviewed exact identities and stable bank information URLs; aliases are
// collision blockers only. They NEVER authorize matching or overwriting a row.
const identities = {
  'state-bank-of-india': {name:'State Bank of India',sourceUrl:'https://sbi.bank.in/web/student-platform/sbi-student-loan-scheme',sourceAccess:'issuer-indexed',aliases:['SBI','State Bank'],hosts:['sbi.bank.in','sbi.co.in','onlinesbi.sbi']},
  'punjab-national-bank': {name:'Punjab National Bank',sourceUrl:'https://pnb.bank.in/CF_education_loan.aspx',sourceAccess:'issuer-page',aliases:['PNB'],hosts:['pnb.bank.in','pnbindia.in']},
  'bank-of-baroda': {name:'Bank of Baroda',sourceUrl:'https://bankofbaroda.bank.in/loans/education-loan',sourceAccess:'issuer-page',aliases:['BOB','Baroda Bank'],hosts:['bankofbaroda.bank.in','bankofbaroda.in','bankofbaroda.co.in']},
  'canara-bank': {name:'Canara Bank',sourceUrl:'https://www.canarabank.bank.in/pages/pradhan-mantri-vidyalaxmi-scheme',sourceAccess:'issuer-page',aliases:['Canara'],hosts:['canarabank.bank.in','canarabank.com']},
  'union-bank-of-india': {name:'Union Bank of India',sourceUrl:'https://www.unionbankofindia.bank.in/en/listing/education-loan',sourceAccess:'issuer-page',aliases:['Union Bank','UBI'],hosts:['unionbankofindia.bank.in','unionbankofindia.co.in']},
  'indian-bank': {name:'Indian Bank',sourceUrl:'https://indianbank.bank.in/en/education-loan',sourceAccess:'issuer-page',aliases:['Indian Bank Ltd'],hosts:['indianbank.bank.in','indianbank.in','indianbank.co.in']},
  'central-bank-of-india': {name:'Central Bank of India',sourceUrl:'https://centralbank.bank.in/en/cent-vidyarthi',sourceAccess:'issuer-page',aliases:['Central Bank','CBI'],hosts:['centralbank.bank.in','centralbankofindia.co.in']},
};

const schema=z.object({
  schemaVersion:z.literal(1),retrievedOn:z.literal('2026-12-26'),
  classificationSource:z.literal(classificationSource),scope:z.literal('identity-only'),
  providers:z.array(z.object({
    slug:z.string(),name:z.string(),providerType:z.literal('Public Bank'),
    sourceUrl:z.string().url(),sourceAccess:z.enum(['issuer-indexed','issuer-page']),
    sourceNote:z.string().min(12).max(600),
  }).strict()).min(5).max(8),
}).strict();
const reviewedManifest=schema.parse(JSON.parse(readFileSync(new URL('../data/verified/loan-providers-1.json',import.meta.url),'utf8')));

export function validateLoanProviderCohort(input,now=new Date()){
  const data=schema.parse(input);
  const today=new Date(now.getTime()+330*60000).toISOString().slice(0,10);
  if(data.retrievedOn>today)throw new Error('Future retrieval date');
  const seen=new Set();
  for(const row of data.providers){
    const approved=Object.hasOwn(identities,row.slug)?identities[row.slug]:null;
    const reviewed=reviewedManifest.providers.find(r=>r.slug===row.slug);
    if(!approved||!reviewed||seen.has(row.slug)||row.name!==approved.name||row.sourceUrl!==approved.sourceUrl
      ||row.sourceAccess!==approved.sourceAccess||row.sourceNote!==reviewed.sourceNote)throw new Error('Unreviewed or duplicate exact lender identity: '+row.slug);
    seen.add(row.slug);
    if(!row.sourceNote.endsWith('Identity and education-loan information only; terms not verified.'))throw new Error('Identity-only source scope missing');
    const u=new URL(row.sourceUrl);
    if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash)throw new Error('Unsafe bank evidence URL');
  }
  return data;
}

function hasKnownBankHost(url,hosts){
  try{const u=new URL(url);return hosts.some(host=>u.hostname===host||u.hostname.endsWith('.'+host));}
  catch{return false;}
}
function identityCollision(row,evidence){
  const known=identities[evidence.slug], aliases=[known.name,evidence.slug,...known.aliases].map(canonical);
  return [row.name,row.slug].some(value=>aliases.includes(canonical(value)))
    || hasKnownBankHost(row.sourceUrl,known.hosts) || hasKnownBankHost(row.applyUrl,known.hosts);
}
const deterministicId=slug=>new ObjectId(hash('verified-loan-provider-identity-v1:'+slug).slice(0,24));
const forbiddenTerms=['interestRateMin','interestRateMax','maxLoanAmount','maxLoanAmountWithoutCollateral','collateralRequiredAbove',
  'processingFeePercent','processingFeeNote','moratoriumMonths','maxTenureYears','processingTimeDays','coversAbroad','rating',
  'eligibilityHtml','applyUrl','detailsHtml'];
export function planLoanProviders(input,docs,now=new Date()){
  const data=validateLoanProviderCohort(input,now),planned=[],skipped=[];
  const epoch=new Date(0);
  for(const row of data.providers){
    const matches=docs.loanproviders.filter(r=>identityCollision(r,row)||String(r._id)===String(deterministicId(row.slug)));
    if(matches.length){
      const demo=matches.some(r=>isDemoLoanProvider(r));
      skipped.push({slug:row.slug,name:row.name,reason:demo?'Known demonstration record collision; preserve original and require separate manual review':'Existing lender identity/alias/domain/ID or slug collision; preserve all records'});
      continue;
    }
    const provider={_id:deterministicId(row.slug),name:row.name,slug:row.slug,providerType:row.providerType,
      summary:'Public-sector bank with official education-loan information. Check the bank’s current written requirements and terms.',
      sourceUrl:row.sourceUrl,sourceRetrievedAt:new Date(data.retrievedOn+'T00:00:00.000Z'),
      sourceNote:row.sourceNote,sourceScope:data.scope,documentsRequired:[],faqs:[],
      isFeatured:false,displayOrder:0,status:'published',isDeleted:false,createdAt:epoch,updatedAt:epoch};
    if(forbiddenTerms.some(key=>Object.hasOwn(provider,key)))throw new Error('Unexpected loan terms in identity-only plan');
    const error=new LoanProvider(provider).validateSync();
    if(error)throw new Error('Loan provider model validation: '+error.message);
    // Raw explicit insert avoids model defaults (notably boolean false) becoming
    // an unsupported negative claim. Validation above is not a mutation.
    planned.push(provider);
  }
  return {planned,skipped};
}

export function loanProviderDigest(data,docs,plan,database){
  // Entire provider snapshot is bounded to public catalogue collection (including
  // protected drafts/deleted rows), not operational user/lead/history collections.
  return hash(encode({version:1,database,source:data,snapshot:docs.loanproviders,plan}));
}

export function backupLoanProviderSnapshot(folderArg,database,docs,digest){
  const root=realpathSync(process.cwd()),outside=folder=>{
    const rel=relative(root,folder);
    return rel!==''&&(isAbsolute(rel)||rel==='..'||rel.startsWith('..'+sep));
  };
  const folder=resolve(folderArg);
  if(!outside(folder))throw new Error('Backup directory must be outside repository');
  mkdirSync(folder,{recursive:true});
  const actual=realpathSync(folder);
  if(!outside(actual))throw new Error('Backup directory must be outside repository');
  const body=encode(docs.loanproviders),filename=join(actual,'loanproviders.ejson');
  writeFileSync(filename,body,{flag:'wx',mode:0o600});
  const verified=readFileSync(filename,'utf8');
  if(verified!==body||BSON.EJSON.parse(verified,{relaxed:false}).length!==docs.loanproviders.length)throw new Error('Backup verification failed');
  const manifest={database,digest,createdAt:new Date().toISOString(),collections:[{collection:'loanproviders',count:docs.loanproviders.length,sha256:hash(verified)}]};
  const manifestPath=join(actual,'manifest.json'),encoded=JSON.stringify(manifest,null,2);
  writeFileSync(manifestPath,encoded,{flag:'wx',mode:0o600});
  if(readFileSync(manifestPath,'utf8')!==encoded)throw new Error('Backup manifest verification failed');
  return manifest.collections;
}

export async function runLoanProviderImportTransaction({db,session,data,database,apply=false,expected,folder}){
  if(apply&&(!expected||!/^[a-f0-9]{64}$/.test(expected)||!folder))throw new Error('--apply requires --expect-digest and --backup-dir outside repository');
  const approved=validateLoanProviderCohort(data);
  try{
    const collection=db.collection('loanproviders');
    if(apply){
      const indexes=await collection.indexes();
      if(!indexes.some(i=>i.unique&&!i.sparse&&!i.partialFilterExpression&&JSON.stringify(i.key)===JSON.stringify({slug:1})))throw new Error('Required unique loan-provider slug index missing');
    }
    session.startTransaction({readConcern:{level:'snapshot'},writeConcern:{w:'majority'},readPreference:'primary'});
    const docs={loanproviders:await collection.find({},{session}).sort({_id:1}).toArray()};
    const plan=planLoanProviders(approved,docs),digest=loanProviderDigest(approved,docs,plan,database);
    const summary={database,mode:apply?'apply':'dry-run',digest,scope:'identity-only',newProviders:plan.planned.map(r=>({name:r.name,slug:r.slug,sourceUrl:r.sourceUrl})),skipped:plan.skipped};
    if(!apply){await session.abortTransaction();return summary;}
    if(digest!==expected)throw new Error('Snapshot/source/plan changed; review a new dry-run digest');
    if(!plan.planned.length)throw new Error('No new provider identities; nothing written');
    const backup=backupLoanProviderSnapshot(folder,database,docs,digest),now=new Date();
    const rows=plan.planned.map(row=>({...row,createdAt:now,updatedAt:now}));
    if((await collection.insertMany(rows,{session,ordered:true})).insertedCount!==rows.length)throw new Error('Unexpected insert count');
    await session.commitTransaction();
    const inserted=await collection.find({_id:{$in:rows.map(r=>r._id)}}).toArray();
    if(inserted.length!==rows.length||!rows.every(expectedRow=>{
      const actual=inserted.find(r=>String(r._id)===String(expectedRow._id));
      return actual&&actual.slug===expectedRow.slug&&actual.name===expectedRow.name&&actual.providerType===expectedRow.providerType
        &&actual.sourceScope==='identity-only'&&actual.sourceUrl===expectedRow.sourceUrl&&actual.status==='published'
        &&actual.isDeleted===false&&forbiddenTerms.every(key=>!Object.hasOwn(actual,key));
    }))throw new Error('Committed insert verification did not match the identity-only plan; inspect before retry');
    return {...summary,verifiedInserted:true,backup};
  }catch(error){if(session.inTransaction())await session.abortTransaction();throw error;}
}

async function main(){
  const args=process.argv.slice(2),get=key=>args.find(a=>a.startsWith('--'+key+'='))?.slice(key.length+3);
  if(args.some(a=>!/^--(?:file|database|expect-digest|backup-dir)=/.test(a)&&a!=='--apply'&&a!=='--validate-only'))throw new Error('Unknown flag');
  const data=validateLoanProviderCohort(JSON.parse(readFileSync(get('file')??'data/verified/loan-providers-1.json','utf8')));
  const apply=args.includes('--apply');
  if(args.includes('--validate-only')){
    if(apply)throw new Error('--validate-only cannot be combined with --apply');
    console.log(JSON.stringify({validated:data.providers.length,scope:data.scope,retrievedOn:data.retrievedOn}));return;
  }
  const database=get('database'),expected=get('expect-digest'),folder=get('backup-dir');
  if(!database||!/^[A-Za-z0-9_-]+$/.test(database)||!process.env.MONGODB_URI)throw new Error('Explicit --database and temporary MONGODB_URI required');
  if(apply&&(!expected||!/^[a-f0-9]{64}$/.test(expected)||!folder))throw new Error('--apply requires --expect-digest and --backup-dir outside repository');
  const client=new MongoClient(process.env.MONGODB_URI,{serverSelectionTimeoutMS:15000});
  try{
    await client.connect();
    const session=client.startSession();
    try{console.log(JSON.stringify(await runLoanProviderImportTransaction({db:client.db(database),session,data,database,apply,expected,folder}),null,2));}
    finally{await session.endSession();}
  }finally{await client.close();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)main().catch(e=>{console.error(e.message);process.exitCode=1;});
