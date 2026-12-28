// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/ipu-ayush-historical-ranks/page';
describe('GGSIPU AYUSH historical route',()=>{
 it('renders default all eight BAMS Round2 exact rows without personal input',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));
  expect(within(screen.getByRole('list',{name:'Published AYUSH cutoff pairs'})).getAllByRole('listitem')).toHaveLength(8);
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.getByRole('link',{name:'BAMS · Code 153 · Round 2 8 pairs'})).toHaveAttribute('aria-current','page');
 });
 it('preserves literal reversed pair',async()=>{
  render(await Page({searchParams:Promise.resolve({programme:'BAMS',round:'2',code:'OPDFHS'})}));
  const row=within(screen.getByRole('list',{name:'Published AYUSH cutoff pairs'})).getByRole('listitem');
  expect(within(row).getByText('8,72,106 V(x)')).toBeInTheDocument();expect(within(row).getByText('1,03,929 (VI)')).toBeInTheDocument();expect(within(row).getByText(/Printed Min Rank exceeds Max Rank/)).toBeInTheDocument();
 });
 it('rejects missing BHMS Round2 and displays Round3 separately',async()=>{
  const a=render(await Page({searchParams:Promise.resolve({programme:'BHMS',round:'2'})}));expect(screen.getByRole('alert')).toHaveTextContent('Unsupported');a.unmount();
  render(await Page({searchParams:Promise.resolve({programme:'BHMS',round:'3'})}));
  expect(within(screen.getByRole('list',{name:'Published AYUSH cutoff pairs'})).getAllByRole('listitem')).toHaveLength(6);
  expect(screen.getByRole('heading',{name:'Published cutoff pairs · BHMS Round 3'})).toBeInTheDocument();
 });
});
