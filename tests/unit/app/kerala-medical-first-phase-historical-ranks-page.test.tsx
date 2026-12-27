// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/kerala-medical-first-phase-historical-ranks/page';
describe('Kerala Medical additional source route',()=>{
 it('shows all 30 default phase 1 MBBS SM numeric cells and exact source',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));
  const list=screen.getByRole('list',{name:'Published Kerala Medical last rank cells'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(30);
  const row=within(list).getAllByRole('listitem').find(r=>r.textContent?.includes('T D Govt. Medical College, Alappuzha'))!;
  expect(within(row).getByText('625')).toBeInTheDocument();
  expect(within(row).getByRole('link')).toHaveAttribute('href','https://www.cee.kerala.gov.in/keam2026/list/lastrank/lastrank_mmmd_p1.pdf#page=1');
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
 });
 it('offers only Type S in Phase 2, with 21 MBBS SM cells and direct separate G link',async()=>{
  render(await Page({searchParams:Promise.resolve({phase:'phase2'})}));
  const list=screen.getByRole('list',{name:'Published Kerala Medical last rank cells'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(21);
  const select=screen.getByLabelText('Published institution type');
  expect(within(select).getAllByRole('option')).toHaveLength(1);
  expect(within(select).getByRole('option',{name:'S'})).toBeInTheDocument();
  expect(screen.getByRole('link',{name:/Second Phase · G separate/})).toHaveAttribute('href','/kerala-medical-historical-ranks');
  const row=within(list).getAllByRole('listitem').find(r=>r.textContent?.includes('Al Azhar Medical college'))!;
  expect(within(row).getByText('10,013')).toBeInTheDocument();
 });
 it('rejects duplicate phase 2 G scope rather than silently widening to S',async()=>{
  render(await Page({searchParams:Promise.resolve({phase:'phase2',typeCode:'G'})}));
  expect(screen.getByRole('alert')).toHaveTextContent('incompatible scope');
  expect(screen.queryByRole('list',{name:'Published Kerala Medical last rank cells'})).not.toBeInTheDocument();
 });
});
