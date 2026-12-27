// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/kerala-pg-dental-first-phase-historical-ranks/page';
describe('Kerala PG Dental First Phase source route',()=>{
 it('shows all 19 default source cells and explicit Last Rank terminology',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));
  const list=screen.getByRole('list',{name:'Published Kerala PG Dental First Phase last rank cells'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(19);
  const row=within(list).getAllByRole('listitem').find(r=>r.textContent?.includes('Govt.Dental College, Kozhikode'))!;
  expect(within(row).getByText('36')).toBeInTheDocument();
  expect(within(row).getByRole('link')).toHaveAttribute('href','https://cee.kerala.gov.in/mds2026/list/lastrank_final.pdf#page=1');
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.getByText(/No such equivalence is inferred/i)).toBeInTheDocument();
 });
 it('preserves named KN but rejects Other Categories filters',async()=>{
  const a=render(await Page({searchParams:Promise.resolve({})}));
  const cats=screen.getByLabelText('Published category');
  expect(within(cats).getByRole('option',{name:'KN'})).toBeInTheDocument();
  expect(within(cats).queryByRole('option',{name:'Other Categories'})).not.toBeInTheDocument();a.unmount();
  render(await Page({searchParams:Promise.resolve({category:'NR'})}));
  expect(screen.getByRole('alert')).toHaveTextContent('unsupported or repeated');
  expect(screen.queryByRole('list',{name:'Published Kerala PG Dental First Phase last rank cells'})).not.toBeInTheDocument();
 });
 it('retains page 7 last-rank cell without converting dash to zero',async()=>{
  render(await Page({searchParams:Promise.resolve({course:'Periodontology',category:'SM',typeCode:'S'})}));
  const list=screen.getByRole('list',{name:'Published Kerala PG Dental First Phase last rank cells'});
  const row=within(list).getAllByRole('listitem').find(r=>r.textContent?.includes('Royal Dental College'))!;
  expect(within(row).getByText('11,457')).toBeInTheDocument();
  expect(within(row).getByRole('link')).toHaveAttribute('href','https://cee.kerala.gov.in/mds2026/list/lastrank_final.pdf#page=7');
 });
});
