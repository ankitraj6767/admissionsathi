// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { HeroArtwork, BUNDLED_HERO_IMAGE, heroFallbackSrc, heroImageSizes, resolveHeroImage } from '@/components/homepage/hero-art';
import { HeroSection } from '@/components/homepage/hero-section';
import { FeaturedCollegesSection } from '@/components/homepage/featured-colleges-section';
import { GuidanceToolsSection } from '@/components/homepage/guidance-tools-section';
import { brandEmblemImage } from '@/components/layout/brand-logo';
import { featuredCollegesConfigSchema, guidanceToolsConfigSchema, heroConfigSchema, quickActionsConfigSchema } from '@/schemas/homepage.schema';
import type { ResolvedSection } from '@/services/homepage.service';

vi.mock('@/components/search/search-box', () => ({ SearchBox: () => <input aria-label="Search admissions" /> }));
function section<T>(key: ResolvedSection<T>['key'], config: T): ResolvedSection<T> {
    return { key, name: key, isEnabled: true, displayOrder: 1, config };
}

describe('homepage artwork and markup efficiency', () => {
    it('keeps existing bundled art identity, sizes it to painted width and uses a sensible fallback', () => {
        expect(resolveHeroImage({ url: '/brand/hero-students-photo.png', alt: 'Students' })).toEqual({ url: BUNDLED_HERO_IMAGE, alt: 'Students' });
        expect(resolveHeroImage({ url: '/custom.png', alt: 'Custom' })).toEqual({ url: '/custom.png', alt: 'Custom' });
        expect(heroImageSizes(true, true)).toContain('250px, 192px');
        expect(heroImageSizes(true, true)).toContain('26vw');
        expect(heroImageSizes(false, true)).toContain('35vw');
        expect(heroFallbackSrc('/wide', '/small 360w, /medium 828w, /wide 1920w')).toBe('/medium');
        const { container } = render(<HeroArtwork desktop={{ url: BUNDLED_HERO_IMAGE, alt: 'Students' }} mobile={{ url: BUNDLED_HERO_IMAGE, alt: 'Same students on mobile' }} withForm />);
        const image = screen.getByRole('img', { name: 'Students' });
        expect(container.querySelectorAll('img')).toHaveLength(1);
        expect(image).toHaveAttribute('width', '1370');
        expect(image).toHaveAttribute('height', '1148');
        expect(image.getAttribute('sizes')).toContain('192px');
        expect(image.getAttribute('src')).not.toContain('w=1920');
    });

    it('uses a bounded compact artwork slot without undersizing configured custom imagery', () => {
        expect(heroImageSizes(true, true, true)).toContain('175px, 116px');
        expect(heroImageSizes(true, false, true)).toContain('calc(100vw - 34px)');
        const { container, rerender } = render(<HeroArtwork desktop={{ url: BUNDLED_HERO_IMAGE, alt: 'Students' }} mobile={{ url: BUNDLED_HERO_IMAGE, alt: 'Students' }} withForm compact />);
        expect(container.firstElementChild).toHaveClass('h-24', 'sm:h-36', 'lg:row-start-1', 'lg:col-start-2');
        expect(screen.getByRole('img', {name: 'Students'}).getAttribute('sizes')).toContain('116px');
        rerender(<HeroArtwork desktop={{ url: '/custom.png', alt: 'Custom' }} mobile={{ url: '/custom.png', alt: 'Custom' }} withForm compact />);
        expect(container.firstElementChild).toHaveClass('h-40', 'sm:h-52');
        expect(screen.getByRole('img', {name: 'Custom'}).getAttribute('sizes')).toContain('calc(100vw - 34px)');
    });

    it('keeps the premium hero readable and search before artwork and optional contact', () => {
        const hero = section('hero', heroConfigSchema.parse({ headingBeforeHighlight: 'Find your future', highlightText: 'with confidence', heroImage: {url: BUNDLED_HERO_IMAGE, alt:'Students'}, form:{title:'Request guidance',submitLabel:'Request'} }));
        const quickActions = section('quick_actions', quickActionsConfigSchema.parse({cards:[{title:'Colleges',url:'/colleges',icon:'Building2'},{title:'Courses',url:'/courses',icon:'GraduationCap'}]}));
        const { container } = render(<HeroSection hero={hero} quickActions={quickActions} showQuickActions formContent={<form aria-label="Opt-in guidance" />} />);
        const heading = screen.getByRole('heading',{name:'Find your future with confidence'});
        const search = screen.getByRole('textbox',{name:'Search admissions'});
        const artwork = screen.getByRole('img',{name:'Students'});
        expect(heading).toHaveClass('text-white');
        expect(heading.querySelector('span')).toHaveClass('text-orange-200');
        expect(search.compareDocumentPosition(artwork) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        const journey = screen.getByRole('region',{name:'Choose your next step'});
        expect(journey.querySelector('ul')).toHaveClass('grid-cols-2');
        expect(journey.compareDocumentPosition(container.querySelector('[data-home-callback-form]')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(screen.getAllByRole('form',{name:'Opt-in guidance'})).toHaveLength(1);
    });

    it('uses native media-selected art direction and preserves distinct CMS alt descriptions', () => {
        const { container, rerender } = render(<HeroArtwork desktop={{ url: '/desktop.png', alt: 'Shared' }} mobile={{ url: '/mobile.png', alt: 'Shared' }} withForm={false} />);
        expect(container.querySelectorAll('img')).toHaveLength(1);
        expect(container.querySelector('source')).toHaveAttribute('media', '(min-width: 1024px)');
        expect(container.querySelector('source')?.getAttribute('srcset')).toContain('desktop.png');
        rerender(<HeroArtwork desktop={{ url: '/desktop.png', alt: 'Desktop students' }} mobile={{ url: '/mobile.png', alt: 'Mobile students' }} withForm={false} />);
        expect(container.querySelectorAll('picture source')).toHaveLength(2);
        expect(container.querySelectorAll('img')).toHaveLength(2);
        for (const img of container.querySelectorAll('img')) {
            expect(img.getAttribute('src')).toMatch(/^data:image\/gif/);
            expect(img).not.toHaveAttribute('srcset');
        }
        expect(container.querySelector('img[alt="Desktop students"]')).toBeInTheDocument();
        expect(container.querySelector('img[alt="Mobile students"]')).toBeInTheDocument();
    });

    it('keeps the quick-action controls and makes bundled-image guide links accessible on mobile without duplicates', () => {
        const hero = section('hero', heroConfigSchema.parse({ heroImage: { url: '/brand/hero-students.svg', alt:'Students' }, headingBeforeHighlight: 'Explore', popularSearches: [] }));
        const quickActions = section('quick_actions', quickActionsConfigSchema.parse({ cards: [{ title:'Match college', url:'/college-match', icon:'Compass' }] }));
        const {rerender} = render(<HeroSection hero={hero} quickActions={quickActions} showQuickActions />);
        expect(screen.getAllByRole('link', {name:'Match college'})).toHaveLength(1);
        expect(screen.getByRole('link', {name:'Check official admission dates'})).toHaveAttribute('href','/admission-calendar');
        expect(screen.queryByRole('link', {name:'Find my college match'})).toBeNull();
        const exams=screen.getByRole('link',{name:'Explore entrance exams'});
        expect(exams).toHaveAttribute('href','/exams');
        expect(exams).toHaveClass('min-h-11');
        const withExams=section('quick_actions',quickActionsConfigSchema.parse({cards:[{title:'Exam directory',url:'/exams',icon:'FileText'}]}));
        rerender(<HeroSection hero={hero} quickActions={withExams} showQuickActions />);
        expect(screen.getByRole('link',{name:'Exam directory'})).toHaveAttribute('href','/exams');
        expect(screen.queryByRole('link',{name:'Explore entrance exams'})).toBeNull();
        const custom=section('hero',heroConfigSchema.parse({heroImage:{url:'/custom.png',alt:'Custom'},headingBeforeHighlight:'Explore',popularSearches:[]}));
        rerender(<HeroSection hero={custom} quickActions={quickActions} showQuickActions />);
        expect(screen.queryByRole('link',{name:'Explore entrance exams'})).toBeNull();
        rerender(<HeroSection hero={hero} quickActions={quickActions} showQuickActions={false} />);
        expect(screen.queryByRole('navigation', {name:'Admission decision tools'})).toBeNull();
    });

    it('keeps one profile link and one unique programme link per college and a real visible section heading', () => {
        const {container} = render(<FeaturedCollegesSection heading="Featured colleges" colleges={[{slug:'fixture',name:'Fixture Institute',cityName:'Delhi',stateName:'Delhi',ownership:'Public'}]} config={featuredCollegesConfigSchema.parse({})} />);
        expect(screen.getByRole('region',{name:'Featured colleges'})).toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'Featured colleges'})).toHaveAttribute('id','featured-colleges-heading');
        expect(container.querySelectorAll('a[href="/colleges/fixture"]')).toHaveLength(1);
        expect(container.querySelectorAll('a[href="/colleges/fixture/courses"]')).toHaveLength(1);
    });

    it('replaces only repeated decorative arrows, keeps every tool and generates small density logo candidates', () => {
        const sectionData = section('guidance_tools', guidanceToolsConfigSchema.parse({ groups: [{ title:'Planning',items:[
            {title:'Calendar',url:'/admission-calendar',icon:'CalendarDays'},
            {title:'Planner',url:'/admission-planner',icon:'CalendarDays'},
        ]}]}));
        const {container} = render(<GuidanceToolsSection section={sectionData} />);
        expect(screen.getByRole('link',{name:'Calendar'})).toBeInTheDocument();
        expect(screen.getByRole('link',{name:'Planner'})).toBeInTheDocument();
        expect(container.querySelectorAll('svg.lucide-arrow-right')).toHaveLength(0);
        const local = brandEmblemImage('/brand/hero-students-photo.webp',44);
        expect(local.srcSet).toContain('w=48');
        expect(local.srcSet).toContain('w=96');
    });
});
