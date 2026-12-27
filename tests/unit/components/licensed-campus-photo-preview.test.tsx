// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {render,screen} from '@testing-library/react';
import manifest from '../../../data/verified/institution-campus-photo-preview-4.json';
import manifest5 from '../../../data/verified/institution-campus-photo-preview-5.json';
import media from '../../../data/verified/institution-media-references-1.json';
import ranked from '../../../data/verified/ranked-campus-media-4.json';
import {CollegeMediaReferences} from '@/components/colleges/college-media-references';
import {RankedCampusMediaPanel} from '@/components/colleges/ranked-campus-media';
import {LicensedCampusPhotoPanel} from '@/components/colleges/licensed-campus-photo-preview';
import {getLicensedCampusPhotoOverlay} from '@/lib/licensed-campus-photo-overlays';
import { validateInstitutionMediaReferences } from '@/lib/institution-media-references';
const reviewedMedia=validateInstitutionMediaReferences(media);
const overlay=(id:string)=>{const row=[...manifest.rows,...manifest5.rows].find(r=>r.sourceId===id)!;return getLicensedCampusPhotoOverlay({_id:'public-profile',name:row.institutionName,cityName:row.city,stateName:row.state,ownership:row.ownership,contact:{website:row.officialWebsite},status:'published',isDeleted:false,dataSourceNote:`Reviewed identity (${row.sourceId}): ${row.rankingSource}.`})!;};
describe('licensed photo and existing official references',()=>{
 it('BHU exact alternate Arts Faculty photo preserves the original official source card and attribution',()=>{
  const ref=reviewedMedia.rows.find(r=>r.sourceId==='IR-O-U-0500')!,item=overlay(ref.sourceId);
  expect(item.photo.preview.path).toBe('/media/verified-campus-cohort5/ir-o-u-0500.jpg');
  render(<CollegeMediaReferences reference={ref} reviewedOn={media.retrievedOn} supplementalPhoto={item}/>);
  expect(screen.getAllByRole('img')).toHaveLength(1);expect(screen.getByRole('img')).toHaveAttribute('src',item.photo.preview.path);
  expect(screen.getByRole('img')).toHaveAttribute('alt',item.photo.caption);
  expect(screen.queryByText(ref.missingPhotoNote!)).toBeNull();
  expect(screen.getByRole('link',{name:/CC BY-SA 4.0/})).toHaveAttribute('href',item.photo.licenseUrl);
  expect(screen.getByRole('link',{name:/Reviewed file revision/})).toHaveAttribute('href',item.photo.filePageRevisionUrl);
  for(const m of ref.media)expect(screen.getByRole('link',{name:m.title+' (opens in a new tab)'})).toHaveAttribute('href',m.sourceUrl);
 });
 it('BHU unreviewed profile still has its source-only card and honest missing-photo note',()=>{
  const ref=reviewedMedia.rows.find(r=>r.sourceId==='IR-O-U-0500')!;
  const item=getLicensedCampusPhotoOverlay({_id:'public-profile',name:ref.institutionName,cityName:ref.city,stateName:ref.state,ownership:ref.ownership,contact:{website:ref.officialWebsite},status:'published',isDeleted:false,dataSourceNote:'Unreviewed source'});
  expect(item).toBeNull();render(<CollegeMediaReferences reference={ref} reviewedOn={media.retrievedOn} supplementalPhoto={item}/>);
  expect(screen.queryByRole('img')).toBeNull();expect(screen.getByText(ref.missingPhotoNote!)).toBeVisible();
  for(const m of ref.media)expect(screen.getByRole('link',{name:m.title+' (opens in a new tab)'})).toHaveAttribute('href',m.sourceUrl);
 });
 it('Osmania has one exact historical architecture photo and visible original/license links',()=>{
  const item=overlay('IR-O-U-0027');render(<LicensedCampusPhotoPanel overlay={item}/>);
  expect(screen.getAllByRole('img')).toHaveLength(1);expect(screen.getByRole('img')).toHaveAttribute('src',item.photo.preview.path);
  expect(screen.getByRole('img')).toHaveAttribute('alt',item.photo.caption);expect(screen.getByText(/2016/,{selector:'figcaption p:nth-child(1)'})).toBeVisible();
  expect(screen.getByRole('link',{name:/CC BY-SA 4.0/})).toHaveAttribute('href',item.photo.licenseUrl);expect(screen.getByRole('link',{name:/View original file/})).toHaveAttribute('href',item.photo.sourceUrl);
  expect(document.querySelectorAll('iframe,video,audio')).toHaveLength(0);
 });
 it('BITS retains separate official source link without contradictory unavailable-photo prose',()=>{
  const item=overlay('IR-P-U-0391'),rows=ranked.rows.filter(r=>r.sourceId==='IR-P-U-0391');
  render(<><LicensedCampusPhotoPanel overlay={item}/><RankedCampusMediaPanel rows={rows} licensedPreviewAvailable/></>);
  expect(screen.getAllByRole('img')).toHaveLength(1);expect(screen.getByRole('img')).toHaveAttribute('src',item.photo.preview.path);expect(screen.getByRole('link',{name:/CC BY-SA 4.0/})).toHaveAttribute('href',item.photo.licenseUrl);expect(screen.getByRole('link',{name:/Reviewed file revision/})).toHaveAttribute('href',item.photo.filePageRevisionUrl);expect(screen.queryByText(/No independently licensed photo is verified/)).toBeNull();expect(screen.getByRole('link',{name:/Open institution source/})).toHaveAttribute('href',rows[0]!.sourceUrl);expect(document.querySelectorAll('iframe,video,audio')).toHaveLength(0);
 });
});
