import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {ObjectId,BSON} from 'mongodb';
import {preparedUgcCandidates,planUgcCanonicalIdentities,ugcRegistryDigest} from './import-ugc-registry-identities.mjs';
const hash=x=>createHash('sha256').update(BSON.EJSON.stringify(x,{relaxed:false})).digest('hex');

// Pinned before extraction from the original CLI implementation. Exact
// synthetic plan values and ordering matter, not merely candidate counts.
test('shared UGC intake policy preserves original reviewed source, plans and digest byte-for-byte',()=>{
 const source=preparedUgcCandidates();
 assert.equal(source.candidates.length,1305);
 assert.equal(hash(source),'e205389f8a11a5b2aef65597975571c5d5f1434b5201a46c8ac5e10f23913a9e');
 let serial=1;
 const ids=()=>new ObjectId('0'.repeat(18)+(serial++).toString(16).padStart(6,'0'));
 const fixture={colleges:[],states:[],cities:[],rankings:[]};
 for(const c of source.candidates){
  let state=fixture.states.find(x=>x.name===c.city.state);
  if(!state){state={_id:ids(),name:c.city.state,status:'active'};fixture.states.push(state);}
  if(!fixture.cities.some(x=>x.name===c.city.city&&String(x.state)===String(state._id)))fixture.cities.push({_id:ids(),name:c.city.city,state:state._id,stateName:state.name,status:'active'});
 }
 const first=planUgcCanonicalIdentities(fixture,100);
 assert.equal(hash(first),'530c68854c937eb81fa8393d5b6bc91b6c1f326ffe469792f5d44751a82620a3');
 fixture.colleges.push({_id:ids(),name:'Renamed editor record',aliases:[first.selected[0].name],status:'archived',isDeleted:true},first.selected[1].profile);
 fixture.rankings.push({_id:ids(),collegeName:first.selected[2].name,status:'archived'});
 const collisions=planUgcCanonicalIdentities(fixture,100);
 assert.equal(hash(collisions),'a75bb75e4e7ce29c475cd8a1ecddf8ac5b1a56db2903ba11f2125b845aebb7f1');
 assert.equal(ugcRegistryDigest(collisions,fixture,'synthetic'),'faa956f4aee526515588c2f24bf22708baa41c82b16c5eda6f668e6cb5e086ed');
});
