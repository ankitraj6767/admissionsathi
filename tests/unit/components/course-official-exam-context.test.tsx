// @vitest-environment jsdom
import {cleanup,render,screen} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {CourseOfficialExamContext} from '@/components/courses/course-official-exam-context';
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props}>{children}</a>}));
afterEach(cleanup);
describe('published course admission source context navigation',()=>{
    it('matches exact slug/name/level and links to source catalogue, not accepted canonical exams',()=>{
        render(<CourseOfficialExamContext course={{slug:'b-tech',name:'Bachelor of Technology (B.Tech)',level:'Undergraduate'}}/>);
        expect(screen.getByRole('link',{name:/Explore matching official exam sources/})).toHaveAttribute('href','/official-exam-catalogue?course=b-tech');
        expect(screen.getByText(/not a list of exams accepted by every institution/)).toBeInTheDocument();
        expect(screen.getByText(/reviewed source exam identities/)).toBeInTheDocument();
    });
    it('falls back without guessing when the stored course name or level differs',()=>{
        render(<CourseOfficialExamContext course={{slug:'b-tech',name:'A renamed programme',level:'Undergraduate'}}/>);
        expect(screen.getByText(/No exact matching course identity/)).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/Browse the official exam source catalogue/})).toHaveAttribute('href','/official-exam-catalogue');
        expect(screen.queryByRole('link',{name:/Explore matching official exam sources/})).not.toBeInTheDocument();
    });
});
