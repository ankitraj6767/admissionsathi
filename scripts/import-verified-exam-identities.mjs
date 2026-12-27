/** Import only the reviewed source manifest; never overwrite an existing exam.
 * Default is read-only preview. Live publication needs exact reviewed plan SHA,
 * external private backup and transaction-level drift check.
 */
import { readFileSync, openSync, writeFileSync, fsyncSync, closeSync, realpathSync } from 'node:fs';
import { resolve, relative, dirname, isAbsolute, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { MongoClient, BSON, ObjectId } from 'mongodb';
import { z } from 'zod';

const manifests = new Map([1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20].map(cohort=>[cohort,JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+cohort+'.json', import.meta.url),'utf8'))]));
function reviewedManifest(cohort=1){const manifest=manifests.get(cohort);if(!manifest)throw new Error('Unknown reviewed exam cohort');return manifest;}
const approved = reviewedManifest();
const sha = (value) => createHash('sha256').update(value).digest('hex');
const encode = value => BSON.EJSON.stringify(value,{relaxed:false});
const same = (a,b) => isDeepStrictEqual(a,b);
const id = (value) => value instanceof ObjectId;
const normalize = value => typeof value === 'string' ? value.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'') : '';
const officialHosts = new Set([
 "brabuadmin.brabu.ac.in",
 'admissions.sharda.ac.in','baou.edu.in','caluniv.ac.in','drysrhu.ap.gov.in','geu.ac.in','ggu.ac.in','iar.ac.in','iisuniv.ac.in','rbu.ac.in','rvrnriuniversity.edu.in','sgpgims.org.in','www.buruniv.ac.in','www.dauniv.ac.in','www.knub.ac.in','www.osgu.ac.in','www.rbu.ac.in','www.research.soa.ac.in','www.sgpgims.org.in','www.spuvvn.edu','www.uou.ac.in','www.vivekuniversity.ac.in',
 'adm.kkhsou.ac.in','administration.awu.ac.in','adms.akubihar.ac.in','aliah.ac.in','ausexamination.ac.in','cuh.ac.in','entrance.uou.ac.in','gnsu.ac.in','hpuniv.ac.in','jspmuni.ac.in','khalsauniversity.ac.in','mbspsu.ac.in','mdu.ac.in','notifications.kud.ac.in','purneau.ac.in','rdc.niilmuniversity.ac.in','sanskaramuniversity.ac.in','sityoguniv.ac.in','svsu.ac.in','www.akubihar.ac.in','www.hpuniv.ac.in','www.manipuruniv.ac.in','www.mbspsu.ac.in','www.snuniv.ac.in','www.ubkv.ac.in','xim.edu.in',
 'admission.dmu.ac.in','admissions.mrdu.edu.in','adms.dei.ac.in','audisankarauniversity.edu.in','dbuniversity.ac.in','dmu.ac.in','dtu.ac.in','goa.paruluniversity.ac.in','hbsu.ac.in','jdinstitute.ac.in','kokrajharuniversity.ac.in','lkouniv.ac.in','lsrsa.edu.in','manavrachna.edu.in','manuu.edu.in','mrdu.edu.in','school.despu.edu.in','sijoul.sandipuniversity.edu.in','vidyashilp.edu.in','www.alliance.edu.in','www.bongaigaonuniversity.ac.in','www.gkciet.ac.in','www.kkuniversity.ac.in','www.lkouniv.ac.in','www.lnmipat.ac.in','www.manuu.edu.in','www.sandipuniversity.edu.in','www.soil.edu.in','www.sus.ac.in',
 'ahduni.edu.in','apply.xim.edu.in','applyug.xim.edu.in','atlasuniversity.edu.in','gbsrc.dpu.edu.in','gmu.edu.in','law.srmist.edu.in','mail.svsu.ac.in','nbs.edu.in','nbsat.nbs.edu.in','pgadmission.xim.edu.in','sageuniversity.edu.in','vmls.edu.in','www.cnlu.ac.in','www.jioinstitute.edu.in','www.kolhanuniversity.ac.in','www.mahindrauniversity.edu.in','www.pdeu.ac.in','www.sjcc.edu.in','www.sju.edu.in','www.svsu.ac.in','xim.edu.in',
 'adm.tanuvas.ac.in','aiishmysore.in','amity.edu','angrau.ac.in','apply.sriramachandra.edu.in','cs.rkmvu.ac.in','geetauniversity.edu.in','ihbas.delhi.gov.in','kufos.ac.in','maths.rkmvu.ac.in','neigrihms.gov.in','pec.ac.in','physics.rkmvu.ac.in','pjtau.edu.in','rkmvu.ac.in','sbu.ac.in','scri.siu.edu.in','www.amity.edu','www.bennett.edu.in','www.dmiher.edu.in','www.juet.ac.in','www.kvgu.ac.in','www.tanuvas.ac.in','www.tmu.ac.in','www.umu.ac.in',
 'admissions.gauhati.ac.in','gauhati.ac.in','iima.ac.in','iimidr.ac.in','iimv.ac.in','inat.iucaa.in','indusuni.ac.in','jgu.edu.in','lawadmissions.jgu.edu.in','lnat.ac.uk','nluo.ac.in','pg.ssus.ac.in','ssus.ac.in','www.act.org','www.hptechboard.com','www.iima.ac.in','www.iimcal.ac.in','www.iimnagpur.ac.in','www.iimshillong.ac.in','www.iimv.ac.in','www.isical.ac.in','www.lnipe.edu.in','www.newtonschool.co','www.phdadmissions.puchd.ac.in','www.spjain.org',
 'acad.uohyd.ac.in','admissions.gauhati.ac.in','admissions.karunya.edu','andhrapolytechnickakinada.com','apdeecet.apcfss.in','apply.hindustanuniv.ac.in','biharcetbed-brabu.in','buniv.edu.in','crescent.education','formapi.bsebdeled.com','govtpolyvijayawada.ac.in','hindustanuniv.ac.in','kare.kalasalingam.ac.in','kbvsasun.ac.in','pbbed2026.learnpunjabi.org','pbbed2026.punjabiuniversity.ac.in','quantumuniversity.edu.in','saeee2027.sathyabama.ac.in','scert.assam.gov.in','scert.samsodisha.gov.in','sibsagaruniversity.ac.in','te.samsodisha.gov.in','www.ametuniv.ac.in','www.aus.ac.in','www.bhatkhandeuniversity.ac.in','www.braou.ac.in','www.bsebdeled.com','www.buniv.edu.in','www.kluniversity.in','www.kmclu.ac.in','www.sathyabama.ac.in','www.srmap.edu.in','www.sxcepatna.edu.in','www.veltech.edu.in',
 'admissions.kalingauniversity.ac.in','admissions.mgmu.ac.in','admissions.sharda.ac.in','application.iimsambalpur.ac.in','apply.alliance.edu.in','apply.iimk.ac.in','apply.rishihood.edu.in','bitmesra.ac.in','dsu.edu.in','iimamritsar.ac.in','iimrohtak.ac.in','iimsambalpur.ac.in','international.collegeboard.org','meghalaya.gov.in','mrsptu.ac.in','nagalanduniversity.ac.in','rishihood.edu.in','satsuite.collegeboard.org','shooliniuniversity.com','test.icsi.edu','www.alliance.edu.in','www.anu.edu.in','www.dbuu.ac.in','www.icsi.edu','www.iimb.ac.in','www.iimj.ac.in','www.iiml.ac.in','www.iimtrichy.ac.in','www.matsuniversity.ac.in','www.meghealth.gov.in','www.mrsptu.ac.in','www.vignan.ac.in',
 'admission.mgug.ac.in','admission.somaiya.edu','admissions.gim.ac.in','admissions.mgmu.ac.in','admissions.nirmauni.ac.in','admissions.vit.ac.in','beta.nfsu.ac.in','design.nirmauni.ac.in','education.somaiya.edu','gim.ac.in','gjust.ac.in','iitg.ac.in','mcc.nic.in','mmmut.ac.in','myra.ac.in','niftem-t.ac.in','schoolofdesign.dpu.edu.in','study.iitm.ac.in','svu-files.somaiya.edu','webdisk.natboard.edu.in','www.atlasuniversity.edu.in','www.ignou.ac.in','www.igrua.gov.in','www.iitg.ac.in','www.jamiahamdard.ac.in','www.mgmu.ac.in','www.mmmut.ac.in','www.msruas.ac.in','www.natboard.edu.in','www.niftem.ac.in','www.niper.gov.in','www.peracet.in',
 'admission.cugujarat.ac.in','admissions.hau.ac.in','admissions.ibsindia.org','apply.xim.edu.in','csmu.ac.in','cujammu.ac.in','dduniversity.ac.in','esb.mp.gov.in','fpm.xlri.ac.in','general.ibsindia.org','handbook.pupadmissions.ac.in','ipu.ac.in','iqac.gndu.ac.in','kuk.ac.in','lnctu.ac.in','mhu.ac.in','music.du.ac.in','staging.ukssu.ac.in','unikbp.ac.in','vivekuniversity.ac.in','www.cdlu.ac.in','www.cugujarat.ac.in','www.dibru.ac.in','www.iqac.gndu.ac.in','www.mangaloreuniversity.ac.in','www.mica.ac.in','www.nsu.ac.in','www.pupadmissions.ac.in','www.ramauniversity.ac.in','www.sgbau.ac.in','www.ubkv.ac.in','www.ukssu.ac.in','www.ustm.ac.in','www.vupune.ac.in','www.xlri.ac.in','xim.edu.in','xup.ac.in',
 'acts.cdac.in','admission.nsd.gov.in','admission.svnirtar.nic.in','ail.ac.in','cdnbbsr.s3waas.gov.in','cee.kerala.gov.in','cttc.gov.in','dbrait.andamannicobar.gov.in','deeet.tripura.gov.in','dgt.gov.in','dhte.mizoram.gov.in','dt.andamannicobar.gov.in','dte.nagaland.gov.in','examination.nta.gov.in','ftii.ac.in','health.py.gov.in','highereducation.tripura.gov.in','hpuniv.ac.in','iimc.gov.in','new.unigoa.ac.in','nta.ac.in','polytechlunglei.mizoram.gov.in','srfti.ac.in','sspu.ac.in','tbjee.tripura.gov.in','ugcnet.nta.ac.in','unigoa.ac.in','www.cee.kerala.gov.in','www.hpuniv.ac.in','www.iimc.gov.in','www.nielit.gov.in','www.srfti.ac.in','www.symlaw.ac.in','www.unigoa.ac.in',
 'aau.ac.in','admissions.clujammu.ac.in','apply.arkajainuniversity.ac.in','arkajainuniversity.ac.in','bgu.ac.in','brabu.ac.in','cdn.ccsuniversity.ac.in','gauhati.ac.in','gnsu.ac.in','health.mizoram.gov.in','koppaluniversity.ac.in','manipurmc.mn.gov.in','nalsar.ac.in','sanskaramuniversity.ac.in','vksu.ac.in','www.aau.ac.in','www.abhilashiuniversity.ac.in','www.avfu.ac.in','www.cmcvellore.ac.in','www.dibru.ac.in','www.hnbgu.ac.in','www.kashmiruniversity.ac.in','www.nimhans.ac.in','www.ripans.ac.in','www.sctimst.ac.in','www.sgtuniversity.ac.in','www.sikkimnlu.ac.in','www.vksu.ac.in',
 'admissions.bmu.edu.in','admissions.jgu.edu.in','admissions.mkuniversity.ac.in','admissions.osmania.ac.in','apply.staloysius.edu.in','azimpremjiuniversity.edu.in','entrance.gku.ac.in','exam.iem.edu.in','jgu.edu.in','krea.edu.in','ksom.ac.in','law.kiit.ac.in','manavrachna.edu.in','noida.gla.ac.in','pillai.edu.in','sbtet.telangana.gov.in','staloysius.edu.in','vgu.ac.in','wpugoa.edu.in','www.bmu.edu.in','www.brainwareuniversity.ac.in','www.flame.edu.in','www.gla.ac.in','www.iul.ac.in','www.medicaps.ac.in','www.meghealth.gov.in','www.pdeu.ac.in','www.snuchennai.edu.in','www.vciwu.ac.in',
 'abvmuup.edu.in','admission.mgu.ac.in','admission.uoc.ac.in','admissions.keralauniversity.ac.in','admissions.tiss.ac.in','apply.geu.ac.in','beta.gujaratuniversity.ac.in','cat.mgu.ac.in','cucet.cuchd.in','geu.ac.in','kzu.ac.in','msds.ac.in','pkdasuniversity.ac.in','silicon.ac.in','skuastjammu.ac.in','socs.mgu.ac.in','sruraipur.ac.in','studentservices.ignou.ac.in','tmi.tolani.edu','ug.iimb.ac.in','worlduniversityofdesign.ac.in','www.admission.soa.ac.in','www.aifset.com','www.amrita.edu','www.gujaratuniversity.ac.in','www.ignou.ac.in','www.iiad.edu.in','www.invertisuniversity.ac.in','www.jainuniversity.ac.in','www.kzu.ac.in','www.modyuniversity.ac.in','www.nls.ac.in','www.paruluniversity.ac.in','www.shobhituniversity.ac.in',
 'admissions.gauhati.ac.in','cgssb.cgstate.gov.in','fddiindia.com','iiitd.ac.in','jceceb.jharkhand.gov.in','karnavatiuniversity.edu.in','mzu.edu.in','nerist.ac.in','ouat.ac.in','studentservices.ignou.ac.in','www.dibru.ac.in','www.gbpuat.ac.in','www.iicd.ac.in','www.pearlacademy.com','www.ssuhs.ac.in',
 'admission.bfuhs.ac.in','admissions.cusat.ac.in','admissions.ruhsraj.org','admissions.sharda.ac.in','amruhp.ac.in','applyug.amrita.edu','astu.ac.in','bschool.vit.ac.in','chitkara.edu.in','himtu.ac.in','jkbopee.gov.in','vit.ac.in','webstor.srmist.edu.in','www.amrita.edu','www.bitsadmission.com','www.chitkara.edu.in','www.galgotiasuniversity.edu.in','www.gitam.edu','www.jammuuniversity.ac.in','www.sharda.ac.in','www.srmist.edu.in',
 'admissions.puchd.ac.in','apply.atmaaims.com','apps.aima.in','cetonline.karnataka.gov.in','cetpg.puchd.ac.in','cetug.puchd.ac.in','hnbumu.ac.in','kmatindia.com','lbscentre.in','met.puchd.ac.in','mitwpu.edu.in','pgeta.in','pglaw.puchd.ac.in','puleet.puchd.ac.in','puthat.puchd.ac.in','ubter.in','uglaw.puchd.ac.in','vmou.ac.in','www.aima.in','www.atmaaims.com','www.bvuniversity.edu.in','www.mba.com','www.pgeta.in','www.ubter.in','www.vmou.ac.in',
 'acad.uohyd.ac.in','admission.jmi.ac.in','admissions.cusat.ac.in','aiimsexams.ac.in','amucontrollerexams.com','astu.ac.in','cee.kerala.gov.in','christuniversity.in','dbe.iimb.ac.in','exams.nta.nic.in','gujacpc.admissions.nic.in','gujcet.gseb.org','iimidr.ac.in','jetskrau2026.com','jipmer.edu.in','nta.ac.in','nucat.nitte.edu.in','raubikaner.org','snu.edu.in','srishtimanipalinstitute.in','tancet.annauniv.edu','vyapamcg.cgstate.gov.in','www.aiimsexams.ac.in','www.allduniv.ac.in','www.amucontrollerexams.com','www.ashoka.edu.in','www.bitsadmission.com','www.cee.kerala.gov.in','www.gseb.org','www.iimrohtak.ac.in','www.imu.edu.in','www.ipu.ac.in','www.jest.org.in','www.jetskrau2026.com','www.lkouniv.ac.in','www.manipal.edu','www.mitid.edu.in','www.nmims.edu','www.tifr.res.in','www.upes.ac.in','www.vmou.ac.in',
 'cetcell.mahacet.org','wbjeeb.nic.in','cets.apsche.ap.gov.in','cee.kerala.gov.in','www.cee.kerala.gov.in',
 'cmat.nta.nic.in','nta.ac.in','www.nta.ac.in','nta.gov.in','examination.nta.gov.in','exams.nta.nic.in','www.uceed.iitb.ac.in',
 'admission.isical.ac.in','bceceboard.bihar.gov.in','bujhansi.ac.in','eapcet.tgche.ac.in','ecet.tgche.ac.in','edcet.tgche.ac.in','esb.mp.gov.in','icet.tgche.ac.in','jceceb.jharkhand.gov.in','jeecup.admissions.nic.in','kiitee.kiit.ac.in','lawcet.tgche.ac.in','ojee.nic.in','pecet.tgche.ac.in','pg.samsodisha.gov.in','pgadmissions.iiit.ac.in','pgecet.tgche.ac.in','pgtest.samsodisha.gov.in','sid.edu.in','ugadmissions.iiit.ac.in','webstor.srmist.edu.in','www.abvmuup.edu.in','www.amrita.edu','www.bceceboard.bihar.gov.in','www.bujhansi.ac.in','www.cmi.ac.in','www.comedk.org','www.iiseradmission.in','www.lpu.in','www.manipal.edu','www.nata.in','www.nestexam.in','niser.ac.in','www.osmania.ac.in','www.set-test.org','www.slat-test.org','www.snaptest.org','www.srmist.edu.in',
 'www.ceed.iitb.ac.in','jam.iitkgp.ac.in','www.jam.iitkgp.ac.in','viteee.vit.ac.in','vit.ac.in','admissions.nid.edu','www.admissions.nid.edu',
]);
const text = n => z.string().trim().min(1).max(n);
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(120);
const url = z.string().url().refine(value => {
 const u = new URL(value);
 return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&officialHosts.has(u.hostname)&&!u.search;
},'Reviewed public issuer URL required');
const level = z.enum(['National','State','University','International']);
const category = z.enum(['Engineering','Medical','Management','Law','Design','Pharmacy','Nursing','Agriculture','Arts & Humanities','Commerce','Computer Applications','University Entrance']);
const mode = z.enum(['Online (CBT)','Offline (Pen & Paper)','Hybrid']);
const courseLevel = z.enum(['Undergraduate','Postgraduate','Integrated','Diploma','Doctorate']);
const event = z.object({key:slug,event:text(200),date:z.string(),endDate:z.string().optional(),sourceUrl:url,tentative:z.boolean(),note:text(260).optional()}).strict();
const schema = z.object({
 schemaVersion:z.literal(1),reviewedOn:z.string().date(),purpose:text(500),notes:z.array(text(1200)).min(1),
 exams:z.array(z.object({slug,name:text(220),shortName:text(40),examYear:z.number().int().min(2000).max(2100),level,category,conductingBody:text(200),mode:z.array(mode).max(3),officialWebsite:url,identitySource:url,purpose:text(900),aliases:z.array(text(220)).max(15),additionalSources:z.array(url).max(30),
  courseLinks:z.array(z.object({slug,name:text(220),level:courseLevel,sourceUrl:url}).strict()).max(30),
  institutionReferences:z.array(z.object({name:text(220),programmes:text(500),sourceUrl:url}).strict()).max(60),
  events:z.array(event).max(60)}).strict()).min(1).max(1000)
}).strict();

export function officialDate(value){
 if(!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}\+05:30)?$/.test(value))throw new Error('Unsupported issuer date precision');
 const d = new Date(value.length===10?value+'T00:00:00+05:30':value);
 if(!Number.isFinite(d.getTime())||new Date(d.getTime()+330*60000).toISOString().slice(0,value.length===10?10:19)!==value.slice(0,value.length===10?10:19))throw new Error('Invalid issuer calendar date');
 return d;
}
export function validateExamIdentityData(input=approved,{now=new Date(),cohort=1}={}){
 const d=schema.parse(input);
 // Input cannot silently introduce sources or revised facts. Deliberate code review
 // of the tracked manifest is required; a CLI-supplied arbitrary dataset is not accepted.
 if(!same(input,reviewedManifest(cohort)))throw new Error('Input differs from exact repository-reviewed exam manifest');
 if(d.reviewedOn>new Date(now.getTime()+330*60000).toISOString().slice(0,10))throw new Error('Source review date is in the future');
 const seen=new Map();
 for(const [other,manifest] of manifests)if(other!==cohort)for(const row of manifest.exams)for(const key of identityKeys(row))seen.set(key,row.slug);
 for(const row of d.exams){
  for(const key of new Set([row.slug,row.name,row.shortName,...row.aliases].map(normalize))){
   if(!key||seen.has(key))throw new Error('Empty or duplicate exam identity: '+row.slug);
   seen.set(key,row.slug);
  }
  if(new Set(row.mode).size!==row.mode.length)throw new Error('Duplicate mode');
  const sources=new Set([row.officialWebsite,row.identitySource,...row.additionalSources]);
  const courses=new Set(),events=new Set(),institutions=new Set();
  for(const c of row.courseLinks){if(courses.has(c.slug)||!sources.has(c.sourceUrl))throw new Error('Duplicate or unpinned course association');courses.add(c.slug);}
  for(const i of row.institutionReferences){if(institutions.has(i.name)||!sources.has(i.sourceUrl))throw new Error('Duplicate or unpinned institution reference');institutions.add(i.name);}
  for(const e of row.events){
   if(events.has(e.key))throw new Error('Duplicate event key');events.add(e.key);
   // Every date is exactly a tracked event in the reviewed manifest; its host is
   // additionally pinned by the public source-display adapter.
   const start=officialDate(e.date),end=officialDate(e.endDate??e.date);
   if(start>end||e.date.slice(0,10)<String(row.examYear-1)+'-01-01'||(e.endDate??e.date).slice(0,10)>String(row.examYear)+'-12-31')throw new Error('Issuer date exceeds reviewed edition window: '+row.slug);
   if(row.examYear<Number(d.reviewedOn.slice(0,4))&&e.date.slice(0,10)>d.reviewedOn)throw new Error('Historical exam event is after review date');
  }
 }
 return d;
}
const escape = value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const anchor=(url,label)=>'<a href="'+escape(url)+'" rel="noopener noreferrer">'+escape(label)+'</a>';
const keys = row=>[row.slug,row.name,row.shortName,...(Array.isArray(row.slugHistory)?row.slugHistory.map(h=>h?.slug):[])].map(normalize).filter(Boolean);
const identityKeys=row=>new Set([row.slug,row.name,row.shortName,...row.aliases].map(normalize));
const stableOid = key=>new ObjectId(sha(key).slice(0,24));
const demo = /\b(?:demo(?:nstration)? data|illustrative samples?|synthetic data)\b/i;
export function examOverview(row,reviewedOn){
 const historical=row.examYear<Number(reviewedOn.slice(0,4))||(row.events.length>0&&row.events.every(e=>(e.endDate??e.date).slice(0,10)<reviewedOn));
 const links=[...new Set([row.identitySource,...row.additionalSources,...row.events.map(e=>e.sourceUrl)])];
 return '<p>'+escape(row.purpose)+'</p><p>Reviewed edition: '+row.examYear+'. '+(historical?'Historical admission reference. No later edition, current applications or recurrence is inferred.':'No current application availability or recurrence is inferred. Confirm current issuer notices and programme-specific requirements.')+'</p>'+
  (row.institutionReferences.length?'<p>Institutions named in the cited issuer materials (context only; verify programme and cycle): '+row.institutionReferences.map(i=>escape(i.name)+' — '+escape(i.programmes)).join('; ')+'.</p>':'')+
  '<p>Official sources reviewed '+reviewedOn+': '+links.map((u,i)=>anchor(u,'Issuer source '+(i+1))).join('; ')+'. '+anchor(row.officialWebsite,'Issuer portal')+'. Unreported fees, eligibility, seats and dates are not assumed.</p>';
}
function eventDocument(row,e,exam,reviewedOn,order,cohort){
 const precision=e.date.length===10?'Start date only; no time stated.':'Start time in IST.';
 const endPrecision=e.endDate?(e.endDate.length===10?' End date only; no time stated.':' End time in IST.'):'';
 const description='Issuer: '+e.sourceUrl+'; reviewed '+reviewedOn+'. '+precision+endPrecision+' '+(e.tentative?'Tentative issuer date; check revisions.':'Issuer-listed date; check revisions.')+(e.note?' '+e.note:'');
 if(description.length>600)throw new Error('Source description exceeds schema capacity');
 return {_id:stableOid('exam-cohort-'+cohort+'-event|'+row.slug+'|'+row.examYear+'|'+e.key),exam,examShortName:row.shortName,examYear:row.examYear,event:e.event,description,sourceUrl:e.sourceUrl,sourceRetrievedAt:new Date(reviewedOn+'T00:00:00Z'),startDate:officialDate(e.date),...(e.endDate?{endDate:officialDate(e.endDate)}:{}),isTentative:e.tentative,isKeyDate:true,displayOrder:order*10+10,status:'active'};
}
function matchCourse(course,source){
 return id(course._id)&&course.slug===source.slug&&course.name===source.name&&course.level===source.level&&course.status==='published'&&course.isDeleted===false&&!demo.test(String(course.overviewHtml??'')+' '+String(course.dataSourceNote??''));
}
export function planExamIdentities(database,input,snapshot,{now=new Date(),cohort=1}={}){
 const d=validateExamIdentityData(input,{now,cohort});
 if(!database||typeof database!=='string'||!snapshot||!['exams','examdates','courses'].every(k=>Array.isArray(snapshot[k])))throw new Error('Exact database and complete collection snapshots required');
 const inserts=[],skipped=[],deferredCourseLinks=[];
 for(const row of d.exams){
  const examId=stableOid('exam-cohort-'+cohort+'|'+row.slug),identity=identityKeys(row);
  const existing=snapshot.exams.filter(e=>keys(e).some(k=>identity.has(k))||String(e._id)===String(examId));
  const dates=row.events.map((e,i)=>eventDocument(row,e,examId,d.reviewedOn,i,cohort));
  if(existing.length){skipped.push({slug:row.slug,reason:'Existing exam identity or alias preserved; manual review required',matches:existing.map(x=>String(x._id))});continue;}
  if(snapshot.examdates.some(e=>String(e.exam)===String(examId)||dates.some(x=>String(x._id)===String(e._id)))){skipped.push({slug:row.slug,reason:'Existing exam-date association or deterministic identifier collision preserved'});continue;}
  const linked=[];
  for(const c of row.courseLinks){
   const candidates=snapshot.courses.filter(x=>x.slug===c.slug);
   if(candidates.length===1&&matchCourse(candidates[0],c))linked.push(candidates[0]._id);
   else deferredCourseLinks.push({exam:row.slug,course:c.slug,reason:'Exact unique published source-pinned course missing, edited or demo-marked'});
  }
  const exam={_id:examId,name:row.name,shortName:row.shortName,slug:row.slug,slugHistory:[],conductingBody:row.conductingBody,level:row.level,category:row.category,mode:row.mode,officialWebsite:row.officialWebsite,examYear:row.examYear,overviewHtml:examOverview(row,d.reviewedOn),relatedCourses:linked,relatedCategories:[],acceptedByCollegeCount:0,predictorEnabled:false,faqs:[],highlights:[],isFeatured:false,isTrending:false,displayOrder:1000,viewCount:0,status:'published',isDeleted:false,__v:0};
  // Do not collapse tentative, time-specific or session-specific event windows
  // into date-only legacy fields. Source rows retain exact precision.
  inserts.push({exam,dates});
 }
 return {database,manifestSha:sha(JSON.stringify(d)),inserts,skipped,deferredCourseLinks};
}
export const planHash=plan=>sha(encode(plan));
export function summary(plan){
 return {database:plan.database,manifestSha:plan.manifestSha,sha256:planHash(plan),identitiesToInsert:plan.inserts.length,eventsToInsert:plan.inserts.reduce((n,x)=>n+x.dates.length,0),courseLinksToInsert:plan.inserts.reduce((n,x)=>n+x.exam.relatedCourses.length,0),insertSlugs:plan.inserts.map(x=>x.exam.slug),skipped:plan.skipped,deferredCourseLinks:plan.deferredCourseLinks};
}
async function snapshot(db,manifest,cohort,session){
 const opts={session};
 const slugs=manifest.exams.flatMap(e=>e.courseLinks.map(c=>c.slug));
 const exams=await db.collection('exams').find({}, {...opts,projection:{_id:1,slug:1,name:1,shortName:1,slugHistory:1}}).sort({_id:1}).toArray();
 const ids=manifest.exams.map(e=>stableOid('exam-cohort-'+cohort+'|'+e.slug));
 const eventIds=manifest.exams.flatMap(e=>e.events.map(r=>stableOid('exam-cohort-'+cohort+'-event|'+e.slug+'|'+e.examYear+'|'+r.key)));
 const examdates=await db.collection('examdates').find({$or:[{exam:{$in:ids}},{_id:{$in:eventIds}}]}, {...opts,projection:{_id:1,exam:1}}).sort({_id:1}).toArray();
 const courses=await db.collection('courses').find({slug:{$in:slugs}},{...opts,projection:{_id:1,slug:1,name:1,level:1,status:1,isDeleted:1,overviewHtml:1,dataSourceNote:1}}).sort({_id:1}).toArray();
 return {exams,examdates,courses};
}
function writeBackup(plan,path){
 if(!isAbsolute(path))throw new Error('Backup path must be absolute');
 const target=resolve(realpathSync(dirname(path)),path.split(/[\\/]/).at(-1));
 const root=realpathSync(fileURLToPath(new URL('../',import.meta.url)));
 const rel=relative(root,target);
 if(!rel||(rel!=='..'&&!rel.startsWith('..'+sep)&&!isAbsolute(rel)))throw new Error('Backup must be outside repository');
 const contents=encode(plan),fd=openSync(target,'wx',0o600);
 try{writeFileSync(fd,contents,'utf8');fsyncSync(fd);}finally{closeSync(fd);}
 if(sha(readFileSync(target,'utf8'))!==sha(contents))throw new Error('Private BSON backup integrity check failed');
 console.log('Private planned insert backup verified SHA-256:',sha(contents));
}
async function main(){
 const args=process.argv.slice(2),opts=new Map(),allowed=new Set(['--offline','--database','--apply','--expect-plan-sha','--backup','--cohort']);
 for(let i=0;i<args.length;i++){
  const key=args[i];if(opts.has(key)||!allowed.has(key))throw new Error('Unknown or duplicate option: '+key);
  if(['--offline','--apply'].includes(key)){opts.set(key,true);continue;}
  const value=args[++i];if(!value||value.startsWith('--'))throw new Error('Missing option value: '+key);opts.set(key,value);
 }
 if(opts.has('--cohort')&&!['1','2','3','4','5','6','7','8','9','10','11','12','13','14','15','16','17','18','19','20'].includes(opts.get('--cohort')))throw new Error('Unknown reviewed exam cohort');
 const cohort=opts.has('--cohort')?Number(opts.get('--cohort')):1;
 const manifest=reviewedManifest(cohort);
 if(opts.has('--offline')){
  if([...opts.keys()].some(key=>!['--offline','--cohort'].includes(key)))throw new Error('--offline cannot be combined with live options');
  const d=validateExamIdentityData(manifest,{cohort});
  console.log(JSON.stringify({mode:'offline-source-review',cohort,identities:d.exams.length,calendarEvents:d.exams.reduce((n,x)=>n+x.events.length,0),candidateCourseLinks:d.exams.reduce((n,x)=>n+x.courseLinks.length,0),institutionReferences:d.exams.reduce((n,x)=>n+x.institutionReferences.length,0),historicalIdentities:d.exams.filter(x=>x.examYear<2027).length,sourceOnly:true},null,2));return;
 }
 const database=opts.get('--database'),apply=opts.has('--apply'),expected=opts.get('--expect-plan-sha'),backup=opts.get('--backup');
 if(typeof database!=='string'||!/^[-\w]+$/.test(database))throw new Error('Explicit --database required');
 if(apply&&(typeof expected!=='string'||!/^[a-f0-9]{64}$/.test(expected)||typeof backup!=='string'))throw new Error('--apply requires --expect-plan-sha and --backup');
 if(!apply&&(expected||backup))throw new Error('Apply-only options require --apply');
 if(!process.env.MONGODB_URI)throw new Error('Set MONGODB_URI securely in the process environment');
 const client=new MongoClient(process.env.MONGODB_URI,{serverSelectionTimeoutMS:10000,maxPoolSize:2});
 try{
  await client.connect();const db=client.db(database);
  const plan=planExamIdentities(database,manifest,await snapshot(db,manifest,cohort),{cohort});
  console.log(JSON.stringify({mode:apply?'apply':'preview',...summary(plan)},null,2));
  if(!apply)return;
  if(planHash(plan)!==expected)throw new Error('Reviewed digest mismatch; no writes performed');
  if(!plan.inserts.length)return;
  writeBackup(plan,backup);
  await client.withSession(session=>session.withTransaction(async()=>{
   const fresh=planExamIdentities(database,manifest,await snapshot(db,manifest,cohort,session),{cohort});
   if(planHash(fresh)!==expected)throw new Error('Plan drift after backup; aborting transaction');
   const now=new Date();
   for(const row of fresh.inserts){
    const r=await db.collection('exams').insertOne({...row.exam,publishedAt:now,createdAt:now,updatedAt:now},{session});
    if(!r.acknowledged)throw new Error('Exam insertion not acknowledged');
    if(row.dates.length){const ds=await db.collection('examdates').insertMany(row.dates.map(e=>({...e,createdAt:now,updatedAt:now})),{session,ordered:true});if(ds.insertedCount!==row.dates.length)throw new Error('Exam date insertion count mismatch');}
   }
  }));
  const inserted=await db.collection('exams').countDocuments({_id:{$in:plan.inserts.map(x=>x.exam._id)},status:'published',isDeleted:false});
  const dates=plan.inserts.flatMap(x=>x.dates.map(d=>d._id));
  const dated=await db.collection('examdates').countDocuments({_id:{$in:dates},status:'active'});
  if(inserted!==plan.inserts.length||dated!==dates.length)throw new Error('Post-import verification mismatch: inspect database and private backup');
  console.log(JSON.stringify({verifiedAfterWrite:true,inserted,dated},null,2));
 }finally{await client.close();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)main().catch(e=>{console.error(e instanceof Error?e.message:'Import failed');process.exitCode=1;});
