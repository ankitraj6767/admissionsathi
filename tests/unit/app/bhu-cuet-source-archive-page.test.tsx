// @vitest-environment jsdom
import {cleanup,render,screen,within} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import Hub from '@/app/(public)/bhu-cuet-source-archive/page';
import RankEvidence from '@/app/(public)/rank-evidence/page';
import Round1 from '@/app/(public)/bhu-cuet-historical-scores/page';
import Round2 from '@/app/(public)/bhu-cuet-round2-historical-scores/page';
import Round3 from '@/app/(public)/bhu-cuet-round3-historical-scores/page';
import Round4 from '@/app/(public)/bhu-cuet-round4-historical-scores/page';
import Mopup1 from '@/app/(public)/bhu-cuet-mopup1-historical-scores/page';
import Mopup2 from '@/app/(public)/bhu-cuet-mopup2-historical-scores/page';
import Spot1 from '@/app/(public)/bhu-cuet-spot1-historical-scores/page';
import Spot2 from '@/app/(public)/bhu-cuet-spot2-historical-scores/page';
import Arts from '@/app/(public)/bhu-cuet-arts-historical-scores/page';
import r1 from '../../../data/verified/bhu-cuet-2026-round1.json';
import r2 from '../../../data/verified/bhu-cuet-2026-round2.json';
import r3 from '../../../data/verified/bhu-cuet-2026-round3.json';
import r4 from '../../../data/verified/bhu-cuet-2026-round4.json';
import m1 from '../../../data/verified/bhu-cuet-2026-mopup1.json';
import m2 from '../../../data/verified/bhu-cuet-2026-mopup2.json';
import s1 from '../../../data/verified/bhu-cuet-2026-spot1.json';
import s2 from '../../../data/verified/bhu-cuet-2026-spot2.json';
import arts from '../../../data/verified/bhu-cuet-2026-arts.json';
import {BHU_CUET_ARCHIVE_GROUPS,BHU_CUET_ARCHIVE_SCOPE_COUNT,BHU_CUET_ARCHIVE_TOTAL} from '@/config/bhu-cuet-source-archive';
import {getStaticSitemapEntries} from '@/config/sitemap';

vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props}>{children}</a>}));
afterEach(cleanup);
const exactSources=[
    [r1,'/bhu-cuet-historical-scores',Round1],
    [r2,'/bhu-cuet-round2-historical-scores',Round2],
    [r3,'/bhu-cuet-round3-historical-scores',Round3],
    [r4,'/bhu-cuet-round4-historical-scores',Round4],
    [m1,'/bhu-cuet-mopup1-historical-scores',Mopup1],
    [m2,'/bhu-cuet-mopup2-historical-scores',Mopup2],
    [s1,'/bhu-cuet-spot1-historical-scores',Spot1],
    [s2,'/bhu-cuet-spot2-historical-scores',Spot2],
] as const;
describe('BHU complete source-only archive navigation',()=>{
    it('matches each independent verified manifest and every exact portal count, including the literal arts trailing space',()=>{
        const expected=[...exactSources.map(([source,href])=>({label:source.round,rows:source.rows.length,href})),...arts.groups.map(g=>({label:g.round,rows:g.rows.length,href:'/bhu-cuet-arts-historical-scores?'+new URLSearchParams({round:g.round}).toString()}))];
        const actual=BHU_CUET_ARCHIVE_GROUPS.flatMap(group=>[...group.sources]);
        expect(actual).toEqual(expected);
        expect(new Set(actual.map(s=>s.href)).size).toBe(11);
        expect(new Map(actual.map(s=>[s.label,s.rows]))).toEqual(new Map(r1.roundCounts as [string,number][]));
        expect(BHU_CUET_ARCHIVE_TOTAL).toBe(18586);
        expect(BHU_CUET_ARCHIVE_SCOPE_COUNT).toBe(11);
        const trailing=actual.find(s=>s.label.endsWith(' '))!;
        expect(trailing.label).toBe('BPA-BFA MOP-UP Round 1 ');
        expect(new URL(trailing.href,'https://test.invalid').searchParams.get('round')).toBe(trailing.label);
    });
    it('renders all direct source links and counts with no personal score input or mixed source claim',()=>{
        const {container}=render(<Hub/>);
        const choose=screen.getByRole('region',{name:'Choose one exact source'});
        const links=within(choose).getAllByRole('link');
        expect(links).toHaveLength(11);
        const sources=BHU_CUET_ARCHIVE_GROUPS.flatMap(group=>[...group.sources]);
        for(const [index,source] of sources.entries()){
            const link=links[index];
            expect(link).toHaveAttribute('href',source.href);
            expect(link).toHaveClass('min-h-16','focus-visible:outline-2');
            expect(link.querySelector('span.whitespace-pre-wrap')?.textContent).toBe(source.label);
            expect(link).toHaveTextContent(source.rows.toLocaleString('en-IN')+' portal rows');
        }
        expect(screen.getByText('18,586')).toBeInTheDocument();
        expect(screen.getByText('11',{exact:true})).toBeInTheDocument();
        expect(screen.getByText(/not unique applicants, seats, canonical database imports/)).toBeInTheDocument();
        expect(screen.getByText(/no cross-round equivalence/)).toBeInTheDocument();
        expect(screen.getByText(/Issuer label includes a trailing space/)).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/Official BHU cutoff portal/})).toHaveAttribute('href',r1.portal);
        expect(container.querySelector('form,input,textarea,select')).toBeNull();
        expect(getStaticSitemapEntries().filter(e=>new URL(e.url,'https://test.invalid').pathname==='/bhu-cuet-source-archive')).toHaveLength(1);
    });
    it('links from the rank evidence CUET route without replacing the individual source links',()=>{
        render(<RankEvidence/>);
        expect(screen.getByRole('link',{name:/BHU 2026 complete historical archive/})).toHaveAttribute('href','/bhu-cuet-source-archive');
        expect(screen.getByRole('link',{name:/BHU 2026 Regular Round-1 official minimum scores/})).toHaveAttribute('href','/bhu-cuet-historical-scores');
        expect(screen.getByRole('link',{name:/BHU 2026 separate BFA\/BPA arts-specific source scopes/})).toHaveAttribute('href','/bhu-cuet-arts-historical-scores');
    });
    it.each([...exactSources.map(([source,href,Page])=>({label:source.round,href,Page})),{label:'arts',href:'/bhu-cuet-arts-historical-scores',Page:Arts}])('returns from $label to the full selector without carrying filters',async({Page})=>{
        render(await Page({searchParams:Promise.resolve({page:'2'})}));
        expect(screen.getByRole('link',{name:/Browse all 11 separate BHU 2026 source rounds/})).toHaveAttribute('href','/bhu-cuet-source-archive');
    });
});
