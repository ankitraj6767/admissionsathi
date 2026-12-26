import test from 'node:test';
import assert from 'node:assert/strict';
import { ObjectId } from 'mongodb';
import { reviewedProfiles, planNmcPgReferences } from './import-nmc-pg-programme-references.mjs';
import * as reviewModule from '../src/lib/admin/nmc-pg-reference-review.ts';
const { compareNmcReferences, NMC_REVIEW_SOURCE_ROWS } = reviewModule.default ?? reviewModule;

const makeCollege = ({ identity: i }) => ({
    _id: new ObjectId(), name: i.name, cityName: i.city, stateName: i.state, ownership: i.ownership,
    status: 'published', isDeleted: false, contact: { website: i.website }, dataSourceNote: i.exactSourceMarker,
});
const fixture = () => ({ colleges: reviewedProfiles.map(makeCollege), registry: [], courses: [], coursecategories: [], collegecourses: [] });
function verifyParity(docs) {
    const plan = planNmcPgReferences(docs);
    const review = compareNmcReferences(docs.colleges, docs.registry);
    assert.equal(review.matchedProfiles, plan.summary.matchedProfiles);
    assert.equal(review.counts.exact, plan.summary.unchanged);
    assert.equal(review.counts.missing, plan.summary.insert);
    assert.equal(review.counts.conflict + review.unexpectedEditionDocs, plan.summary.conflicts);
    assert.equal(review.counts.blocked, NMC_REVIEW_SOURCE_ROWS - plan.summary.matchedSourceRows);
    assert.equal(Object.values(review.counts).reduce((a,b)=>a+b,0),105);
    return review;
}
test('exact importer parity across all 105 rows, initial missing and exact replay', () => {
    const docs=fixture();
    assert.equal(verifyParity(docs).counts.missing,105);
    docs.registry=planNmcPgReferences(docs).insert;
    assert.equal(verifyParity(docs).counts.exact,105);
});
test('stored extra fields, changed values, legacy anchor BSON and unreviewed keys are protected', () => {
    const docs=fixture();
    docs.registry=planNmcPgReferences(docs).insert;
    docs.registry[0]={...docs.registry[0], privateNote:'DO_NOT_EXPOSE'};
    docs.registry[1]={...docs.registry[1], approvedIntakeSnapshot:0};
    docs.registry[2]={...docs.registry[2], institutionReferenceCollegeId:String(docs.registry[2].institutionReferenceCollegeId)};
    docs.registry.push({_id:'nmc-pg-2026-11-06:PRIVATE_UNKNOWN_KEY',note:'DO_NOT_EXPOSE'}, {_id:'nmc-pg-2027-01-01:1'});
    const review=verifyParity(docs);
    assert.equal(review.counts.conflict,3);
    assert.equal(review.unexpectedEditionDocs,1);
    assert.equal(review.storedEditionDocs,106);
    assert.doesNotMatch(JSON.stringify(review),/DO_NOT_EXPOSE|PRIVATE_UNKNOWN_KEY/);
    // The service sends the comparator only an extra-field existence marker.
    const sanitized = docs.registry.map(({privateNote,note,...record}) => privateNote!==undefined||note!==undefined
        ? {...record,__unexpectedDraftFields:true}:record);
    assert.deepEqual(compareNmcReferences(docs.colleges,sanitized),review);

});
test('blocked anchors preserve stored draft key state; archived collision and reviewed alias parity', () => {
    const docs=fixture();
    docs.colleges[0].name='Christian Medical College, Vellore';
    docs.colleges[0].dataSourceNote=docs.colleges[0].dataSourceNote.replace('): ', '), ');
    docs.registry=planNmcPgReferences(docs).insert;
    assert.equal(verifyParity(docs).counts.exact,105);
    docs.colleges.push({...docs.colleges[0], _id:new ObjectId(), status:'archived', isDeleted:true});
    docs.colleges[1].dataSourceNote='private marker edited';
    docs.colleges.splice(2,1);
    const result=verifyParity(docs);
    assert.equal(result.profiles[0].anchor,'ambiguous');
    assert.equal(result.profiles[1].anchor,'fingerprint');
    assert.equal(result.profiles[2].anchor,'missing');
    assert.ok(result.profiles[0].rows.every(row=>row.state==='blocked'&&row.stored));
    assert.doesNotMatch(JSON.stringify(result),/private marker edited/);
});
