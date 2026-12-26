import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const read=f=>JSON.parse(readFileSync(new URL('../data/verified/'+f,import.meta.url),'utf8'));
const expectedHash='098be8f577555613d1b8ef4bc13f5c54605caf3dd6bfb9ac39ee773811dd4f79';
const publicQuery=new Set(['https://www.forms.puchd.ac.in/forms.php?id=6','https://academics.iitp.ac.in/index.php?Itemid=254&id=70&option=com_content&view=article']);
const host=u=>u.hostname.replace(/^www\./,'');
export function loadScholarshipCohort3Inputs(){
    return{
        data:read('institution-scholarship-sources-3.json'),
        catalogue:['nirf-2025-cohort.json',...[2,3,4,5].map(i=>'nirf-2025-cohort-'+i+'.json')].flatMap(f=>read(f).institutions),
        previous:[...[1,2].map(i=>'institution-scholarship-sources-'+i+'.json'),...[1,2,3].map(i=>'rank-neutral-institution-scholarship-sources-'+i+'.json'),'nongovernment-institution-financial-aid-1.json'].flatMap(f=>read(f).rows),
    };
}
export function validateScholarshipCohort3({data,catalogue,previous}){
    assert.equal(data.schemaVersion,1);assert.equal(data.reviewedOn,'2026-12-27');assert.equal(data.rows.length,34);
    const prior=new Set(previous.map(r=>r.sourceId));let methods={'official-page':0,'official-pdf':0,'official-indexed':0};
    for(const r of data.rows){
        assert(!prior.has(r.sourceId),'duplicate reviewed scholarship source');prior.add(r.sourceId);
        const exact=catalogue.filter(c=>c.sourceId===r.sourceId&&c.name===r.institutionName&&c.city===r.city&&c.state===r.state&&c.website===r.officialWebsite&&c.rankingSource===r.rankingSource);
        assert.equal(exact.length,1,'unreviewed institution identity');
        const u=new URL(r.sourceUrl),domain=host(new URL(r.officialWebsite));
        assert(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(host(u)===domain||host(u).endsWith('.'+domain)));
        assert(!u.search||publicQuery.has(r.sourceUrl));assert(!u.hash||/^#page=[1-9]\d{0,3}$/.test(u.hash));
        assert(typeof r.sourceKind==='string'&&r.sourceKind.length>0&&r.sourceKind.length<=100);
        assert(typeof r.cycleLabel==='string'&&r.cycleLabel.length>0&&r.cycleLabel.length<=140);
        assert(typeof r.reviewNote==='string'&&r.reviewNote.length>0&&r.reviewNote.length<=450);
        assert(Object.hasOwn(methods,r.sourceCheck));methods[r.sourceCheck]++;
        if(r.sourceCheck==='official-indexed')assert(r.reviewNote.includes('Direct automated retrieval was blocked'));
        assert(!('awardAmount' in r)&&!('isOpen' in r)&&!('eligibility' in r)&&!('fee' in r));
    }
    assert.deepEqual(methods,{'official-page':26,'official-pdf':7,'official-indexed':1});
    assert.equal(createHash('sha256').update(JSON.stringify(data)).digest('hex'),expectedHash);
    return {institutions:34,methods};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)console.log(JSON.stringify(validateScholarshipCohort3(loadScholarshipCohort3Inputs())));
