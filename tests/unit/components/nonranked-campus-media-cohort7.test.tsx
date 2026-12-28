// @vitest-environment jsdom
import {cleanup,render,screen} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import data from '../../../data/verified/nonranked-campus-media-7.json';
import CollegeGalleryPage from '@/app/(public)/colleges/[slug]/gallery/page';
import {getNonrankedCampusMediaReferencesCohort7,validateNonrankedCampusMedia7} from '@/lib/nonranked-campus-media-cohort7';
import {getNonrankedCampusMediaReferences} from '@/lib/nonranked-campus-references';
import {getNonrankedCampusMediaReferencesCohort6} from '@/lib/nonranked-campus-media-cohort6';
import {getNonrankedCampusMediaReferencesCohort5} from '@/lib/nonranked-campus-media-cohort5';
import {getNonrankedCampusMediaReferencesCohort4} from '@/lib/nonranked-campus-media-cohort4';
import {getNonrankedCampusMediaReferencesCohort3} from '@/lib/nonranked-campus-media-cohort3';
import {getNonrankedCampusMediaReferencesCohort2} from '@/lib/nonranked-campus-media-cohort2';
const mock=vi.hoisted(()=>({getCollegeDetail:vi.fn()}));
vi.mock('@/services/college.service',()=>({getCollegeDetail:mock.getCollegeDetail}));
vi.mock('next/navigation',()=>({notFound:()=>{throw Error('not found');}}));
afterEach(cleanup);
const profile=(row:typeof data.rows[number])=>({_id:'reviewed-profile',slug:'reviewed-college',name:row.institutionName,cityName:row.city,stateName:row.state,ownership:row.ownership,status:'published',isDeleted:false,contact:{website:row.officialWebsite},gallery:[],dataSourceNote:'Official institution identity ('+row.sourceId+'): '+row.governmentSource+'. Campus: '+row.locationSource+'. Rank and other metrics not verified.'});
it('pins two exact issuer source documents and all identity fields, no earlier duplicate rows',()=>{
 expect(validateNonrankedCampusMedia7(data)).toBe(true);expect(data.rows.map(r=>r.sourceId)).toEqual(["issuer-iit-tirupati", "issuer-nit-andhra-pradesh"]);
 for(const row of data.rows){
  const p=profile(row);expect(getNonrankedCampusMediaReferencesCohort7(p)).toEqual([row]);expect(getNonrankedCampusMediaReferences(p)).toEqual([]);expect(getNonrankedCampusMediaReferencesCohort2(p)).toEqual([]);expect(getNonrankedCampusMediaReferencesCohort3(p)).toEqual([]);expect(getNonrankedCampusMediaReferencesCohort4(p)).toEqual([]);expect(getNonrankedCampusMediaReferencesCohort5(p)).toEqual([]);expect(getNonrankedCampusMediaReferencesCohort6(p)).toEqual([]);
  for(const patch of [{status:'draft'},{isDeleted:true},{cityName:'Other'},{name:'Other'},{ownership:'Private'},{stateName:'Other'},{dataSourceNote:p.dataSourceNote+' Unreviewed'},{contact:{website:'https://wrong.example/'}}])expect(getNonrankedCampusMediaReferencesCohort7({...p,...patch})).toEqual([]);
 }
 for(const mutate of [(m:typeof data)=>{m.rows[0]!.sourceUrl=m.rows[0]!.sourceUrl.replace('#page=1','#page=2');},(m:typeof data)=>{m.rows[1]!.sourceUrl=m.rows[1]!.sourceUrl.replace('#page=103','?q=1#page=103');},(m:typeof data)=>{m.rows[1]!.locationSource='https://cuj.ac.in/';},(m:typeof data)=>{m.rows[1]=m.rows[0]!;}]){const m=structuredClone(data);mutate(m);expect(validateNonrankedCampusMedia7(m)).toBe(false);}
});
it.each(data.rows)('renders exact historical official link, no copied media or live availability assertion for $institutionName',async row=>{
 const p=profile(row);mock.getCollegeDetail.mockReset().mockResolvedValue({college:p});
 render(await CollegeGalleryPage({params:Promise.resolve({slug:p.slug})}));
 expect(screen.getByRole('heading',{name:row.title})).toBeVisible();expect(screen.getByText(row.sourceScope)).toBeVisible();expect(screen.getByText('2026-12-28')).toBeVisible();
 const link=screen.getByRole('link',{name:'Open institution source (PDF)'});expect(link).toHaveAttribute('href',row.sourceUrl);expect(link).toHaveAttribute('rel','noopener noreferrer');expect(link).toHaveAttribute('target','_blank');
 expect(screen.getByText('No editor-uploaded gallery media')).toBeVisible();expect(screen.queryByText('No published campus media available')).toBeNull();expect(screen.queryByRole('img')).toBeNull();expect(document.querySelectorAll('iframe,video,audio')).toHaveLength(0);
 expect(mock.getCollegeDetail).toHaveBeenCalledExactlyOnceWith(p.slug);
});
