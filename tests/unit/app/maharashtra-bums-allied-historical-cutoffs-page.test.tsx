// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/maharashtra-bums-allied-historical-cutoffs/page';
describe('Maharashtra BUMS/allied exact source route',()=>{
 it('shows five default private BUMS OPEN distinct source rows',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));
  const list=screen.getByRole('list',{name:'Published Maharashtra BUMS/allied historical records'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(5);
  const row=within(list).getAllByRole('listitem').find(r=>r.textContent?.includes('AG UMC, NANDURBAR'))!;
  expect(within(row).getByText('3,91,727')).toBeInTheDocument();
  expect(within(row).getByRole('link')).toHaveAttribute('href','https://cetcell.mahacet.org/wp-content/uploads/2026/06/FirstLst-UG.pdf#page=15');
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
 });
 it('displays equal AIR separately from omitted first marks and actual negative last mark',async()=>{
  render(await Page({searchParams:Promise.resolve({course:'O.T.',quota:'NT2'})}));
  const list=screen.getByRole('list',{name:'Published Maharashtra BUMS/allied historical records'});
  const row=within(list).getAllByRole('listitem').find(r=>r.textContent?.includes('GMC OT, NAGPUR'))!;
  expect(within(row).getAllByText('21,96,463')).toHaveLength(2);
  expect(within(row).getByText('Not published')).toBeInTheDocument();
  expect(within(row).getByText('-3')).toBeInTheDocument();
  expect(within(row).getByRole('link')).toHaveAttribute('href','https://cetcell.mahacet.org/wp-content/uploads/2026/06/FirstLst-UG.pdf#page=21');
 });
 it('keeps last-only NRI and excludes unsupported BPO source',async()=>{
  const a=render(await Page({searchParams:Promise.resolve({course:'B.U.M.S.',quota:'NRI'})}));
  const list=screen.getByRole('list',{name:'Published Maharashtra BUMS/allied historical records'});
  expect(within(list).getAllByText(/First AIR and marks not published/)).toHaveLength(5);a.unmount();
  render(await Page({searchParams:Promise.resolve({course:'B.P.&O.'})}));
  expect(screen.getByRole('alert')).toHaveTextContent('unsupported or repeated');
 });
});
