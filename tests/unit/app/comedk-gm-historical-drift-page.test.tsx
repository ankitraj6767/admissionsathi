// @vitest-environment jsdom
import {render,screen} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/comedk-gm-historical-drift/page';
describe('COMEDK prior-year GM history page',()=>{
 it('discloses exact and abstention denominator, bounded first page, authentic links',async()=>{
  const {container}=render(await Page({searchParams:Promise.resolve({})}));expect(screen.getAllByRole('article')).toHaveLength(24);expect(screen.getByText(/199 of 368 observed/)).toBeInTheDocument();expect(screen.getByText(/not a model accuracy figure/)).toBeInTheDocument();expect(screen.getByRole('link',{name:/Official 2025 Round 4 PDF/})).toHaveAttribute('href','https://www.comedk.org/uploads/Engineering-Cut-Off-Rank-after.pdf');expect(container.querySelector('form,input')).toBeNull();
 });
 it('shows all 16 absent-code abstentions without numerical changes',async()=>{
  render(await Page({searchParams:Promise.resolve({status:'prior-code-absent',page:'1'})}));expect(screen.getAllByRole('article')).toHaveLength(16);expect(screen.getAllByText('Comparison withheld: Prior code absent')).toHaveLength(16);expect(screen.queryByText(/Signed numerical change:/)).toBeNull();
 });
 it('last exact page 7 and invalid scope withholding',async()=>{
  const {unmount}=render(await Page({searchParams:Promise.resolve({status:'exact',page:'9'})}));expect(screen.getAllByRole('article')).toHaveLength(7);unmount();render(await Page({searchParams:Promise.resolve({status:'exact',page:'0'})}));expect(screen.getByText(/Invalid public source scope/)).toBeInTheDocument();expect(screen.queryAllByRole('article')).toHaveLength(0);
 });
});
