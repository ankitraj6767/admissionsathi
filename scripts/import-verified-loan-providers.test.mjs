import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync,mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ObjectId,BSON } from 'mongodb';
import {
  validateLoanProviderCohort,planLoanProviders,loanProviderDigest,backupLoanProviderSnapshot,runLoanProviderImportTransaction,
} from './import-verified-loan-providers.mjs';
const input=JSON.parse(readFileSync('data/verified/loan-providers-1.json','utf8'));
const fields=['interestRateMin','interestRateMax','maxLoanAmount','maxLoanAmountWithoutCollateral','collateralRequiredAbove',
  'processingFeePercent','processingFeeNote','moratoriumMonths','maxTenureYears','processingTimeDays','coversAbroad','rating','applyUrl','eligibilityHtml','detailsHtml'];
const oid=()=>new ObjectId();
test('all seven reviewed lender identities remain source-linked and leave financial terms genuinely absent',()=>{
  assert.equal(validateLoanProviderCohort(input).providers.length,7);
  const docs={loanproviders:[]},plan=planLoanProviders(input,docs);
  assert.equal(plan.planned.length,7);assert.deepEqual(plan.skipped,[]);
  for(const row of plan.planned){
    const reviewed=input.providers.find(i=>i.slug===row.slug);
    assert.equal(row.name,reviewed.name);assert.equal(row.sourceUrl,reviewed.sourceUrl);
    assert.equal(row.providerType,'Public Bank');assert.equal(row.sourceScope,'identity-only');
    assert.equal(row.sourceRetrievedAt.toISOString(),'2026-12-26T00:00:00.000Z');
    assert.equal(row.status,'published');assert.equal(row.isDeleted,false);assert.equal(row.isFeatured,false);
    assert.deepEqual(row.documentsRequired,[]);assert.deepEqual(row.faqs,[]);
    for(const field of fields)assert.equal(Object.hasOwn(row,field),false,field);
  }
  assert.equal(docs.loanproviders.length,0);
});
test('strict exact reviewed identities, source URLs, scope and source notes reject spoofing or terms',()=>{
  for(const modify of [
    d=>d.providers[0].sourceUrl='https://sbi.bank.in.evil.test/',
    d=>d.providers[0].sourceUrl='https://sbi.bank.in/unreviewed',
    d=>d.providers[0].name='Unverified Bank',
    d=>d.providers[0].slug='other',
    d=>d.providers[0].sourceNote='Unreviewed claim with rates',
    d=>d.providers[0].providerType='Private Bank',
    d=>d.providers[0].interestRateMin=1,
    d=>d.providers[0].coversAbroad=false,
    d=>d.providers[0].applyUrl='https://evil.test/',
    d=>d.scope='verified-terms',
    d=>d.providers.push({...d.providers[0]}),
  ]){const altered=structuredClone(input);modify(altered);assert.throws(()=>validateLoanProviderCohort(altered));}
  assert.throws(()=>validateLoanProviderCohort(input,new Date('2026-12-25T00:00:00Z')),/Future/);
});
test('protects exact existing, archived aliases, old official domains and demo slug collision without repurposing records',()=>{
  const docs={loanproviders:[
    {_id:oid(),name:'State Bank of India',slug:'state-bank-of-india',interestRateMin:9.5,status:'published'},
    {_id:oid(),name:'PNB',slug:'other-pnb',status:'archived',isDeleted:true},
    {_id:oid(),name:'Old bank record',slug:'other-baroda',applyUrl:'https://www.bankofbaroda.in/old',status:'draft'},
    {_id:oid(),name:'Fake profile',slug:'canara-bank',detailsHtml:'<p>Demonstration data — figures shown are illustrative samples for development and must be replaced with verified information before production use.</p>',interestRateMin:3,status:'draft'},
    {_id:oid(),name:'Bharat Sampann Bank',slug:'bharat-sampann-bank',interestRateMin:8.05,status:'draft'},
  ]};
  const original=encode(docs),plan=planLoanProviders(input,docs);
  assert.equal(plan.planned.length,3);
  assert.deepEqual(plan.planned.map(r=>r.slug),['union-bank-of-india','indian-bank','central-bank-of-india']);
  assert.ok(plan.skipped.find(r=>r.slug==='canara-bank').reason.includes('demonstration'));
  assert.equal(encode(docs),original);
  const repeat=planLoanProviders(input,{loanproviders:[...docs.loanproviders,...plan.planned]});
  assert.equal(repeat.planned.length,0);assert.equal(repeat.skipped.length,7);
});
const encode=x=>BSON.EJSON.stringify(x,{relaxed:false});
test('digest depends on source, every protected provider row and destination; verified backup is append-only',()=>{
  const docs={loanproviders:[{_id:oid(),name:'Existing',slug:'existing',interestRateMin:4,status:'archived'}]},plan=planLoanProviders(input,docs);
  const digest=loanProviderDigest(input,docs,plan,'test');
  assert.equal(digest,loanProviderDigest(input,docs,planLoanProviders(input,docs),'test'));
  assert.notEqual(digest,loanProviderDigest(input,docs,plan,'other'));
  const edited={loanproviders:[{...docs.loanproviders[0],interestRateMin:8}]};
  assert.notEqual(digest,loanProviderDigest(input,edited,planLoanProviders(input,edited),'test'));
  const folder=mkdtempSync(join(tmpdir(),'verified-loan-provider-test-'));
  const manifest=backupLoanProviderSnapshot(folder,'test',docs,digest);
  assert.equal(manifest.length,1);
  const snapshot=BSON.EJSON.parse(readFileSync(join(folder,'loanproviders.ejson'),'utf8'),{relaxed:false});
  assert.equal(String(snapshot[0]._id),String(docs.loanproviders[0]._id));
  assert.throws(()=>backupLoanProviderSnapshot(folder,'test',docs,digest),/EEXIST/);
});
test('default transaction preview reads one snapshot and aborts without writes',async()=>{
  const events=[];let active=false;
  const session={startTransaction(options){active=true;assert.equal(options.readConcern.level,'snapshot');events.push('start');},async abortTransaction(){active=false;events.push('abort');},inTransaction(){return active;},async commitTransaction(){assert.fail('dry run commit');}};
  const db={collection(name){assert.equal(name,'loanproviders');return{
    find(query,opts){assert.deepEqual(query,{});assert.equal(opts.session,session);assert.equal(active,true);events.push('read');return{sort(order){assert.deepEqual(order,{_id:1});return{async toArray(){return [];}};}};},
    insertMany(){assert.fail('dry run insert');},updateOne(){assert.fail('dry run update');},deleteMany(){assert.fail('dry run delete');},indexes(){assert.fail('dry run index check');},
  };}};
  const result=await runLoanProviderImportTransaction({db,session,data:input,database:'test'});
  assert.equal(result.mode,'dry-run');assert.equal(result.newProviders.length,7);
  assert.deepEqual(events,['start','read','abort']);assert.equal(active,false);
  await assert.rejects(runLoanProviderImportTransaction({db,session,data:input,database:'test',apply:true}),/requires/);
});

test('mock apply refuses mismatched digest before backup or writes, then inserts only reviewed identities after verified private backup',async()=>{
  const rows=[],events=[];
  let active=false;
  const session={startTransaction(){active=true;events.push('start');},async abortTransaction(){active=false;events.push('abort');},inTransaction(){return active;},async commitTransaction(){active=false;events.push('commit');}};
  let folder;
  const collection={
    async indexes(){return[{unique:true,key:{slug:1}}];},
    find(query,opts){
      if(opts?.session){
        assert.equal(opts.session,session);assert.equal(active,true);
        return{sort(){return{async toArray(){return [...rows];}};}};
      }
      assert.equal(active,false);
      return{async toArray(){return rows.filter(r=>query._id.$in.some(id=>String(id)===String(r._id)));}};
    },
    async insertMany(docs,opts){
      assert.equal(opts.session,session);assert.equal(active,true);assert.equal(opts.ordered,true);
      const backup=BSON.EJSON.parse(readFileSync(join(folder,'loanproviders.ejson'),'utf8'),{relaxed:false});
      assert.equal(backup.length,0);
      assert.ok(readFileSync(join(folder,'manifest.json'),'utf8').includes('loanproviders'));
      events.push('insert');rows.push(...docs);return{insertedCount:docs.length};
    },
    updateOne(){assert.fail('must never update existing records');},deleteMany(){assert.fail('must never delete existing records');},
  };
  const db={collection(name){assert.equal(name,'loanproviders');return collection;}};
  const preview=await runLoanProviderImportTransaction({db,session,data:input,database:'test'});
  folder=mkdtempSync(join(tmpdir(),'loan-providers-mock-bad-'));
  await assert.rejects(runLoanProviderImportTransaction({db,session,data:input,database:'test',apply:true,expected:'a'.repeat(64),folder}),/changed/);
  assert.equal(rows.length,0);assert.throws(()=>readFileSync(join(folder,'manifest.json')),/ENOENT/);
  folder=mkdtempSync(join(tmpdir(),'loan-providers-mock-apply-'));
  const applied=await runLoanProviderImportTransaction({db,session,data:input,database:'test',apply:true,expected:preview.digest,folder});
  assert.equal(applied.verifiedInserted,true);assert.equal(rows.length,7);
  assert.deepEqual(events.slice(-3),['start','insert','commit']);
  assert.ok(rows.every(r=>fields.every(f=>!Object.hasOwn(r,f))));
  const repeat=await runLoanProviderImportTransaction({db,session,data:input,database:'test'});
  assert.equal(repeat.newProviders.length,0);assert.equal(repeat.skipped.length,7);
});
