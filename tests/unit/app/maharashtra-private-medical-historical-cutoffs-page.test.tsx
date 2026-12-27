// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/maharashtra-private-medical-historical-cutoffs/page';
describe('Maharashtra private medical source route',()=>{
 it('shows all 25 default MBBS OPEN paired rows',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));
  const list=screen.getByRole('list',{name:'Published Maharashtra private medical historical records'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(25);
  const row=within(list).getAllByRole('listitem').find(r=>r.textContent?.includes('K J Somaiya MC, MUMBAI'))!;
  expect(within(row).getByText('14,898')).toBeInTheDocument();expect(within(row).getByText('38,067')).toBeInTheDocument();
  expect(within(row).getByText('544')).toBeInTheDocument();expect(within(row).getByText('513')).toBeInTheDocument();
  expect(within(row).getByRole('link')).toHaveAttribute('href','https://cetcell.mahacet.org/wp-content/uploads/2026/06/FirstLst-UG.pdf#page=3');
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
 });
 it('exposes last-only NRI without invented first values',async()=>{
  render(await Page({searchParams:Promise.resolve({course:'M.B.B.S.',quota:'NRI'})}));
  const list=screen.getByRole('list',{name:'Published Maharashtra private medical historical records'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(24);
  const row=within(list).getAllByRole('listitem').find(r=>r.textContent?.includes('K J Somaiya MC, MUMBAI'))!;
  expect(within(row).getByText('1,75,296')).toBeInTheDocument();expect(within(row).getByText('419')).toBeInTheDocument();
  expect(within(row).getByText(/First AIR and marks not published/)).toBeInTheDocument();
  expect(within(row).queryByText('First AIR',{exact:true})).not.toBeInTheDocument();
 });
 it('separates no-data quota from invalid scope',async()=>{
  const a=render(await Page({searchParams:Promise.resolve({course:'B.D.S.',quota:'D1'})}));
  expect(screen.getByRole('status')).toHaveTextContent('0 published records out of 25');
  expect(screen.getByRole('status')).toHaveTextContent('first values are not published');a.unmount();
  render(await Page({searchParams:Promise.resolve({quota:'OBC-NCL'})}));
  expect(screen.getByRole('alert')).toHaveTextContent('unsupported or repeated');
  expect(screen.queryByRole('list',{name:'Published Maharashtra private medical historical records'})).not.toBeInTheDocument();
 });
});
