/** Reviewed source snapshots. Exact issuer URLs, no third-party data. */
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
const [dir,out]=process.argv.slice(2);
if(!dir||!out)throw Error('Usage: node script source-dir output.json');
const source=k=>readFileSync(resolve(dir,k+'.html'));
const uid=source('uid'),cmi=source('cmi');
const sha=b=>createHash('sha256').update(b).digest('hex');
// Strip tags and collapse whitespace only for exact known notice statements.
// Superscript ordinal tags are retained as the underlying text by stripping tags.
const plain=b=>b.toString('utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,'').replace(/&nbsp;|&#160;|\u00a0/g,' ').replace(/&amp;/g,'&').replace(/&ndash;|&#8211;/g,'–').replace(/\s+/g,' ').trim();
const u=plain(uid),c=plain(cmi);
if(!u.includes('UID DAT 2027 in Online Mode on Sunday, 3rd and Monday 4th January 2027')||!u.includes('March / April 2027')||!u.includes('January 2027')||!u.includes('April 2027'))throw Error('UID issuer notice changed');
if(!c.includes('15 May, 2027 at 14:00')||!c.includes('Applications for 2027–28 admissions will open around 1 March, 2027'))throw Error('CMI issuer notice changed');
const manifest={schemaVersion:1,reviewedOn:'2026-12-27',records:[
 {slug:'uid-dat',baseYear:2026,examYear:2027,kind:'newer-edition',sourceUrl:'https://uid.edu.in/admission/',sourceSha256:sha(uid),summary:'UID 2027–28 Tier I online design aptitude test is on January 3 and 4. Tier II varies by campus: Ahmedabad offline Situation Test/Portfolio Evaluation March–April 2027; NCR/Bengaluru online Portfolio Evaluation/Personal Interview January 2027 or offline Situation Test/Portfolio Evaluation April 2027. Exact Tier II days are not specified. General-category route requires passing the two-tier process and minimum 50% aggregate last qualifying examination; other applicant routes differ. Check campus-specific requirements and the issuer source; 2027 scholarship details are not announced here.',events:[{key:'tier-one',event:'Tier I online UID DAT',date:'2027-01-03',endDate:'2027-01-04',tentative:false}]},
 {slug:'cmi-entrance',baseYear:2027,examYear:2027,kind:'date-precision',sourceUrl:'https://www.cmi.ac.in//admissions/',sourceSha256:sha(cmi),summary:'Issuer confirms 14:00 start for the already recorded May 15 entrance date. Application opening is described as around March 1, 2027, with further details by February; no exact application day is asserted. BS (Hons) has one common entrance; postgraduate and doctoral routes and stated exemptions remain programme-specific. Fees on the site refer to the 2026 brochure, not assumed 2027.',events:[{key:'exam',event:'Entrance examination',date:'2027-05-15T14:00:00+05:30',tentative:false}]},
]};
writeFileSync(out,JSON.stringify(manifest,null,2)+'\n');
