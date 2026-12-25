// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { HeroSection } from '@/components/homepage/hero-section';
import { FeaturedCollegesSection } from '@/components/homepage/featured-colleges-section';
import { TopCoursesSection } from '@/components/homepage/top-courses-section';
import { UtilityBarView } from '@/components/layout/utility-bar-view';
import { heroConfigSchema, quickActionsConfigSchema, featuredCollegesConfigSchema } from '@/schemas/homepage.schema';
import { replaceLegacyHomepageCopy } from '@/config/homepage-sources';
import type { ResolvedSection } from '@/services/homepage.service';
vi.mock('@/components/search/search-box', () => ({ SearchBox: () => <input aria-label="Search admissions" /> }));
function section<T>(key: ResolvedSection<T>['key'], config: T): ResolvedSection<T> {
    return { key, name: key, isEnabled: true, displayOrder: 1, config };
}
afterEach(cleanup);
it('places journey cards beside the callback column on desktop and retains mobile DOM order without duplicating forms', () => {
    const hero = section('hero', heroConfigSchema.parse({ headingBeforeHighlight:'Find colleges', form:{title:'Request callback',submitLabel:'Request'} }));
    const quickActions = section('quick_actions', quickActionsConfigSchema.parse({cards:[{title:'Planner',url:'/admission-planner',icon:'CalendarDays'}]}));
    const {container,rerender} = render(<HeroSection hero={hero} quickActions={quickActions} showQuickActions formContent={<form aria-label="Callback">Consent</form>} />);
    const actions = screen.getByRole('region',{name:'Choose your next step'});
    const callback = container.querySelector('[data-home-callback-form]')!;
    expect(actions.className).toContain('lg:row-start-2');
    expect(actions.className).not.toContain('lg:col-span-2');
    expect(callback.className).toContain('lg:row-span-2');
    expect(actions.compareDocumentPosition(callback) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getAllByRole('form',{name:'Callback'})).toHaveLength(1);
    rerender(<HeroSection hero={hero} quickActions={quickActions} showQuickActions={false} formContent={<form aria-label="Callback">Consent</form>} />);
    expect(container.querySelector('[data-home-callback-form]')?.className).not.toContain('lg:row-span-2');
    expect(screen.queryByRole('region',{name:'Choose your next step'})).toBeNull();
});
it('does not publish denormalized plus-count copy and retains genuine category labels and links', () => {
    render(<TopCoursesSection section={{heading:'Explore courses'}} categories={[
        {slug:'engineering',name:'Engineering',subtitle:'6+ colleges',themeColor:'blue',icon:'GraduationCap'},
        {slug:'law',name:'Law',subtitle:'Legal studies',themeColor:'green',icon:'GraduationCap'},
    ]} />);
    expect(screen.queryByText('6+ colleges')).not.toBeInTheDocument();
    expect(screen.getByText('Explore courses',{selector:'span'})).toBeInTheDocument();
    expect(screen.getByRole('link',{name:/Law Legal studies/})).toHaveAttribute('href','/courses/category/law');
});
it('shows exact recorded currency and zero, unknown values, year context and evidence links', () => {
    const base = {slug:'fixture',name:'Institute',cityName:'Delhi',stateName:'Delhi',ownership:'Public'};
    render(<FeaturedCollegesSection heading="Featured colleges" colleges={[
        {...base,feeMin:0,feeCurrency:'INR',averagePackage:123456,placementYear:2023,rating:4.5,ratingCount:0},
        {...base,slug:'other',name:'Other',feeMin:1000},
        {...base,slug:'foreign',name:'Foreign',feeMin:2000,feeCurrency:'USD'},
    ]} config={featuredCollegesConfigSchema.parse({showFees:true,showPlacement:true,showRating:true})} />);
    expect(screen.getByRole('link',{name:/₹0\.00.*fee information/})).toHaveAttribute('href','/colleges/fixture/fees');
    expect(screen.getByRole('link',{name:/₹1,23,456\.00.*placement information/})).toHaveAttribute('href','/colleges/fixture/placements');
    expect(screen.getByText('2023')).toBeInTheDocument();
    expect(screen.getByRole('link',{name:/Currency not recorded/})).toBeInTheDocument();
    expect(screen.getByRole('link',{name:/\$2,000\.00.*fee information/})).toBeInTheDocument();
    expect(screen.getAllByRole('link',{name:/^Not recorded/})).toHaveLength(2);
    expect(screen.queryByText(/Rated 4\.5/)).not.toBeInTheDocument();
});
it('uses an opaque sticky utility surface and only replaces exact legacy AI claim', () => {
    const {container} = render(<UtilityBarView message="Explore" showApp={false} androidUrl="" iosUrl="" email="" phone="" />);
    expect(container.firstElementChild?.className).toContain('bg-navy-50');
    expect(container.firstElementChild?.className).not.toContain('bg-navy-50/');
    expect(replaceLegacyHomepageCopy('Get instant answers to all your admission & career related questions.')).toContain('official sources');
    expect(replaceLegacyHomepageCopy('Custom source-aware guidance')).toBe('Custom source-aware guidance');
});
