// @vitest-environment jsdom
import { render,screen,within } from '@testing-library/react';
import { describe,expect,it,vi } from 'vitest';
import RankEvidencePage from '@/app/(public)/rank-evidence/page';
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props}>{children}</a>}));
describe('source-first rank evidence jump navigation',()=>{
    it('provides direct native links to the exact named focusable source headings, without replacing any guide links',()=>{
        const {container}=render(<RankEvidencePage/>);
        const nav=screen.getByRole('navigation',{name:'Jump to rank evidence by exam'});
        const links=[
            ['JEE Advanced CRL','jee-rank-evidence-title','JEE Advanced Common Rank List (CRL) planning range'],
            ['JEE Main','rank-jee-main','JEE Main College Predictor'],
            ['NEET UG','rank-neet-ug','NEET UG College Predictor'],
            ['NEET PG','rank-neet-pg','NEET PG College Predictor'],
            ['CUET','rank-cuet','CUET College Predictor'],
            ['CAT / MBA','rank-cat','CAT College Predictor'],
            ['CLAT / Law','rank-clat','CLAT College Predictor'],
            ['IIT JAM','rank-iit-jam','IIT JAM admission rank evidence'],
            ['Other sources','other-rank-sources','More official rank and policy sources'],
        ];
        for(const [label,id,title] of links){
            const link=within(nav).getByRole('link',{name:label,exact:true});
            expect(link).toHaveAttribute('href','#'+id);
            expect(link).toHaveClass('min-h-11','focus-visible:outline-2');
            const heading=screen.getByRole('heading',{name:title,exact:true});
            expect(heading).toHaveAttribute('id',id);
            expect(heading).toHaveAttribute('tabindex','-1');
            expect(heading).toHaveClass('scroll-mt-3','focus-visible:outline-2');
            expect(container.querySelectorAll('[id="'+id+'"]')).toHaveLength(1);
        }
        expect(within(nav).getByRole('link',{name:'All official guides →'})).toHaveAttribute('href','/historical-admission-ranks');
        expect(screen.getByRole('link',{name:/Explore all official historical admission guides/})).toHaveAttribute('href','/historical-admission-ranks');
        expect(screen.getByRole('link',{name:/NIFT 2023 historical CMR archive/})).toHaveAttribute('href','/nift-2023-historical-cmr');
        expect(screen.getByRole('link',{name:/MCC PG 2026 Round 2 official result/})).toHaveAttribute('rel','noopener noreferrer');
        expect(screen.getByText(/not interchangeable trained marks-to-rank models/)).toBeInTheDocument();
    });
});
