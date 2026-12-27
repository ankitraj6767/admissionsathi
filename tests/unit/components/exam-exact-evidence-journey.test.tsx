// @vitest-environment jsdom
import {cleanup,render,screen} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {ExamResearchLinks} from '@/components/exams/exam-research-links';
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props}>{children}</a>}));
afterEach(cleanup);
describe('source-specific exam decision navigation',()=>{
    it('links official NEET UG observed ranks and separate historical aggregate score bounds, not PG',()=>{
        render(<ExamResearchLinks slug="neet-ug" shortName="NEET UG" portal={null}/>);
        expect(screen.getByRole('link',{name:/Compare MCC UG historical ranks/})).toHaveAttribute('href','/neet-ug-mcc-historical-ranks');
        expect(screen.getByRole('link',{name:/NTA historical score and AIR bounds/})).toHaveAttribute('href','/neet-ug-score-evidence');
        expect(screen.getByRole('link',{name:/MCC UG historical counselling sources/})).toHaveAttribute('href','/neet-historical-ranks');
        expect(screen.queryByRole('link',{name:/Compare MCC PG historical ranks/})).not.toBeInTheDocument();
        expect(screen.getByText(/not current admission availability/)).toBeInTheDocument();
    });
    it('separates exact NEET PG observed historical ranks from NMC approved-intake snapshot',()=>{
        render(<ExamResearchLinks slug="neet-pg" shortName="NEET PG" portal={null} section="cutoff"/>);
        expect(screen.getByRole('link',{name:/Compare MCC PG historical ranks/})).toHaveAttribute('href','/neet-pg-mcc-historical-ranks');
        expect(screen.getByRole('link',{name:/Separate NMC medical PG programme matrix/})).toHaveAttribute('href','/official-medical-pg-programmes');
        expect(screen.queryByRole('link',{name:/NTA historical score and AIR bounds/})).not.toBeInTheDocument();
    });
    it('deduplicates overlapping IIT entry routes and keeps unknown/mismatched canonical identities on general guidance',()=>{
        const {container,rerender}=render(<ExamResearchLinks slug="jee-advanced" shortName="JEE Advanced" portal={null}/>);
        expect(container.querySelectorAll('a[href="/josaa-cutoffs"]')).toHaveLength(1);
        expect(screen.getByRole('link',{name:/Separate JEE Advanced CRL planning range/})).toHaveAttribute('href','/rank-evidence');
        rerender(<ExamResearchLinks slug="jee-advanced" shortName="JEE Main" portal={null}/>);
        expect(screen.queryByText('Exam-specific official evidence')).not.toBeInTheDocument();
        expect(container.querySelector('a[href="/josaa-cutoffs"]')).toBeNull();
        expect(screen.getByRole('link',{name:/Historical admission rank guides/})).toHaveAttribute('href','/historical-admission-ranks');
    });
    it('labels CLAT UG and PG separately and retains admission policy navigation',()=>{
        render(<ExamResearchLinks slug="clat" shortName="CLAT" portal={null}/>);
        expect(screen.getByRole('link',{name:/Compare CLAT UG historical ranks/})).toHaveAttribute('href','/clat-historical-ranks');
        expect(screen.getByRole('link',{name:/CLAT PG LL.M. historical ranks/})).toHaveAttribute('href','/clat-pg-historical-ranks');
        expect(screen.getByRole('link',{name:/Official law admission policies/})).toHaveAttribute('href','/law-admission-policies');
    });
});
