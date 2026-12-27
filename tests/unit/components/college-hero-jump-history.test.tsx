// @vitest-environment jsdom
import type {ComponentProps} from 'react';
import {fireEvent,render,screen} from '@testing-library/react';
import {describe,expect,it,vi} from 'vitest';
import {CollegeHero} from '@/components/colleges/college-hero';
import type {CollegeDoc} from '@/db/models/college.model';
vi.mock('next/navigation',()=>({usePathname:()=>'/colleges/example/courses',useRouter:()=>({prefetch:vi.fn(),push:vi.fn()})}));
vi.mock('next/link',()=>({default:({prefetch,...props}:ComponentProps<'a'>&{prefetch?:boolean|'auto'})=><a {...props} data-next-prefetch={String(prefetch)}/>}));
vi.mock('@/components/colleges/college-card-actions',()=>({CollegeCardActions:()=>null}));
describe('college hero section jump history',()=>{
 it('provides larger mobile targets for the existing review, recorded metric and source shortcuts',()=>{
  const college={_id:'example',slug:'example',name:'Example college',status:'published',isDeleted:false,contact:{website:'https://example.edu'},brochureUrl:'https://example.edu/brochure.pdf',facilities:[],categories:[],accreditation:[],approvals:[]} as unknown as CollegeDoc;
  render(<CollegeHero college={college}/>);
  for(const [name,href] of [['No published reviews yet','/colleges/example/reviews'],['See fees','/colleges/example/fees'],['See placements','/colleges/example/placements'],['Explore matching colleges','/college-match']] as const){
   const link=screen.getByRole('link',{name});expect(link).toHaveClass('min-h-11');expect(link).toHaveAttribute('href',href);
  }
  const website=screen.getByRole('link',{name:/Institution website \(recorded\)/}),brochure=screen.getByRole('link',{name:/Brochure/});
  for(const link of [website,brochure]){expect(link).toHaveClass('min-h-11');expect(link).toHaveAttribute('target','_blank');expect(link).toHaveAttribute('rel','noopener noreferrer');}
  expect(brochure).toHaveAttribute('data-analytics','brochure_download');
 });
 it('uses an exact router-managed fragment without speculative prefetch on focus or touch',()=>{
  const college={_id:'example',slug:'example',name:'Example college',status:'published',isDeleted:false,contact:{},facilities:[],categories:[],accreditation:[],approvals:[]} as unknown as CollegeDoc;
  render(<CollegeHero college={college}/>);
  const jump=screen.getByRole('link',{name:'Jump to college sections'});
  expect(jump).toHaveAttribute('href','#college-sections');
  expect(jump).toHaveAttribute('data-next-prefetch','false');
  fireEvent.focus(jump);fireEvent.touchStart(jump);
  expect(jump).toHaveAttribute('data-next-prefetch','false');
 });
});
