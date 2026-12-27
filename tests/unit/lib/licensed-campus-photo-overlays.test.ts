import {describe,it,expect} from 'vitest';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import manifest from '../../../data/verified/institution-campus-photo-preview-4.json';
import {getLicensedCampusPhotoOverlay,validateLicensedCampusPhotoOverlays,withoutDuplicateLicensedPhoto} from '@/lib/licensed-campus-photo-overlays';
const profile=(row:typeof manifest.rows[number])=>({_id:'public-profile',name:row.institutionName,cityName:row.city,stateName:row.state,ownership:row.ownership,contact:{website:row.officialWebsite},status:'published',isDeleted:false,dataSourceNote:`Reviewed identity (${row.sourceId}): ${row.rankingSource}. Independent evidence.`});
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
