import { PassThrough } from 'node:stream';
import { renderToPipeableStream } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { EMPTY_MATCH_OPTIONS, EMPTY_MATCH_PREFERENCES } from '@/lib/college-match';
import type { CollegeMatchPageData } from '@/services/college-match.service';

const mock = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock('@/services/college-match.service', () => ({ getCollegeMatchPageData: mock.load }));
vi.mock('@/components/match/college-match-wizard', () => ({ CollegeMatchWizard: () => <form aria-label="Matcher preferences" /> }));
vi.mock('@/components/match/college-match-results', () => ({ CollegeMatchResults: () => <div>Published results</div> }));
vi.mock('@/components/ui/intent-link', () => ({ IntentLink: ({ href, children }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href}>{children}</a> }));
vi.mock('@/lib/seo/json-ld', () => ({ JsonLd: () => null, buildBreadcrumbJsonLd: () => ({}) }));
import CollegeMatchPage from '@/app/(public)/college-match/page';

it('streams the real college-match heading and useful links before the delayed catalogue, without fake options', async () => {
    let resolve!: (data: CollegeMatchPageData) => void;
    mock.load.mockReturnValue(new Promise<CollegeMatchPageData>(done => { resolve = done; }));
    const page = await CollegeMatchPage({ searchParams: Promise.resolve({}) });
    const stream = new PassThrough();
    let html = '';
    stream.on('data', (chunk) => { html += chunk.toString(); });
    const done = new Promise<void>((finish, reject) => {
        stream.on('end', finish);
        stream.on('error', reject);
    });
    const renderer = renderToPipeableStream(<html><body>{page}</body></html>, {
        bootstrapScripts: ['/test-bootstrap.js'],
        onShellReady() { renderer.pipe(stream); },
        onShellError(error) { stream.destroy(error as Error); },
        onError(error) { stream.destroy(error as Error); },
    });
    try {
        await vi.waitFor(() => {
            expect(html).toContain('Find your college match');
            expect(html).toContain('Loading verified catalogue options');
            expect(html).toContain('Take the next step');
            expect(html).not.toContain('Matcher preferences');
        });
        resolve({
            query: { preferences: EMPTY_MATCH_PREFERENCES, submitted: false, page: 1, issues: [] },
            options: { ...EMPTY_MATCH_OPTIONS, states: [{ value: 'delhi', label: 'Delhi' }] },
            issues: [], result: null, unavailable: false,
        });
        await done;
        expect(html).toContain('Matcher preferences');
        expect(mock.load).toHaveBeenCalledExactlyOnceWith({});
    } finally { renderer.abort(); stream.destroy(); }
});
