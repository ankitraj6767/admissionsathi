// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/ipu-nursing-historical-ranks/page';
describe('GGSIPU nursing historical route',()=>{
 it('renders default exact source scope without personal input',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));
  expect(within(screen.getByRole('list',{name:'Published nursing cutoff pairs'})).getAllByRole('listitem')).toHaveLength(8);
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.getByText(/Only for Unmarried Female Candidates/,{selector:'section > p'})).toBeInTheDocument();
 });
 it('preserves reverse pair and missing Round3 legend',async()=>{
  render(await Page({searchParams:Promise.resolve({round:'3',code:'OPDFHS'})}));
  expect(screen.getByText(/No legend printed in this PDF/)).toBeInTheDocument();
  const row=within(screen.getByRole('list',{name:'Published nursing cutoff pairs'})).getAllByRole('listitem').find(r=>r.textContent?.includes('Lakshmi Bai'))!;
  expect(within(row).getByText('5,66,437(p vi)')).toBeInTheDocument();expect(within(row).getByText('3,59,020(p viii)')).toBeInTheDocument();expect(within(row).getByText(/Printed Min Rank exceeds Max Rank/)).toBeInTheDocument();
 });
 it('rejects unpublished Round4 and exposes actual empty category cells',async()=>{
  const a=render(await Page({searchParams:Promise.resolve({round:'4'})}));expect(screen.getByRole('alert')).toHaveTextContent('Unsupported');a.unmount();
  render(await Page({searchParams:Promise.resolve({round:'1',code:'EWNOOS'})}));
  expect(screen.getByRole('status')).toHaveTextContent(/blank cells/);
  expect(screen.getByRole('heading',{name:'Round 1 · EWNOOS · Delhi EWS'})).toBeInTheDocument();
 });
});
