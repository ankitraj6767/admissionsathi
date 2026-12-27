// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {fireEvent,render,screen,within} from '@testing-library/react';
import Page,{metadata} from '@/app/(public)/neet-ug-mcc-historical-drift/page';
describe('MCC historical rank reliability page',()=>{
    it('shows explicit coverage, 24 records, source trail, one category and navigation',async()=>{
        const {container}=render(await Page({searchParams:Promise.resolve({})}));
        expect(screen.getByText('211',{exact:true})).toBeInTheDocument();
        expect(screen.getByText('44 of 427 target groups matched · 383 abstained')).toBeInTheDocument();
        expect(screen.getByText('1,879',{exact:true})).toBeInTheDocument();
        expect(container.querySelectorAll('li h3')).toHaveLength(24);
        expect(screen.getByRole('link',{name:'Next'})).toHaveAttribute('href','/neet-ug-mcc-historical-drift?category=Open&page=2');
        const first=container.querySelector('li h3')!.closest('li')!;
        fireEvent.click(within(first).getByText('Exact source trail'));
        expect(first.querySelector('details')).toHaveAttribute('open');
        expect(within(first).getByRole('link',{name:/2025 final result/})).toHaveAttribute('href',expect.stringMatching(/\.pdf#page=\d+$/));
        expect(metadata.robots).toMatchObject({index:false});
    });
    it('fails closed for repeated filters',async()=>{
        render(await Page({searchParams:Promise.resolve({category:['Open','SC']})}));
        expect(screen.getByRole('alert')).toHaveTextContent('No comparison shown');
        expect(screen.queryByRole('heading',{name:'Open · All India MBBS'})).not.toBeInTheDocument();
    });
    it('renders second exact category page without other categories',async()=>{
        const {container}=render(await Page({searchParams:Promise.resolve({category:'ST',page:'2'})}));
        expect(screen.getByRole('heading',{name:'ST · All India MBBS'})).toBeInTheDocument();
        expect(screen.getByText('37 of 400 target groups matched · 363 abstained')).toBeInTheDocument();
        expect(container.querySelectorAll('li h3')).toHaveLength(13);
        expect(screen.getByRole('link',{name:'Previous'})).toHaveAttribute('href','/neet-ug-mcc-historical-drift?category=ST');
    });
});
