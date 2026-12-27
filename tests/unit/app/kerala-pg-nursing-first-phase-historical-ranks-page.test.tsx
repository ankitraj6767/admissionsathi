// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/kerala-pg-nursing-first-phase-historical-ranks/page';
describe('Kerala PG Nursing First Phase source route',()=>{
 it('shows all 11 default numeric source cells and explicit Last Rank terminology',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));
  const list=screen.getByRole('list',{name:'Published Kerala PG Nursing First Phase last rank cells'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(11);
  const row=within(list).getAllByRole('listitem').find(r=>r.textContent?.includes('Govt. College of Nursing, Alappuzha'))!;
  expect(within(row).getByText('128')).toBeInTheDocument();
  expect(within(row).getByRole('link')).toHaveAttribute('href','https://cee.kerala.gov.in/pgn2026/list/p1_lrank.pdf#page=1');
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.getByText(/No such equivalence is inferred/i)).toBeInTheDocument();
 });
 it('preserves source KU before BX and rejects Other Categories filters',async()=>{
  const a=render(await Page({searchParams:Promise.resolve({})}));
  const cats=screen.getByLabelText('Published category');
  expect(within(cats).getAllByRole('option').map(r=>r.textContent)).toEqual(['SM','EZ','MU','BH','LA','KU','BX','SC','ST','EW']);
  expect(within(cats).queryByRole('option',{name:'Other Categories'})).not.toBeInTheDocument();a.unmount();
  render(await Page({searchParams:Promise.resolve({category:'MQ'})}));
  expect(screen.getByRole('alert')).toHaveTextContent('unsupported or repeated');
  expect(screen.queryByRole('list',{name:'Published Kerala PG Nursing First Phase last rank cells'})).not.toBeInTheDocument();
 });
 it('retains page 6 last-rank cell for literal programme spelling',async()=>{
  render(await Page({searchParams:Promise.resolve({course:'Obstetrics & Gynaaecology Nursing',category:'SM',typeCode:'S'})}));
  const list=screen.getByRole('list',{name:'Published Kerala PG Nursing First Phase last rank cells'});
  const row=within(list).getAllByRole('listitem').find(r=>r.textContent?.includes('MIMS College of Nursing, Malappuram'))!;
  expect(within(row).getByText('514')).toBeInTheDocument();
  expect(within(row).getByRole('link')).toHaveAttribute('href','https://cee.kerala.gov.in/pgn2026/list/p1_lrank.pdf#page=6');
 });
});
