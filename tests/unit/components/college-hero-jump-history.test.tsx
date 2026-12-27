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
