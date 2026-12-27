// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/kerala-pg-medical-first-phase-historical-ranks/page';
describe('Kerala CEE PG Medical First Phase source route',()=>{
 it('shows all 21 default numeric cells, exact source and rank caveat',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));
  const list=screen.getByRole('list',{name:'Published Kerala PG First Phase last rank cells'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(21);
  const row=within(list).getAllByRole('listitem').find(r=>r.textContent?.includes('Govt. Medical College, Alappuzha'))!;
  expect(within(row).getByText('512')).toBeInTheDocument();
  expect(within(row).getByRole('link')).toHaveAttribute('href','https://cee.kerala.gov.in/pgm2026/list/lastrank_p1.pdf#page=6');
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.getByText(/No such equivalence is inferred/i)).toBeInTheDocument();
 });
 it('withholds KN and Other Categories from named filters',async()=>{
  const select=render(await Page({searchParams:Promise.resolve({})}));
  const cats=screen.getByLabelText('Published category');
  expect(within(cats).queryByRole('option',{name:'KN'})).not.toBeInTheDocument();
  expect(within(cats).queryByRole('option',{name:'Other Categories'})).not.toBeInTheDocument();
  select.unmount();
  render(await Page({searchParams:Promise.resolve({category:'KN'})}));
  expect(screen.getByRole('alert')).toHaveTextContent('unsupported or repeated');
  expect(screen.queryByRole('list',{name:'Published Kerala PG First Phase last rank cells'})).not.toBeInTheDocument();
 });
 it('retains a page 25 programme continuation with exact last rank and no invented zero',async()=>{
  render(await Page({searchParams:Promise.resolve({course:'Diploma in Clinical Pathology',category:'SM',typeCode:'S'})}));
  const list=screen.getByRole('list',{name:'Published Kerala PG First Phase last rank cells'});
  const row=within(list).getAllByRole('listitem').find(r=>r.textContent?.includes('MES Medical College'))!;
  expect(within(row).getByText('1,07,061')).toBeInTheDocument();
  expect(within(row).getByRole('link')).toHaveAttribute('href','https://cee.kerala.gov.in/pgm2026/list/lastrank_p1.pdf#page=25');
 });
});
