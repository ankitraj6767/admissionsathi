// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import PredictorPage, { generateMetadata, generateStaticParams, dynamicParams } from '@/app/(public)/predictors/[slug]/page';
import { getVerifiedPredictorEntrypoint, VERIFIED_PREDICTOR_SLUGS, withVerifiedPredictorParams } from '@/lib/verified-predictor-entrypoints';

const mocks = vi.hoisted(() => ({
    getPredictor: vi.fn(),
    getPredictorOptions: vi.fn(),
    getPredictorList: vi.fn(),
    getLayoutSettings: vi.fn(),
    publishedParams: vi.fn(),
}));
vi.mock('@/services/predictor.service', () => mocks);
vi.mock('@/services/public-layout.service', () => ({ getLayoutSettings: mocks.getLayoutSettings }));
vi.mock('@/services/settings.service', () => ({ readString: () => 'consent' }));
vi.mock('@/services/static-catalog', () => ({ publishedParams: mocks.publishedParams }));
vi.mock('@/components/predictors/predictor-runner', () => ({ PredictorRunner: () => <div>Legacy runner</div> }));
vi.mock('@/components/ui/intent-link', () => ({ IntentLink: ({ href, children }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href}>{children}</a> }));
vi.mock('@/components/shared/page-header', () => ({ PageHeader: ({ title }: { title: string }) => <h1>{title}</h1> }));
vi.mock('@/components/shared/content-blocks', () => ({
    SectionCard: ({ children }: { children: React.ReactNode }) => <section>{children}</section>,
    FaqAccordion: () => null,
}));
vi.mock('@/lib/seo/json-ld', () => ({ JsonLd: () => null, buildBreadcrumbJsonLd: () => ({}), buildFaqJsonLd: () => null }));

afterEach(() => { cleanup(); vi.resetAllMocks(); });

const expected = [
    ['jee-main-college-predictor', '/jee-main-historical-rank-match'],
    ['jee-advanced-college-predictor', '/josaa-cutoffs'],
    ['neet-ug-college-predictor', '/neet-ug-mcc-historical-ranks'],
    ['neet-pg-college-predictor', '/neet-pg-mcc-historical-ranks'],
    ['cuet-college-predictor', '/du-cuet-historical-scores'],
    ['cat-college-predictor', '/cat-minimum-percentile-criteria'],
    ['clat-college-predictor', '/clat-historical-ranks'],
] as const;

describe('source-native predictor entrypoints', () => {
    it.each(expected)('renders %s without reading a legacy dataset', async (slug, href) => {
        const props = { params: Promise.resolve({ slug }) };
        render(await PredictorPage(props));
        expect(screen.getByRole('link', { name: 'Open official evidence tool' })).toHaveAttribute('href', href);
        const advanced=screen.queryByRole('link',{name:'Separate JEE Advanced CRL planning range'});
        if(slug==='jee-advanced-college-predictor'){
            expect(advanced).toHaveAttribute('href','/rank-evidence');
            expect(screen.getByText(/conditional on CRL eligibility.*not a conversion to a current rank/)).toBeInTheDocument();
        }else expect(advanced).not.toBeInTheDocument();
        const neet=screen.queryByRole('link',{name:'NTA historical score and rank bounds'});
        const clat=screen.queryByRole('link',{name:'CLAT PG LL.M. historical ranks'});
        if(slug==='neet-ug-college-predictor')expect(neet).toHaveAttribute('href','/neet-ug-score-evidence');
        else expect(neet).not.toBeInTheDocument();
        if(slug==='clat-college-predictor')expect(clat).toHaveAttribute('href','/clat-pg-historical-ranks');
        else expect(clat).not.toBeInTheDocument();
        const pg=screen.queryByRole('link',{name:'Separate NEET PG guidance'});
        if(slug==='neet-ug-college-predictor')expect(pg).toHaveAttribute('href','/predictors/neet-pg-college-predictor');
        else expect(pg).not.toBeInTheDocument();
        const archiveLinks=[
            ['NEET PG 2025 qualification score checker','/neet-pg-historical-qualification'],
            ['NEET PG selected 2021–2024 qualification notices','/neet-pg-qualification-policy-archive'],
            ...[1,2].map(round=>['PG medical Round '+round,'/gujarat-pg-round'+round+'-historical-merit']),
            ...[1,2,3,4].map(round=>['MDS Round '+round,'/gujarat-mds-round'+round+'-historical-merit']),
        ];
        for(const [name,path] of archiveLinks){
            const link=screen.queryByRole('link',{name});
            if(slug==='neet-pg-college-predictor')expect(link).toHaveAttribute('href',path);
            else expect(link).not.toBeInTheDocument();
        }
        if(slug==='neet-pg-college-predictor'){
            expect(screen.getByText(/historical Last Merit values are not AIR/)).toBeInTheDocument();
            expect(screen.getByText(/MDS uses a distinct dental counselling scope/)).toBeInTheDocument();
        }


        expect(screen.getByText(/not an admission probability or a guarantee/i)).toBeInTheDocument();
        expect(screen.getByRole('heading', {name:'Before you compare'})).toBeInTheDocument();
        expect(screen.getByRole('link', {name:'Find a guide for another counselling route'})).toHaveAttribute('href','/historical-admission-ranks');
        expect(screen.getByRole('link', {name:'Check the current official authority'})).toHaveAttribute('href','/counselling-authorities');
        expect(screen.getByText(/Missing evidence is not proof that seats are unavailable/)).toBeInTheDocument();
        expect(screen.queryByText('Legacy runner')).not.toBeInTheDocument();
        expect(screen.getByText(getVerifiedPredictorEntrypoint(slug)!.scope)).toBeInTheDocument();
        expect((await generateMetadata(props)).alternates?.canonical).toBe(`/predictors/${slug}`);
        expect(mocks.getPredictor).not.toHaveBeenCalled();
        expect(mocks.getPredictorOptions).not.toHaveBeenCalled();
        expect(mocks.getLayoutSettings).not.toHaveBeenCalled();
        expect([...document.querySelectorAll('a')].every(a => a.getAttribute('href')?.startsWith('/') && !a.getAttribute('href')?.startsWith('//'))).toBe(true);
    });

    it('statically includes exactly the seven fallback slugs and deduplicates CMS records', async () => {
        const published = [{ slug: expected[0][0] }, { slug: 'other-published' }];
        mocks.publishedParams.mockResolvedValue(published);
        expect(dynamicParams).toBe(false);
        expect(await generateStaticParams()).toEqual(withVerifiedPredictorParams(published));
        expect(new Set(VERIFIED_PREDICTOR_SLUGS)).toEqual(new Set(expected.map(([slug]) => slug)));
        expect(withVerifiedPredictorParams(published)).toHaveLength(8);
    });

    it('keeps exact known scopes and rejects unrecognized or suspicious slugs', () => {
        for (const slug of ['constructor', '__proto__', 'toString', 'neet-pg', 'CLAT-COLLEGE-PREDICTOR', '//example.com', '../cat-college-predictor', 'cat-college-predictor?x=1']) {
            expect(getVerifiedPredictorEntrypoint(slug)).toBeUndefined();
        }
        expect(getVerifiedPredictorEntrypoint('cuet-college-predictor')?.scope).toContain('Delhi University only');
        expect(getVerifiedPredictorEntrypoint('cat-college-predictor')?.scope).toContain('does not establish shortlist');
    });

    it('leaves an unrelated published CMS predictor on its existing runner path', async () => {
        const predictor = { _id: 'id', slug: 'other-published', name: 'Other admission tool', metric: 'rank', description: 'Historical data' };
        mocks.getPredictor.mockResolvedValue(predictor);
        mocks.getPredictorOptions.mockResolvedValue({});
        mocks.getLayoutSettings.mockResolvedValue({});
        mocks.getPredictorList.mockResolvedValue([]);
        const props = { params: Promise.resolve({ slug: predictor.slug }) };
        render(await PredictorPage(props));
        expect(screen.getByText('Legacy runner')).toBeInTheDocument();
        expect(screen.queryByRole('link', { name: 'Open official evidence tool' })).not.toBeInTheDocument();
        expect(mocks.getPredictor).toHaveBeenCalledWith(predictor.slug);
        expect(mocks.getPredictorOptions).toHaveBeenCalledWith('id');
    });

    it('does not invent a source tool for an unpublished unknown slug', async () => {
        mocks.getPredictor.mockResolvedValue(null);
        const props = { params: Promise.resolve({ slug: 'unknown-predictor' }) };
        await expect(PredictorPage(props)).rejects.toThrow();
        expect((await generateMetadata(props)).robots).toMatchObject({ index: false });
    });
});
