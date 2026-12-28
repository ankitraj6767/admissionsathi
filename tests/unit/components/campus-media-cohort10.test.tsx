// @vitest-environment jsdom
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {cleanup,render,screen} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import PhotoManifest from '../../../data/verified/institution-campus-photo-preview-10.json';
import LinkManifest from '../../../data/verified/ranked-campus-media-10.json';
import CollegeGalleryPage from '@/app/(public)/colleges/[slug]/gallery/page';
import {getLicensedCampusPhotoOverlay,validateLicensedCampusPhotoOverlaysCohort10,withoutDuplicateLicensedPhoto} from '@/lib/licensed-campus-photo-overlays';
import {getRankedCampusMedia,validateRankedCampusMedia10} from '@/lib/ranked-campus-media';
const mock=vi.hoisted(()=>({getCollegeDetail:vi.fn()}));
vi.mock('@/services/college.service',()=>({getCollegeDetail:mock.getCollegeDetail}));
vi.mock('next/navigation',()=>({notFound:()=>{throw Error('not found');}}));
afterEach(cleanup);
const profile=(row:typeof PhotoManifest.rows[number]|typeof LinkManifest.rows[number])=>({_id:'reviewed-profile',slug:'reviewed-college',name:row.institutionName,cityName:row.city,stateName:row.state,ownership:row.ownership,status:'published',isDeleted:false,contact:{website:row.officialWebsite},gallery:[],dataSourceNote:`Reviewed identity (${row.sourceId}): ${row.rankingSource}.`});
it('pins the exact 75,256 byte unchanged local historical JPEG, no APP/COM metadata, rejects drift and protects exact path',()=>{
 const row=PhotoManifest.rows[0]!,photo=row.photos[0]!,b=fs.readFileSync('public'+photo.preview.path);
 expect(validateLicensedCampusPhotoOverlaysCohort10(PhotoManifest).rows).toHaveLength(1);expect(b.length).toBe(75256);expect(createHash('sha256').update(b).digest('hex')).toBe('0719a7a73e321b3cb3b5752b8a72c0146761b02ad5d98a410b45e0a73d1bf224');
 expect(b.subarray(0,2).toString('hex')).toBe('ffd8');expect(b.subarray(-2).toString('hex')).toBe('ffd9');
 let i=2;while(i<b.length&&b[i]===0xff){while(b[i]===0xff)i++;const marker=b[i++]!;if(marker===0xda||marker===0xd9)break;expect((marker>=0xe0&&marker<=0xef)||marker===0xfe).toBe(false);const size=b.readUInt16BE(i);expect(size).toBeGreaterThanOrEqual(2);expect(i+size).toBeLessThanOrEqual(b.length);i+=size;}
 expect(fs.readdirSync('public/media/verified-campus-cohort10')).toEqual(['ir-o-u-0196.jpg']);
 const p=profile(row),overlay=getLicensedCampusPhotoOverlay(p)!;expect(overlay.photo.preview.path).toBe(photo.preview.path);
 for(const patch of [{status:'draft'},{isDeleted:true},{cityName:'Other'},{dataSourceNote:'Unreviewed'}])expect(getLicensedCampusPhotoOverlay({...p,...patch})).toBeNull();
 for(const mutate of [(m:typeof PhotoManifest)=>{m.rows[0]!.photos[0]!.license='CC BY-SA 3.0';},(m:typeof PhotoManifest)=>{m.rows[0]!.photos[0]!.filePageRevisionId++;},(m:typeof PhotoManifest)=>{m.rows[0]!.photos[0]!.author='Other';},(m:typeof PhotoManifest)=>{m.rows[0]!.photos[0]!.preview.path='/media/verified-campus-cohort9/ir-c-c-43921.jpg';}]){
  const m=structuredClone(PhotoManifest);mutate(m);expect(()=>validateLicensedCampusPhotoOverlaysCohort10(m)).toThrow();
 }
 const other={kind:'image' as const,url:'/uploads/editor.jpg'};
 expect(withoutDuplicateLicensedPhoto([{kind:'image',url:photo.preview.path},{kind:'image',url:photo.previewSourceUrl},{kind:'image',url:photo.previewSourceUrl.replace('500px-','800px-')},other],overlay)).toEqual([other]);
 expect(withoutDuplicateLicensedPhoto([{kind:'image',url:photo.preview.path+'?v=2'},other],null)).toEqual([other]);
});
it('preserves Kashmir existing official source and renders one exact attributed department-specific photograph, not generic or no-photo claims',async()=>{
 const row=PhotoManifest.rows[0]!,p=profile(row),photo=row.photos[0]!;
 mock.getCollegeDetail.mockReset().mockResolvedValue({college:p});
 render(await CollegeGalleryPage({params:Promise.resolve({slug:p.slug})}));
 expect(screen.getAllByRole('img')).toHaveLength(1);
 expect(screen.getByRole('img',{name:photo.caption})).toHaveAttribute('src',photo.preview.path);
 expect(screen.getByText(/Photograph: TheAutumnal/)).toBeVisible();
 expect(screen.getByRole('link',{name:/CC BY-SA 4.0/})).toHaveAttribute('href',photo.licenseUrl);
 expect(screen.getByRole('link',{name:/Reviewed file revision/})).toHaveAttribute('href',photo.filePageRevisionUrl);
 expect(screen.getByRole('link',{name:/View original file and attribution/})).toHaveAttribute('href',photo.sourceUrl);
 expect(screen.getByText(/independently licensed photograph is shown separately/)).toBeVisible();
 expect(screen.getByRole('link',{name:'Open institution source (PDF)'})).toHaveAttribute('href',getRankedCampusMedia(p)[0]!.sourceUrl);
 expect(screen.queryByText('No published campus media available')).toBeNull();
 expect(mock.getCollegeDetail).toHaveBeenCalledExactlyOnceWith(p.slug);
});
it('pins three exact official link-only sources, rejects changed document or query guard, retains all other identity checks',()=>{
 expect(validateRankedCampusMedia10(LinkManifest)).toBe(true);
 expect(LinkManifest.rows.map(r=>r.sourceId)).toEqual(['IR-O-U-0136','IR-C-C-41035','IR-P-S-58036']);
 for(const r of LinkManifest.rows){
  const p=profile(r);expect(getRankedCampusMedia(p)).toEqual([r]);
  for(const patch of [{status:'draft'},{name:'Other'},{cityName:'Other'},{ownership:'Private'},{isDeleted:true},{dataSourceNote:'No marker'},{contact:{website:'https://wrong.example/'}}])expect(getRankedCampusMedia({...p,...patch})).toEqual([]);
 }
 for(const mutate of [(m:typeof LinkManifest)=>{m.rows[0]!.sourceUrl=m.rows[0]!.sourceUrl.replace('#page=1','#page=2');},(m:typeof LinkManifest)=>{m.rows[2]!.sourceUrl+='?album_cat=campus-buildings';},(m:typeof LinkManifest)=>{m.rows[1]=m.rows[0]!;}]){const m=structuredClone(LinkManifest);mutate(m);expect(validateRankedCampusMedia10(m)).toBe(false);}
});
it.each(LinkManifest.rows)('shows only official source link, no local photograph or inferred facility for $institutionName',async row=>{
 const p=profile(row);
 mock.getCollegeDetail.mockReset().mockResolvedValue({college:p});
 render(await CollegeGalleryPage({params:Promise.resolve({slug:p.slug})}));
 expect(screen.getByRole('heading',{name:row.title})).toBeVisible();expect(screen.getByText(row.sourceScope)).toBeVisible();
 const link=screen.getByRole('link',{name:row.kind==='photo-document'?'Open institution source (PDF)':'Open institution source'});
 expect(link).toHaveAttribute('href',row.sourceUrl);expect(link).toHaveAttribute('rel','noopener noreferrer');expect(link).toHaveAttribute('target','_blank');
 expect(screen.getByText('No editor-uploaded gallery media')).toBeVisible();expect(screen.queryByText('No published campus media available')).toBeNull();
 expect(screen.queryByRole('img')).toBeNull();expect(document.querySelectorAll('iframe,video,audio')).toHaveLength(0);
 expect(mock.getCollegeDetail).toHaveBeenCalledExactlyOnceWith(p.slug);
});
