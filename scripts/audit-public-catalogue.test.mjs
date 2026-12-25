import test from 'node:test';
import assert from 'node:assert/strict';
import { AUDIT_SECTIONS, auditPublicCatalogue } from './audit-public-catalogue.mjs';

test('audit uses only bounded count operations on public catalogue collections', async () => {
    const calls=[];
    const db={collection(name){return {async countDocuments(filter,options){
        calls.push({name,filter,options}); return 7;
    }};}};
    const result=await auditPublicCatalogue(db);
    assert.ok(calls.length>20);
    assert.ok(calls.every(call=>call.options.maxTimeMS===8000));
    assert.ok(calls.every(call=>!['users','leads','bookings','auditlogs','notifications'].includes(call.name)));
    assert.equal(result.colleges.published,7);
    assert.equal(result.loanproviders.exactDemoIdentityOrMarker,7);
});

test('source presence, recorded metric and exact demo markers have distinct audit keys', () => {
    const colleges=AUDIT_SECTIONS.find(x=>x.collection==='colleges').counts;
    assert.ok(colleges.withNirfSourceNote);
    assert.ok(colleges.recordedMinimumFee);
    assert.notDeepEqual(colleges.withNirfSourceNote,colleges.recordedMinimumFee);
    assert.equal(colleges.published.status,'published');
    assert.equal(colleges.exactDemoMarker.dataSourceNote.startsWith('Demonstration data'),true);
});

test('failure does not silently become zero counts', async () => {
    const db={collection(){return {countDocuments:async()=>{throw new Error('database unavailable');}};}};
    await assert.rejects(()=>auditPublicCatalogue(db),/database unavailable/);
});
