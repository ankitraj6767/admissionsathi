import {describe,it,expect} from 'vitest';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import manifest from '../../../data/verified/institution-campus-photo-preview-4.json';
import manifest5 from '../../../data/verified/institution-campus-photo-preview-5.json';
import manifest6 from '../../../data/verified/institution-campus-photo-preview-6.json';
import manifest7 from '../../../data/verified/institution-campus-photo-preview-7.json';
import manifest8 from '../../../data/verified/institution-campus-photo-preview-8.json';
import manifest9 from '../../../data/verified/institution-campus-photo-preview-9.json';
import {getLicensedCampusPhotoOverlay,validateLicensedCampusPhotoOverlays,validateLicensedCampusPhotoOverlaysCohort5,validateLicensedCampusPhotoOverlaysCohort6,validateLicensedCampusPhotoOverlaysCohort7,validateLicensedCampusPhotoOverlaysCohort8,validateLicensedCampusPhotoOverlaysCohort9,withoutDuplicateLicensedPhoto} from '@/lib/licensed-campus-photo-overlays';
const profile=(row:typeof manifest.rows[number]|typeof manifest5.rows[number]|typeof manifest6.rows[number]|typeof manifest7.rows[number]|typeof manifest8.rows[number]|typeof manifest9.rows[number])=>({_id:'public-profile',name:row.institutionName,cityName:row.city,stateName:row.state,ownership:row.ownership,contact:{website:row.officialWebsite},status:'published',isDeleted:false,dataSourceNote:`Reviewed identity (${row.sourceId}): ${row.rankingSource}. Independent evidence.`});
/** JPEG APP metadata before the first scan. Exact pinned blobs additionally prevent drift. */
function metadataMarkers(bytes:Buffer):number[]{
 const markers:number[]=[];let i=2;
 while(i<bytes.length&&bytes[i]===0xff){
  while(i<bytes.length&&bytes[i]===0xff)i++;
  const marker=bytes[i++]!;
  if(marker===0xda||marker===0xd9)break;
  const size=bytes.readUInt16BE(i),payload=bytes.subarray(i+2,i+size);
  if((marker>=0xe0&&marker<=0xef)||marker===0xfe){
   markers.push(marker);
   // Only the AMU colour profile is allowed; no EXIF, XMP, IPTC or comments.
   expect(marker).toBe(0xe2);
   expect(payload.subarray(0,12).equals(Buffer.from('ICC_PROFILE\0','ascii'))).toBe(true);
   expect(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|\+\d[\d .()\-]{7,}\d|(?:phone|mobile|telephone|contact)\s*[:=]?\s*\d/i.test(payload.toString('latin1'))).toBe(false);
  }
  i+=size;
 }
 return markers;
}
describe('reviewed exact historical campus previews',()=>{
 it('validates exactly three pinned licensed identities and unchanged local JPEG bytes',()=>{
  expect(validateLicensedCampusPhotoOverlays(manifest).rows).toHaveLength(3);
  for(const row of manifest.rows){const overlay=getLicensedCampusPhotoOverlay(profile(row));expect(overlay?.photo.preview.path).toBe(row.photos[0]!.preview.path);const bytes=fs.readFileSync('public'+row.photos[0]!.preview.path);expect(bytes.length).toBe(row.photos[0]!.preview.bytes);expect(createHash('sha256').update(bytes).digest('hex')).toBe(row.photos[0]!.preview.sha256);expect(bytes.subarray(0,2).toString('hex')).toBe('ffd8');expect(bytes.subarray(-2).toString('hex')).toBe('ffd9');expect(metadataMarkers(bytes)).toEqual(row.sourceId==='IR-O-U-0496'?[0xe2]:[]);}
  expect(manifest.withheld.map(r=>r.sourceId)).toEqual(['IR-E-U-0467']);
  expect(JSON.stringify(manifest).includes('IR-O-U-0500')).toBe(false);
  for(const id of ['IR-E-U-0467','IR-O-U-0500'])expect(fs.existsSync('public/media/verified-campus-cohort4/'+id.toLowerCase()+'.jpg')).toBe(false);
 });
 it('rejects drift, unreviewed source, demo, unpublished and arbitrary identity',()=>{
  const row=manifest.rows[0]!,p=profile(row);
  for(const wrong of [{...p,name:'Other university'},{...p,cityName:'Other city'},{...p,isDeleted:true},{...p,status:'draft'},{...p,dataSourceNote:p.dataSourceNote+' demo'},{...p,contact:{website:'https://example.org/'}},{...p,dataSourceNote:'Unreviewed source'}])expect(getLicensedCampusPhotoOverlay(wrong)).toBeNull();
  const altered=structuredClone(manifest);altered.rows[0]!.photos[0]!.author='Unreviewed author';expect(()=>validateLicensedCampusPhotoOverlays(altered)).toThrow();
 });
 it('reserves local licensed asset paths for exact overlay and drops matching editor duplicate without losing other media',()=>{
  const row=manifest.rows[0]!,overlay=getLicensedCampusPhotoOverlay(profile(row));expect(overlay).not.toBeNull();
  const path=row.photos[0]!.preview.path,other={kind:'image' as const,url:'/uploads/editor-photo.jpg'};
  expect(withoutDuplicateLicensedPhoto([{kind:'image',url:path},{kind:'image',url:path+'?v=1'},{kind:'image',url:row.photos[0]!.previewSourceUrl},other],overlay)).toEqual([other]);
  expect(withoutDuplicateLicensedPhoto([{kind:'image',url:path},other],null)).toEqual([other]);
 });
});

describe('separate exact cohort5 metadata-safe previews',()=>{
 it('pins precisely two additional unchanged JPEGs without APP, COM or any alternate withheld file',()=>{
  expect(validateLicensedCampusPhotoOverlaysCohort5(manifest5).rows).toHaveLength(2);
  expect(manifest5.rows.map(r=>r.sourceId)).toEqual(['IR-O-U-0500','IR-O-U-0027']);
  for(const row of manifest5.rows){
   const photo=row.photos[0]!,bytes=fs.readFileSync('public'+photo.preview.path);
   expect(bytes.length).toBe(photo.preview.bytes);expect(createHash('sha256').update(bytes).digest('hex')).toBe(photo.preview.sha256);
   expect(bytes.subarray(0,2).toString('hex')).toBe('ffd8');expect(bytes.subarray(-2).toString('hex')).toBe('ffd9');
   expect(metadataMarkers(bytes)).toEqual([]);
   expect(getLicensedCampusPhotoOverlay(profile(row))?.photo.preview.path).toBe(photo.preview.path);
  }
  expect(fs.existsSync('public/media/verified-campus-cohort4/ir-o-u-0500.jpg')).toBe(false);
  for(const id of ['IR-E-U-0467','IR-O-U-0439'])expect(fs.existsSync('public/media/verified-campus-cohort5/'+id.toLowerCase()+'.jpg')).toBe(false);
 });
 it('rejects altered license version, prior cohort path, wrong photo, draft and unrelated source marker',()=>{
  for(const update of [
   (m:typeof manifest5)=>{m.rows[0]!.photos[0]!.license='CC BY-SA 2.0';},
   (m:typeof manifest5)=>{m.rows[0]!.photos[0]!.preview.path='/media/verified-campus-cohort4/ir-o-u-0500.jpg';},
   (m:typeof manifest5)=>{m.rows[0]!.photos[0]!.fileTitle='Unreviewed image.jpg';},
  ]){const altered=structuredClone(manifest5);update(altered);expect(()=>validateLicensedCampusPhotoOverlaysCohort5(altered)).toThrow();}
  const p=profile(manifest5.rows[0]!);expect(getLicensedCampusPhotoOverlay({...p,status:'draft'})).toBeNull();expect(getLicensedCampusPhotoOverlay({...p,dataSourceNote:'Unreviewed identity'})).toBeNull();
 });
 it('protects both local path families, exact duplicates and keeps unrelated editor images',()=>{
  const a=manifest5.rows[0]!,b=manifest.rows[0]!,photo=a.photos[0]!,overlay=getLicensedCampusPhotoOverlay(profile(a))!;
  const other={kind:'image' as const,url:'/uploads/other-photo.jpg'};
  expect(withoutDuplicateLicensedPhoto([{kind:'image',url:photo.preview.path},{kind:'image',url:photo.preview.path+'?v=1'},{kind:'image',url:photo.previewSourceUrl},{kind:'image',url:b.photos[0]!.preview.path},other],overlay)).toEqual([other]);
  expect(withoutDuplicateLicensedPhoto([{kind:'image',url:photo.preview.path},{kind:'image',url:b.photos[0]!.preview.path},other],null)).toEqual([other]);
 });
});

describe('cohort6 exact unchanged historical campus photos',()=>{
 it('pins four new exact identities and byte-identical 500px JPEG assets with no APP/COM segments',()=>{
  expect(validateLicensedCampusPhotoOverlaysCohort6(manifest6).rows).toHaveLength(4);
  expect(manifest6.rows.reduce((n,r)=>n+r.photos[0]!.preview.bytes,0)).toBe(170289);
  expect(manifest6.rows.map(r=>r.sourceId).sort()).toEqual(['IR-E-U-0064','IR-E-U-0273','IR-E-U-0577','IR-O-U-0323']);
  for(const row of manifest6.rows){
   const p=row.photos[0]!,b=fs.readFileSync('public'+p.preview.path);
   expect(b.length).toBe(p.preview.bytes);expect(createHash('sha256').update(b).digest('hex')).toBe(p.preview.sha256);
   expect(b.subarray(0,2).toString('hex')).toBe('ffd8');expect(b.subarray(-2).toString('hex')).toBe('ffd9');
   expect(metadataMarkers(b)).toEqual([]);expect(getLicensedCampusPhotoOverlay(profile(row))?.photo.preview.path).toBe(p.preview.path);
  }
  expect(fs.readdirSync('public/media/verified-campus-cohort6').sort()).toEqual(['ir-e-u-0064.jpg','ir-e-u-0273.jpg','ir-e-u-0577.jpg','ir-o-u-0323.jpg']);
 });
 it('rejects altered author, campus marker and arbitrary licensed paths or source revision',()=>{
  for(const modify of [
   (m:typeof manifest6)=>{m.rows[0]!.photos[0]!.author='Unreviewed';},
   (m:typeof manifest6)=>{m.rows[0]!.photos[0]!.filePageRevisionId++;},
   (m:typeof manifest6)=>{m.rows[0]!.photos[0]!.preview.path='/media/verified-campus-cohort5/ir-o-u-0500.jpg';},
  ]){const m=structuredClone(manifest6);modify(m);expect(()=>validateLicensedCampusPhotoOverlaysCohort6(m)).toThrow();}
  const c=profile(manifest6.rows[0]!);expect(getLicensedCampusPhotoOverlay({...c,status:'draft'})).toBeNull();expect(getLicensedCampusPhotoOverlay({...c,dataSourceNote:'Unreviewed'})).toBeNull();
 });
 it('reserves cohort6 local paths and exact original/variant duplicates; prior cohorts and other editor media preserved',()=>{
  const row=manifest6.rows[0]!,photo=row.photos[0]!,overlay=getLicensedCampusPhotoOverlay(profile(row))!;
  const other={kind:'image' as const,url:'/uploads/other.jpg'};
  expect(withoutDuplicateLicensedPhoto([{kind:'image',url:photo.preview.path},{kind:'image',url:photo.preview.path+'?v=2'},{kind:'image',url:photo.previewSourceUrl},{kind:'image',url:photo.previewSourceUrl.replace('500px-','800px-')},{kind:'image',url:manifest5.rows[0]!.photos[0]!.preview.path},other],overlay)).toEqual([other]);
  expect(withoutDuplicateLicensedPhoto([{kind:'image',url:photo.preview.path},other],null)).toEqual([other]);
 });
});

describe('exact cohort7 local photo previews',()=>{
 it('pins four new unchanged source JPEGs, only one exact CC0 dedication',()=>{
  expect(validateLicensedCampusPhotoOverlaysCohort7(manifest7).rows).toHaveLength(4);
  expect(manifest7.rows.reduce((n,r)=>n+r.photos[0]!.preview.bytes,0)).toBe(294710);
  expect(manifest7.rows.filter(r=>r.photos[0]!.license==='CC0 1.0').map(r=>r.sourceId)).toEqual(['IR-G-U-0485']);
  for(const row of manifest7.rows){
   const p=row.photos[0]!,b=fs.readFileSync('public'+p.preview.path);
   expect(b.length).toBe(p.preview.bytes);expect(createHash('sha256').update(b).digest('hex')).toBe(p.preview.sha256);
   expect(b.subarray(0,2).toString('hex')).toBe('ffd8');expect(b.subarray(-2).toString('hex')).toBe('ffd9');
   expect(metadataMarkers(b)).toEqual([]);expect(getLicensedCampusPhotoOverlay(profile(row))?.photo.preview.path).toBe(p.preview.path);
  }
  expect(fs.readdirSync('public/media/verified-campus-cohort7').sort()).toEqual(['ir-g-u-0381.jpg','ir-g-u-0485.jpg','ir-o-u-0052.jpg','ir-o-u-0056.jpg']);
  expect(fs.existsSync('public/media/verified-campus-cohort7/ir-e-u-0055.jpg')).toBe(false);
 });
 it('rejects license substitution on both CC0 and CC BY-SA rows and preserves earlier license restriction',()=>{
  const m=structuredClone(manifest7),cc0=m.rows.find(r=>r.sourceId==='IR-G-U-0485')!;
  cc0.photos[0]!.license='CC BY-SA 4.0';cc0.photos[0]!.licenseUrl='https://creativecommons.org/licenses/by-sa/4.0/';
  expect(()=>validateLicensedCampusPhotoOverlaysCohort7(m)).toThrow();
  const m2=structuredClone(manifest7),sa=m2.rows.find(r=>r.sourceId==='IR-G-U-0381')!;
  sa.photos[0]!.license='CC0 1.0';sa.photos[0]!.licenseUrl='https://creativecommons.org/publicdomain/zero/1.0/';
  expect(()=>validateLicensedCampusPhotoOverlaysCohort7(m2)).toThrow();
  const old=structuredClone(manifest6);old.rows[0]!.photos[0]!.license='CC0 1.0';
  expect(()=>validateLicensedCampusPhotoOverlaysCohort6(old)).toThrow();
 });
 it('reserves cohort7 paths and drops exact remote variant; keeps other editor entries',()=>{
  const row=manifest7.rows[0]!,p=row.photos[0]!,overlay=getLicensedCampusPhotoOverlay(profile(row))!,other={kind:'image' as const,url:'/uploads/editor.jpg'};
  expect(withoutDuplicateLicensedPhoto([{kind:'image',url:p.preview.path},{kind:'image',url:p.previewSourceUrl},{kind:'image',url:p.previewSourceUrl.replace('500px-','800px-')},{kind:'image',url:manifest6.rows[0]!.photos[0]!.preview.path},other],overlay)).toEqual([other]);
  expect(withoutDuplicateLicensedPhoto([{kind:'image',url:p.preview.path},other],null)).toEqual([other]);
 });
});

describe('cohort8 exact unchanged historical campus photos',()=>{
 it('pins four new exact identities and byte-identical 500px JPEG assets with no APP/COM segments',()=>{
  expect(validateLicensedCampusPhotoOverlaysCohort8(manifest8).rows).toHaveLength(4);
  expect(manifest8.rows.reduce((n,r)=>n+r.photos[0]!.preview.bytes,0)).toBe(220116);
  expect(manifest8.rows.map(r=>r.sourceId).sort()).toEqual(['IR-E-U-0184','IR-E-U-0410','IR-M-S-8904','IR-O-U-0190']);
  for(const row of manifest8.rows){
   const p=row.photos[0]!,b=fs.readFileSync('public'+p.preview.path);
   expect(b.length).toBe(p.preview.bytes);expect(createHash('sha256').update(b).digest('hex')).toBe(p.preview.sha256);
   expect(b.subarray(0,2).toString('hex')).toBe('ffd8');expect(b.subarray(-2).toString('hex')).toBe('ffd9');
   expect(metadataMarkers(b)).toEqual([]);expect(getLicensedCampusPhotoOverlay(profile(row))?.photo.preview.path).toBe(p.preview.path);
  }
  expect(fs.readdirSync('public/media/verified-campus-cohort8').sort()).toEqual(['ir-e-u-0184.jpg','ir-e-u-0410.jpg','ir-m-s-8904.jpg','ir-o-u-0190.jpg']);
 });
 it('rejects altered author, campus marker and arbitrary licensed paths or source revision',()=>{
  for(const modify of [
   (m:typeof manifest8)=>{m.rows[0]!.photos[0]!.author='Unreviewed';},
   (m:typeof manifest8)=>{m.rows[0]!.photos[0]!.license='CC0 1.0';m.rows[0]!.photos[0]!.licenseUrl='https://creativecommons.org/publicdomain/zero/1.0/';},
   (m:typeof manifest8)=>{m.rows[0]!.photos[0]!.filePageRevisionId++;},
   (m:typeof manifest8)=>{m.rows[0]!.photos[0]!.preview.path='/media/verified-campus-cohort5/ir-o-u-0500.jpg';},
  ]){const m=structuredClone(manifest8);modify(m);expect(()=>validateLicensedCampusPhotoOverlaysCohort8(m)).toThrow();}
  const c=profile(manifest8.rows[0]!);expect(getLicensedCampusPhotoOverlay({...c,status:'draft'})).toBeNull();expect(getLicensedCampusPhotoOverlay({...c,dataSourceNote:'Unreviewed'})).toBeNull();
 });
 it('reserves cohort8 local paths and exact original/variant duplicates; prior cohorts and other editor media preserved',()=>{
  const row=manifest8.rows[0]!,photo=row.photos[0]!,overlay=getLicensedCampusPhotoOverlay(profile(row))!;
  const other={kind:'image' as const,url:'/uploads/other.jpg'};
  expect(withoutDuplicateLicensedPhoto([{kind:'image',url:photo.preview.path},{kind:'image',url:photo.preview.path+'?v=2'},{kind:'image',url:photo.previewSourceUrl},{kind:'image',url:photo.previewSourceUrl.replace('500px-','800px-')},{kind:'image',url:manifest5.rows[0]!.photos[0]!.preview.path},other],overlay)).toEqual([other]);
  expect(withoutDuplicateLicensedPhoto([{kind:'image',url:photo.preview.path},other],null)).toEqual([other]);
 });
});

describe('cohort9 two exact unchanged historical campus photos',()=>{
 it('pins exact two safe Commons-derived JPEGs with unique paths and no APP/COM segments',()=>{
  expect(validateLicensedCampusPhotoOverlaysCohort9(manifest9).rows).toHaveLength(2);
  expect(manifest9.rows.reduce((n,r)=>n+r.photos[0]!.preview.bytes,0)).toBe(140179);
  expect(manifest9.rows.map(r=>r.sourceId).sort()).toEqual(['IR-C-C-43921','IR-P-U-0051']);
  for(const row of manifest9.rows){
   const p=row.photos[0]!,b=fs.readFileSync('public'+p.preview.path);
   expect(b.length).toBe(p.preview.bytes);expect(createHash('sha256').update(b).digest('hex')).toBe(p.preview.sha256);
   expect(b.subarray(0,2).toString('hex')).toBe('ffd8');expect(b.subarray(-2).toString('hex')).toBe('ffd9');
   expect(metadataMarkers(b)).toEqual([]);expect(getLicensedCampusPhotoOverlay(profile(row))?.photo.preview.path).toBe(p.preview.path);
   expect(p.preview.width).toBe(500);expect(p.preview.height).toBe(375);expect(p.license).toBe('CC BY-SA 4.0');
  }
  expect(fs.readdirSync('public/media/verified-campus-cohort9').sort()).toEqual(['ir-c-c-43921.jpg','ir-p-u-0051.jpg']);
 });
 it('rejects wrong license, changed author, identity, revision and existing protected path',()=>{
  for(const modify of [
   (m:typeof manifest9)=>{m.rows[0]!.photos[0]!.author='Unreviewed';},
   (m:typeof manifest9)=>{m.rows[0]!.photos[0]!.license='CC BY-SA 3.0';m.rows[0]!.photos[0]!.licenseUrl='https://creativecommons.org/licenses/by-sa/3.0/';},
   (m:typeof manifest9)=>{m.rows[0]!.photos[0]!.filePageRevisionId++;},
   (m:typeof manifest9)=>{m.rows[0]!.photos[0]!.preview.path='/media/verified-campus-cohort8/ir-e-u-0184.jpg';},
  ]){const m=structuredClone(manifest9);modify(m);expect(()=>validateLicensedCampusPhotoOverlaysCohort9(m)).toThrow();}
  const c=profile(manifest9.rows[0]!);expect(getLicensedCampusPhotoOverlay({...c,status:'draft'})).toBeNull();expect(getLicensedCampusPhotoOverlay({...c,dataSourceNote:'Unreviewed'})).toBeNull();expect(getLicensedCampusPhotoOverlay({...c,cityName:'Other city'})).toBeNull();
 });
 it('reserves cohort9 paths and drops exact source variants, preserving unrelated editor media and old cohorts',()=>{
  const row=manifest9.rows[0]!,photo=row.photos[0]!,overlay=getLicensedCampusPhotoOverlay(profile(row))!;
  const other={kind:'image' as const,url:'/uploads/other.jpg'};
  expect(withoutDuplicateLicensedPhoto([{kind:'image',url:photo.preview.path},{kind:'image',url:photo.preview.path+'?v=2'},{kind:'image',url:photo.previewSourceUrl},{kind:'image',url:photo.previewSourceUrl.replace('500px-','800px-')},{kind:'image',url:manifest8.rows[0]!.photos[0]!.preview.path},other],overlay)).toEqual([other]);
  expect(withoutDuplicateLicensedPhoto([{kind:'image',url:photo.preview.path},other],null)).toEqual([other]);
  expect(getLicensedCampusPhotoOverlay(profile(manifest8.rows[0]!))?.photo.preview.path).toBe(manifest8.rows[0]!.photos[0]!.preview.path);
 });
});
