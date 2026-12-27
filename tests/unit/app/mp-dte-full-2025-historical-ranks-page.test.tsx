// @vitest-environment jsdom
import {render,screen} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/mp-dte-full-2025-historical-ranks/page';
describe('MP DTE full archive page',()=>{
 it('bounded full source and no personal fields',async()=>{
  const {container}=render(await Page({searchParams:Promise.resolve({})}));expect(screen.getAllByRole('article')).toHaveLength(24);expect(screen.getByText(/No separate national AIR equivalence/)).toBeInTheDocument();expect(screen.getByRole('link',{name:/Official 71-page/})).toHaveAttribute('href',expect.stringContaining('BE_SR_2025.pdf'));expect(container.querySelector('input')).toBeNull();expect(Array.from(container.querySelectorAll('form select')).map(x=>x.getAttribute('name'))).toEqual(['institute','branch']);
 });
 it('exact source filter shows corrected serial and invalid scope abstains',async()=>{
  const {unmount}=render(await Page({searchParams:Promise.resolve({institute:'Jabalpur Engineering College, Jabalpur, (JEC) (1947)',branch:'AIAIDS'})}));expect(screen.getByText('PDF p.19 · serial 761')).toBeInTheDocument();expect(screen.getAllByText('86,060')).toHaveLength(2);unmount();
  render(await Page({searchParams:Promise.resolve({institute:'JEC'})}));expect(screen.queryAllByRole('article')).toHaveLength(0);expect(screen.getByText(/Invalid or ambiguous public source scope/)).toBeInTheDocument();
 });
});
