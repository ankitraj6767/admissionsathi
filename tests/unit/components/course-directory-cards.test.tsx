// @vitest-environment jsdom
import { render,screen,within } from '@testing-library/react';
import { describe,expect,it,vi } from 'vitest';
import { CourseCard } from '@/components/courses/course-card-view';
import { CourseStreamShortcuts } from '@/components/courses/course-stream-shortcuts';
vi.mock('next/navigation',()=>({useSearchParams:()=>new URLSearchParams('q=physics&level=Postgraduate&exam=gate&feeMax=0&category=science&sort=fee-low&page=9'),useRouter:()=>({prefetch:vi.fn(),push:vi.fn()})}));
describe('course directory cards and shortcuts',()=>{
    it('preserves exact zero/foreign fees and stored count without a Popular or current quote claim',()=>{
        const course={id:'x',slug:'physics',name:'Physics',categoryName:'Science',level:'Postgraduate',durationLabel:'',feeMin:0,feeCurrency:'USD',collegeCount:0,isFeatured:true};
        const {rerender}=render(<CourseCard course={course}/>);
        expect(screen.getByText(/US\$0|\$0/)).toBeInTheDocument();
        expect(screen.getByText('0')).toBeInTheDocument();
        expect(screen.getByText('Featured')).toBeInTheDocument();
        expect(screen.queryByText('Popular')).not.toBeInTheDocument();
        expect(screen.getByRole('link',{name:'Physics'})).toHaveAttribute('href','/courses/physics');
        expect(screen.getByRole('link',{name:'Admission guide for Physics'})).toHaveAttribute('href','/courses/physics/admission');
        rerender(<CourseCard course={{...course,feeCurrency:undefined,collegeCount:undefined}}/>);
        expect(screen.getByText('0 (currency not recorded)')).toBeInTheDocument();
        expect(screen.getAllByText('Not recorded')).toHaveLength(2);
    });
    it('uses actual live URL for stream shortcuts, retains fee zero and all active context, resets page',()=>{
        render(<CourseStreamShortcuts categories={[{label:'Science',value:'science'},{label:'Engineering',value:'engineering'}]} initialParams={{q:'representative',page:'2'}}/>);
        const nav=screen.getByRole('navigation',{name:'Browse courses by stream'});
        const change=new URL(within(nav).getByRole('link',{name:'Engineering'}).getAttribute('href')!,'https://example.edu');
        expect(Object.fromEntries(change.searchParams)).toEqual({q:'physics',category:'engineering',level:'Postgraduate',exam:'gate',feeMax:'0',sort:'fee-low'});
        const remove=new URL(within(nav).getByRole('link',{name:'Remove stream: Science'}).getAttribute('href')!,'https://example.edu');
        expect(remove.searchParams.has('category')).toBe(false);
        expect(remove.searchParams.get('q')).toBe('physics');
    });
});
