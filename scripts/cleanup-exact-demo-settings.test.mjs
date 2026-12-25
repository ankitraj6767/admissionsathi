import test from 'node:test';
import assert from 'node:assert/strict';
import { ObjectId, BSON } from 'mongodb';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { planCleanup, cleanupDigest, backup } from './cleanup-exact-demo-settings.mjs';

const oid=()=>new ObjectId();
const row=(key,value,extra={})=>({_id:oid(),key,value,isPublic:true,isSecret:false,valueType:'string',...extra});
const demo={label:'Top Colleges',value:'1000+',icon:'Building2',tone:'navy'};
function fixture(){
 const menu=oid();
 return {
 sitesettings:[row('contact.phone','+91 91555 55555'),row('contact.whatsappNumber','+919155555555'),row('utility.message',"India's Most Trusted Admission & Career Guidance Platform"),row('app.androidUrl','https://play.google.com'),row('app.iosUrl','https://apps.apple.com/in/app/real-app/id123'),row('social.facebook','https://facebook.com/realpage'),row('contact.email','info@admissionsathi.org'),row('contact.address','Admission Sathi, 4th Floor, Education Hub, Patna, Bihar 800001'),row('whatsapp.qrImageUrl','/brand/whatsapp-qr.svg',{isSecret:true}),row('contact.phone','+91 91555 55555',{isPublic:false})],
 homepagesections:[
 {_id:oid(),key:'hero',config:{trustStats:[demo,{...demo,sourceUrl:'https://example.org/report'},{...demo,value:'500+'}],searchTitle:'Custom admin search'},draftConfig:{trustStats:[demo]},hasUnpublishedChanges:true},
 {_id:oid(),key:'platform_stats',config:{stats:[{label:'Success Rate',value:'95%',icon:'TrendingUp',tone:'green'}],animateCounters:true}},
 {_id:oid(),key:'loan_promo',config:{highlights:[{label:'Rates from',value:'8.5%'},{label:'Rates from',value:'8.5%',sourceUrl:'https://example.org/bank'}],tone:'teal'},ctaUrl:'/education-loans/calculator'},
 {_id:oid(),key:'why_choose_us',description:'No commission-driven shortlists. No hidden fees. Just verified information and guidance.',config:{items:[{title:'Data you can check',description:'Every fee, cut-off and placement figure names its source and the year it applies to.',icon:'ShieldCheck',tone:'navy'},{title:'Custom',description:'Preserve this',icon:'ShieldCheck',tone:'navy'}]}},
 {_id:oid(),key:'student_reviews',description:'A genuine edited description',config:{limit:3}},
 {_id:oid(),key:'counsellors',description:'Stream specialists who have worked through JoSAA, NEET, CAT and state counselling rounds.',config:{limit:4}}
 ],
 navigationmenus:[{_id:menu,key:'utility',location:'utility',status:'active'}],
 navigationitems:[
 {_id:oid(),menu,menuKey:'utility',parent:null,label:'Android',url:'https://play.google.com',icon:'Play',displayOrder:20,status:'active',itemType:'link',visibility:'public',openInNewTab:true,hasNewBadge:false,isFeatured:false},
 {_id:oid(),menu,menuKey:'utility',parent:null,label:'iOS',url:'https://apps.apple.com/in/app/real/id123',icon:'Apple',displayOrder:30,status:'active',itemType:'link',visibility:'public',openInNewTab:true,hasNewBadge:false,isFeatured:false},
 {_id:oid(),menu,menuKey:'utility',parent:null,label:'Download App',url:'/app',icon:'Smartphone',displayOrder:10,status:'active',itemType:'link',visibility:'public',openInNewTab:false,hasNewBadge:false,isFeatured:false}
 ]};
}
test('only exact public seed values are cleared; genuine URLs and email/private records preserved',()=>{
 const docs=fixture(), before=JSON.stringify(docs), p=planCleanup(docs);
 const site=p.filter(c=>c.collection==='sitesettings');
 assert.deepEqual(site.map(c=>c.label),['contact.phone','contact.whatsappNumber','utility.message','app.androidUrl','contact.address']);
 assert.equal(JSON.stringify(docs),before,'pure planner cannot mutate stored records');
 assert.equal(site.find(c=>c.label==='utility.message').after,'Explore colleges, courses and admission guidance');
});
test('exact demo rows cleared but source-attributed, edited, draft and functional data survive',()=>{
 const docs=fixture(), p=planCleanup(docs);
 const hero=p.find(c=>c.label==='hero');
 assert.equal(hero.field,'config.trustStats');
 assert.deepEqual(hero.after,docs.homepagesections[0].config.trustStats.slice(1));
 assert.equal(p.find(c=>c.label==='loan_promo').after[0].sourceUrl,'https://example.org/bank');
 assert.equal(p.find(c=>c.label==='platform_stats').after.length,0);
 assert.equal(p.find(c=>c.label==='why_choose_us'&&c.field==='config.items').after[1].title,'Custom');
 assert.ok(!p.some(c=>c.label==='student_reviews'));
 assert.ok(!p.some(c=>c.field.includes('draft')||c.field.includes('cta')));
});
test('only exact generic store navigation link deactivates; edited, real and internal links preserved',()=>{
 const docs=fixture(),p=planCleanup(docs);
 assert.deepEqual(p.filter(c=>c.collection==='navigationitems').map(x=>[x.label,x.after]),[['Android','inactive']]);
 docs.navigationitems[0].description='Custom admin text';
 assert.equal(planCleanup(docs).filter(c=>c.collection==='navigationitems').length,0);
});
test('digest changes after scoped edit and ignores timestamp noise',()=>{
 const docs=fixture(), digest=cleanupDigest(docs,planCleanup(docs),'test');
 docs.sitesettings[0].updatedAt=new Date();
 assert.equal(cleanupDigest(docs,planCleanup(docs),'test'),digest);
 docs.homepagesections[0].config.searchTitle='Another admin edit';
 assert.notEqual(cleanupDigest(docs,planCleanup(docs),'test'),digest);
});
test('EJSON backup verified; refuses overwrite',()=>{
 const docs=fixture(), dir=mkdtempSync(join(tmpdir(),'settings-cleanup-test-'));
 const result=backup(dir,'test',docs,'a'.repeat(64));
 assert.equal(result.length,4);
 const stored=BSON.EJSON.parse(readFileSync(join(dir,'sitesettings.ejson'),'utf8'));
 assert.equal(String(stored[0]._id),String(docs.sitesettings[0]._id));
 assert.throws(()=>backup(dir,'test',docs,'a'.repeat(64)),/EEXIST/);
});
