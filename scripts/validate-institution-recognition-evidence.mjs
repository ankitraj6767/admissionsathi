import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const read=f=>JSON.parse(readFileSync(new URL('../data/verified/'+f,import.meta.url),'utf8'));
const exactHash='b56f360bc338806064e2b4782d45b99ee64419ba5b5db1ee5b82cdb95a054ee7';
const doc='https://www.ugc.gov.in/pdfnews/5242500_RSPQNo-2584--Annexure-I-University-List.pdf';
const answer='https://sansad.in/getFile/annex/266/AU2584_YwQHEI.pdf?source=pqars#page=1';
const ugc='https://www.ugc.gov.in/universitydetails/university?type=LZ1FUMk6U2JWGNLvhWfVSA%3D%3D';
const norm=s=>s.toLowerCase().replaceAll('&','and').replace(/[^a-z0-9]+/g,'');
const host=s=>{try{const u=new URL(s);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.hostname.replace(/^www\./,''):null;}catch{return null;}};
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export function loadInstitutionRecognitionInputs(){
    return{
        data:read('institution-recognition-evidence-1.json'),
        catalogue:['nirf-2025-cohort.json',...[2,3,4,5].map(n=>'nirf-2025-cohort-'+n+'.json'),...[1,2,3,4,5,6].map(n=>'official-institution-identities-'+n+'.json'),'official-nongovernment-institution-identities-1.json'].flatMap(f=>read(f).institutions),
        sourceRows:Array.from({length:9},(_,i)=>read('ugc-registry/universities-'+String(i+1).padStart(2,'0')+'.json')).flat(),
    };
}
export function validateInstitutionRecognitionEvidence({data,catalogue,sourceRows}){
    assert.equal(data.schemaVersion,1);assert.equal(data.retrievedOn,'2026-12-27');assert.equal(data.naacAnnexureAsOf,'2024-12-18');
    assert.equal(data.naacAnnexureSource,doc);assert.equal(data.parliamentAnswerSource,answer);
    assert.equal(data.annexureSha256,'36eb41a4b370f7474ce5e7a24014c4b49dc44f3f2da8d3479aab5f47665730aa');
    assert.equal(data.institutions.length,99);assert.equal(sourceRows.length,1307);
    const ids=new Set(),keys=new Set(),ugcs=new Set(),aishes=new Set();
    let naacCount=0,annexure=0,certificates=0,ugcCount=0,overlap=0;
    for(const {identity:id,naac:n,ugc:u} of data.institutions){
        const k=JSON.stringify([id.name,id.city,id.state,id.officialWebsite]);
        assert(!ids.has(id.sourceId)&&!keys.has(k));ids.add(id.sourceId);keys.add(k);
        assert(n||u);
        const found=catalogue.filter(c=>id.sourceId===c.sourceId&&id.name===c.name&&id.city===c.city&&id.state===c.state&&id.officialWebsite===c.website);
        assert.equal(found.length,1);
        const profile=found[0];assert.equal(id.sourceKind,profile.rankingSource?'ranked':'issuer');
        assert.equal(id.identitySourceUrl,profile.rankingSource??profile.governmentSource);assert.equal(id.locationSourceUrl,profile.locationSource??null);
        if(n){
            naacCount++;
            assert(['A++','A+','A','B++','B+','B','C','D'].includes(n.grade)&&Number.isFinite(n.cgpa)&&n.cgpa>=0&&n.cgpa<=4);
            assert(date(n.declarationDate));
            assert.equal(norm(n.printedState).replace('chattisgarh','chhattisgarh'),norm(id.state));
            if(n.kind==='parliament-list'){
                annexure++;assert(/^U-\d{4}$/.test(n.aisheId)&&!aishes.has(n.aisheId));aishes.add(n.aisheId);
                if(id.sourceKind==='ranked')assert.equal(id.sourceId.split('-').slice(2).join('-'),n.aisheId);
                assert(Number.isSafeInteger(n.cycle)&&n.cycle>=1&&n.cycle<=8);assert(/^EC\(SC-\d+(?:\.\d+)?\)$/.test(n.committeeRef));
                assert.equal(n.listedAsValidOn,data.naacAnnexureAsOf);assert(n.declarationDate<=n.listedAsValidOn);
                assert.equal(n.validUntil,null,'source list does not print validity end');
                assert(Number.isSafeInteger(n.sourcePage)&&n.sourcePage>=1&&n.sourcePage<=192);
                assert.equal(n.sourceUrl,doc+'#page='+n.sourcePage);assert.equal(n.answerUrl,answer);
            }else{
                assert.equal(n.kind,'institution-certificate');certificates++;
                assert.equal(n.aisheId,null);assert.equal(n.listedAsValidOn,null);assert.equal(n.answerUrl,null);
                assert(date(n.validUntil)&&n.validUntil>=n.declarationDate);
                assert.equal(host(n.sourceUrl),host(id.officialWebsite));
                assert(['IR-O-U-0120','IR-C-C-6380'].includes(id.sourceId));
            }
        }
        if(u){
            ugcCount++;assert(!ugcs.has(u.registryId));ugcs.add(u.registryId);
            assert.equal(u.sourceId,'ugc-university-'+u.registryId);
            assert.equal(u.sourceUrl,ugc);assert.equal(u.retrievedOn,data.retrievedOn);
            const records=sourceRows.filter(x=>x[0]===u.registryId);
            assert.equal(records.length,1);
            const x=records[0];assert.deepEqual([u.printedName,u.address,u.printedState,u.status,u.universityType],[x[1],x[2],x[4],x[5],x[6]]);
            // This is the reviewed source crosswalk, not a fuzzy runtime join.
            assert.equal(norm(u.printedName),norm(id.name));assert.equal(u.printedState.toLowerCase(),id.state.toLowerCase());
            assert(host(x[7])&&host(x[7])===host(id.officialWebsite));assert(norm(u.address).includes(norm(id.city)));
        }
        if(n&&u)overlap++;
    }
    assert.equal(naacCount,61);assert.equal(annexure,59);assert.equal(certificates,2);assert.equal(ugcCount,80);assert.equal(overlap,42);
    assert.equal(createHash('sha256').update(JSON.stringify(data)).digest('hex'),exactHash,'source-reviewed evidence changed');
    return{exactIdentityCandidates:99,naacRecords:naacCount,parliamentAnnexureRecords:annexure,certificateRecords:certificates,ugcListingRecords:ugcCount,overlap};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)console.log(JSON.stringify(validateInstitutionRecognitionEvidence(loadInstitutionRecognitionInputs())));
