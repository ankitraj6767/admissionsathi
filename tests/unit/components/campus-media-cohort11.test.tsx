// @vitest-environment jsdom
import {cleanup,render,screen} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import data from '../../../data/verified/ranked-campus-media-11.json';
import CollegeGalleryPage from '@/app/(public)/colleges/[slug]/gallery/page';
import {getRankedCampusMedia,validateRankedCampusMedia11,getRankedCampusMediaReviewedOn} from '@/lib/ranked-campus-media';
const mock=vi.hoisted(()=>({getCollegeDetail:vi.fn()}));
vi.mock('@/services/college.service',()=>({getCollegeDetail:mock.getCollegeDetail}));
vi.mock('next/navigation',()=>({notFound:()=>{throw Error('not found');}}));
afterEach(cleanup);
const profile=(row:typeof data.rows[number])=>({_id:'reviewed-profile',slug:'reviewed-college',name:row.institutionName,cityName:row.city,stateName:row.state,ownership:row.ownership,status:'published',isDeleted:false,contact:{website:row.officialWebsite},gallery:[],dataSourceNote:`Reviewed identity (${row.sourceId}): ${row.rankingSource}.`});
it('pins exact historical issuer pages and disallows document drift, external query or identity substitution',()=>{
 expect(validateRankedCampusMedia11(data)).toBe(true);expect(data.rows.map(r=>r.sourceId)).toEqual(['IR-G-U-0171','IR-G-U-0087','IR-P-C-35006']);
 for(const row of data.rows){
  const p=profile(row);expect(getRankedCampusMedia(p)).toEqual([row]);expect(getRankedCampusMediaReviewedOn(row)).toBe('2026-12-28');
  for(const patch of [{status:'draft'},{isDeleted:true},{cityName:'Other'},{name:'Other'},{stateName:'Other'},{dataSourceNote:'No source marker'},{contact:{website:'https://wrong.example/'}}])expect(getRankedCampusMedia({...p,...patch})).toEqual([]);
 }
 for(const mutate of [(m:typeof data)=>{m.rows[0]!.sourceUrl=m.rows[0]!.sourceUrl.replace('#page=1','#page=2');},(m:typeof data)=>{m.rows[1]!.sourceUrl=m.rows[1]!.sourceUrl.replace('#page=11','?q=1#page=11');},(m:typeof data)=>{m.rows[2]=m.rows[0]!;}]){const m=structuredClone(data);mutate(m);expect(validateRankedCampusMedia11(m)).toBe(false);}
});
it.each(data.rows)('renders a historical publisher PDF link only for $institutionName',async row=>{
 const p=profile(row);mock.getCollegeDetail.mockReset().mockResolvedValue({college:p});
 render(await CollegeGalleryPage({params:Promise.resolve({slug:p.slug})}));
 expect(screen.getByRole('heading',{name:row.title})).toBeVisible();expect(screen.getByText(row.sourceScope)).toBeVisible();
 const link=screen.getByRole('link',{name:'Open institution source (PDF)'});expect(link).toHaveAttribute('href',row.sourceUrl);expect(link).toHaveAttribute('rel','noopener noreferrer');expect(link).toHaveAttribute('target','_blank');
 expect(screen.getByText('No editor-uploaded gallery media')).toBeVisible();expect(screen.queryByText('No published campus media available')).toBeNull();
 expect(screen.queryByRole('img')).toBeNull();expect(document.querySelectorAll('iframe,video,audio')).toHaveLength(0);expect(mock.getCollegeDetail).toHaveBeenCalledExactlyOnceWith(p.slug);
});
