// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { render, screen, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/components/ui/intent-link', () => ({ IntentLink: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a> }));
vi.mock('@/components/shared/page-header', () => ({ PageHeader: ({ title, description, actions }: { title: string; description: string; actions: ReactNode }) => <header><h1>{title}</h1><p>{description}</p>{actions}</header> }));
vi.mock('@/components/shared/content-blocks', () => ({
    SectionCard: ({ title, children, actions }: { title: string; children: ReactNode; actions: ReactNode }) => <section><h2>{title}</h2>{actions}{children}</section>,
    LinkTileGrid: ({ items }: { items: { label: string; href: string; meta?: string }[] }) => <ul>{items.map(item => <li key={item.href}><a href={item.href}>{item.label}</a>{item.meta}</li>)}</ul>,
    CtaBanner: ({ title, description, ctaLabel, ctaUrl }: { title: string; description: string; ctaLabel: string; ctaUrl: string }) => <aside><h2>{title}</h2><p>{description}</p><a href={ctaUrl}>{ctaLabel}</a></aside>,
}));
vi.mock('@/components/ui/primitives', () => ({ EmptyState: ({ title }: { title: string }) => <p>{title}</p> }));
vi.mock('@/lib/seo/json-ld', () => ({ JsonLd: () => null, buildBreadcrumbJsonLd: () => ({}) }));
vi.mock('@/lib/cache', () => ({ cached: (fn: unknown) => fn, CACHE_TAGS: { colleges: 'c', geo: 'g' }, CACHE_TTL: { medium: 10 } }));
vi.mock('@/services/geo.service', () => ({
    readStateBySlug: async (slug: string) => ({ _id: 'state1', slug, name: slug === 'bihar' ? 'Bihar' : 'Unverified state', counsellingAuthority: 'Unsupported demo authority', collegeCount: 987654 }),
    getFeaturedStateLinks: async () => [],
}));
vi.mock('@/db/repositories/geo.repository', () => ({ listCities: async () => [{ _id: 'city1', name: 'Example city', slug: 'example-city', collegeCount: 876543 }] }));
vi.mock('@/db/repositories/college.repository', () => ({ listRankedCollegeLinks: async () => [{ name: 'Listed college', slug: 'listed-college', ranking: { nirfOverall: 765432 }, cityName: 'Example city', ownership: 'Public' }] }));
vi.mock('@/db/repositories/base.repository', () => ({ toPlain: <T,>(value: T): T => value }));
import CounsellingByStatePage from '@/app/(public)/counselling/state/[slug]/page';
afterEach(cleanup);
describe('state counselling page source integrity', () => {
    it('uses the reviewed Bihar authority rather than a seed label or bogus count', async () => {
        render(await CounsellingByStatePage({ params: Promise.resolve({ slug: 'bihar' }) }));
        expect(screen.getByRole('heading', { name: 'BCECEB / UGEAC' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Official authority directory/ })).toHaveAttribute('href', '/counselling-authorities');
        expect(screen.getByRole('link', { name: 'Listed college' })).toBeInTheDocument();
        expect(document.body.textContent).not.toMatch(/Unsupported demo authority|987654|876543|765432|Counsellors available|never lost/);
    });
    it('does not infer a state authority when no reviewed route exists', async () => {
        render(await CounsellingByStatePage({ params: Promise.resolve({ slug: 'unknown' }) }));
        expect(screen.getByText(/have not verified a state-specific route/)).toBeInTheDocument();
        expect(screen.queryByText('Unsupported demo authority')).not.toBeInTheDocument();
    });
});
