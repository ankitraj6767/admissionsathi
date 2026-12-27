// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CareerExplorerPage from '@/app/(public)/career-explorer/page';
import HistoricalAdmissionRanksPage from '@/app/(public)/historical-admission-ranks/page';
import InstitutionVerificationPage from '@/app/(public)/institution-verification/page';

vi.mock('@/components/careers/career-explorer',()=>({CareerExplorer:()=>null}));
vi.mock('@/components/predictors/historical-rank-guide-hub',()=>({HistoricalRankGuideHub:()=>null}));
vi.mock('@/components/verification/institution-verification-directory',()=>({InstitutionVerificationDirectory:()=>null}));
vi.mock('@/components/shared/page-header',()=>({Breadcrumbs:()=>null}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props}>{children}</a>}));
vi.mock('@/lib/seo/json-ld',()=>({JsonLd:()=>null,buildBreadcrumbJsonLd:()=>({})}));
afterEach(cleanup);

describe('dark public hero headings',()=>{
    it.each([
        [CareerExplorerPage,'What could your future work look like?'],
        [HistoricalAdmissionRanksPage,'Find the right cutoff evidence for your admission route.'],
        [InstitutionVerificationPage,'Verify your college and qualification'],
    ] as const)('explicitly sets white on the actual dark-gradient route heading', (Page, title)=>{
        render(<Page/>);
        const h1=screen.getByRole('heading',{level:1,name:title});
        expect(h1).toHaveClass('text-white');
        // Global h1–h6 rules set their own ink color, so inheritance from
        // the dark gradient section is insufficient.
        expect(h1.closest('section')).toHaveClass('from-navy-900','via-navy-800','to-navy-600');
        expect(screen.getAllByRole('heading',{level:1})).toHaveLength(1);
    });
});
