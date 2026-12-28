// @vitest-environment jsdom
import {render,screen} from '@testing-library/react';
import {describe,expect,it} from 'vitest';
import Page from '@/app/(public)/cujammu-cuet-historical-scores/page';
describe('Central University Jammu aggregate source archive page',()=>{
    it('one exact default scope, literal dash and category EwS, withheld 7th, no personal input',async()=>{
        const {container}=render(await Page({searchParams:Promise.resolve({})}));
        expect(screen.getAllByRole('article')).toHaveLength(10);
        expect(screen.getByText('172.12')).toBeInTheDocument();
        expect(screen.getAllByText('Literal dash, not interpreted')).toHaveLength(4);
        expect(screen.getAllByText('EwS')).toHaveLength(10);
        expect(screen.getByText(/7th cut-off source link returned HTML/)).toBeInTheDocument();
        expect(container.querySelector('input,textarea,form')).toBeNull();
    });
    it('select average OCR scope and historical asterisk meaning, no sibling source rows',async()=>{
        const {unmount}=render(await Page({searchParams:Promise.resolve({notice:'CUJ/UG-Admissions/2026/V'})}));
        expect(screen.getAllByRole('article')).toHaveLength(6);
        expect(screen.getByText('91.68')).toBeInTheDocument();
        expect(screen.getAllByText('Historical full/exhausted')).toHaveLength(9);
        expect(screen.getByRole('link',{name:/Official selected notice PDF/})).toHaveAttribute('href','https://cujammu.ac.in/static/homepage/admissions/2026_27/UG/2nd_cutoff_6P.pdf');
        expect(screen.queryByText('172.12')).not.toBeInTheDocument();
        unmount();render(await Page({searchParams:Promise.resolve({notice:'V'})}));expect(screen.getByRole('alert')).toBeInTheDocument();expect(screen.queryAllByRole('article')).toHaveLength(0);
    });
});
