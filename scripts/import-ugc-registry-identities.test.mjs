import test from 'node:test';
import assert from 'node:assert/strict';
import {ObjectId,BSON} from 'mongodb';
import {validateUgcRegistrySnapshot,preparedUgcCandidates,sourcePostalCity,planUgcCanonicalIdentities,ugcRegistryDigest} from './import-ugc-registry-identities.mjs';

const source=validateUgcRegistrySnapshot();
const prepared=preparedUgcCandidates();
const fixture=()=>{
  const states=[],cities=[];
  for(const c of prepared.candidates){
    let state=states.find(s=>s.name===c.city.state);
    if(!state){state={_id:new ObjectId(),name:c.city.state,status:'active'};states.push(state);}
    if(!cities.some(x=>x.name===c.city.city&&String(x.state)===String(state._id)))cities.push({_id:new ObjectId(),name:c.city.city,state:state._id,stateName:state.name,status:'active'});
  }
  return {colleges:[],states,cities,rankings:[]};
};
test('pinned public source row integrity and source/precheck distinction',()=>{
  assert.equal(source.length,2807);assert.equal(prepared.candidates.length,1305);
  assert.equal(prepared.candidates.filter(c=>c.row.kind==='college').length,986);
  assert.equal(prepared.candidates.filter(c=>c.row.kind==='university').length,319);
  assert.equal(prepared.sourceOnly.length+prepared.candidates.length,2807);
  const candidate=prepared.candidates.find(c=>c.row.kind==='college');
  assert(candidate?.city.pin.match(/^\d{6}$/));assert(candidate.city.addressAtom.includes(candidate.city.city));assert.equal(candidate.website,null);
  assert.equal(sourcePostalCity({...candidate.row,address:'District '+candidate.city.city}),null);
  assert.equal(sourcePostalCity({...candidate.row,address:'Road named after '+candidate.city.city}),null);
});
test('bounded insert-only review drafts omit unreliable marketing/admission metrics and never mutate snapshot',()=>{
  const docs=fixture(), before=BSON.EJSON.stringify(docs,{relaxed:false}), plan=planUgcCanonicalIdentities(docs,100);
  assert.equal(plan.selected.length,100);
  assert(plan.eligibleCount>=1000);
  for(const selected of plan.selected){
    const p=selected.profile;
    assert.equal(p.status,'in_review');assert.equal(p.isVerified,false);assert(!('publishedAt' in p));
    assert.deepEqual(p.categories,[]);assert.deepEqual(p.approvals,[]);assert.deepEqual(p.courses,[]);assert.deepEqual(p.examsAccepted,[]);assert.deepEqual(p.gallery,[]);assert.deepEqual(p.ranking,{});assert.deepEqual(p.feeRange,{currency:'INR'});assert.deepEqual(p.rating,{count:0});
    assert.equal(p.pincode,selected.addressAtom.replace(/.*?(\d{3}\s?\d{3})\s*$/,'$1').replace(/\s/g,'').match(/^\d{6}$/)?.[0]??p.pincode);
    assert(p.dataSourceNote.includes(selected.sourceId));assert(p.dataSourceNote.includes(selected.sourceUrl));assert(p.dataSourceNote.length<=400);
  }
  assert.equal(BSON.EJSON.stringify(docs,{relaxed:false}),before);
  assert.throws(()=>planUgcCanonicalIdentities(docs,101));
});
test('skips protected aliases, historic rank identities, source marker, inactive or ambiguous geography and reruns',()=>{
  const docs=fixture(),plan=planUgcCanonicalIdentities(docs,6);
  const selected=plan.selected;
  docs.colleges.push({_id:new ObjectId(),name:'Renamed editor record',aliases:[selected[0].name],status:'archived',isDeleted:true});
  docs.rankings.push({_id:new ObjectId(),collegeName:selected[1].name});
  docs.colleges.push({_id:new ObjectId(),name:'Other edited record',dataSourceNote:'UGC registry source '+selected[2].sourceId+'; retrieved old',status:'draft'});
  docs.colleges.push(selected[3].profile);
  const next=planUgcCanonicalIdentities(docs,6);
  for(const s of selected.slice(0,4))assert(next.skippedDetails.some(row=>row.sourceId===s.sourceId&&row.reason==='protected_existing_identity_or_ranking'));
  const inactive=fixture();inactive.states.find(s=>s.name===selected[4].state).status='inactive';
  assert(planUgcCanonicalIdentities(inactive,6).skippedDetails.some(r=>r.sourceId===selected[4].sourceId&&r.reason==='missing_ambiguous_or_inactive_state'));
  const ambiguous=fixture();const city=ambiguous.cities.find(c=>c.name===selected[5].city&&c.stateName===selected[5].state);ambiguous.cities.push({...city,_id:new ObjectId()});
  assert(planUgcCanonicalIdentities(ambiguous,6).skippedDetails.some(r=>r.sourceId===selected[5].sourceId&&r.reason==='missing_ambiguous_or_inactive_city'));
});
test('digest binds database, live identities and exact selected batch',()=>{
  const docs=fixture(),plan=planUgcCanonicalIdentities(docs,3);
  const digest=ugcRegistryDigest(plan,docs,'admissionssathi');
  assert.equal(digest,ugcRegistryDigest(plan,docs,'admissionssathi'));
  assert.notEqual(digest,ugcRegistryDigest(plan,docs,'other_database'));
  assert.notEqual(digest,ugcRegistryDigest(planUgcCanonicalIdentities(docs,4),docs,'admissionssathi'));
  docs.colleges.push({_id:new ObjectId(),name:'Editor protected profile'});
  assert.notEqual(digest,ugcRegistryDigest(plan,docs,'admissionssathi'));
});
