// @vitest-environment jsdom
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import Page,{generateMetadata} from '@/app/(public)/official-exam-catalogue/page';
import Detail from '@/app/(public)/official-exam-catalogue/[slug]/page';
import {OFFICIAL_EXAM_COURSE_OPTIONS} from '@/lib/official-exam-course-discovery';
vi.mock('next/form',()=>({default:({action,prefetch:_,children,...props}:React.FormHTMLAttributes<HTMLFormElement> &{prefetch?:boolean})=><form action={action} {...props}>{children}</form>}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props}>{children}</a>}));
vi.mock('@/components/shared/page-header',()=>({PageHeader:({title}:{title:string})=><h1>{title}</h1>}));
afterEach(cleanup);
describe('bounded official exam source context page navigation',()=>{
    it('renders exact course filter, bounded results and noindex context with pagination',async()=>{
        const props={searchParams:Promise.resolve({course:'b-tech'})};
        const {container}=render(await Page(props));
        const count=OFFICIAL_EXAM_COURSE_OPTIONS.find(c=>c.slug==='b-tech')!.count;
        expect(screen.getByLabelText('Reviewed course context')).toHaveValue('b-tech');
        expect(screen.getByRole('heading',{name:'1–24 of '+count+' source exam identities'})).toBeInTheDocument();
        expect(screen.getByText(/This does not establish which institution accepts an examination/)).toBeInTheDocument();
        expect(screen.getByRole('link',{name:'Next'})).toHaveAttribute('href','/official-exam-catalogue?page=2&course=b-tech');
        expect(container.querySelector('a[href^="/exams/"]')).toBeNull();
        expect((await generateMetadata(props)).robots).toMatchObject({index:false});
    });
    it('remounts uncontrolled filter controls on source URL change, including course context',async()=>{
        const initial=await Page({searchParams:Promise.resolve({course:'b-tech',level:'State'})});
        const {rerender}=render(initial);
        expect(screen.getByLabelText('Reviewed course context')).toHaveValue('b-tech');
        fireEvent.change(screen.getByLabelText('Reviewed course context'),{target:{value:'mba'}});
        expect(screen.getByLabelText('Reviewed course context')).toHaveValue('mba');
        rerender(await Page({searchParams:Promise.resolve({course:'mca',level:'National'})}));
        expect(screen.getByLabelText('Reviewed course context')).toHaveValue('mca');
        expect(screen.getByLabelText('Level')).toHaveValue('National');
        rerender(await Page({searchParams:Promise.resolve({})}));
        expect(screen.getByLabelText('Reviewed course context')).toHaveValue('');
        expect(screen.getByLabelText('Level')).toHaveValue('');
    });
    it('source detail context links remain on the source catalogue, not guessed canonical courses',async()=>{
        const {container}=render(await Detail({params:Promise.resolve({slug:'karnataka-ugcet'})}));
        expect(screen.getAllByRole('link',{name:'Explore this source course context'}).some(a=>a.getAttribute('href')==='/official-exam-catalogue?course=b-tech')).toBe(true);
        expect(container.querySelector('a[href^="/courses/"]')).toBeNull();
    });
});
