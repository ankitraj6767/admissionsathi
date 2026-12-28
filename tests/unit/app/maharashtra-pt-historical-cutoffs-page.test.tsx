// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/maharashtra-pt-historical-cutoffs/page';
import {queryMahaPt} from '@/lib/maharashtra-pt-ranks';
describe('Maharashtra P.T. exact source route',()=>{
 it('bounds default private OPEN to 24 of 108, preserves page scope',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));
  const list=screen.getByRole('list',{name:'Published Maharashtra P.T. historical records'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(24);
  expect(screen.getByRole('status')).toHaveTextContent('108 published records out of 108');
  expect(screen.getByRole('link',{name:'Next page'})).toHaveAttribute('href','/maharashtra-pt-historical-cutoffs?instituteType=PRIVATE&quota=OPEN&page=2');
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
 });
 it('displays the literal negative printed mark and source citation',async()=>{
  let page=1;
  while(!queryMahaPt({instituteType:'PRIVATE',quota:'EWS',page:String(page)})?.rows.some(r=>r.code==='6163')&&page<=5)page++;
  render(await Page({searchParams:Promise.resolve({instituteType:'PRIVATE',quota:'EWS',page:String(page)})}));
  const list=screen.getByRole('list',{name:'Published Maharashtra P.T. historical records'});
  const row=within(list).getAllByRole('listitem').find(r=>r.textContent?.includes('NAIKWADI COL PT'))!;
  expect(within(row).getByText('-5')).toBeInTheDocument();
  expect(within(row).getByRole('link')).toHaveAttribute('href','https://cetcell.mahacet.org/wp-content/uploads/2026/06/FirstLst-UG.pdf#page=18');
  expect(screen.getByText(/Six printed negative last-mark values are retained unchanged/)).toBeInTheDocument();
 });
 it('renders government/aided D1 last-only and separate private no-data scope',async()=>{
  const a=render(await Page({searchParams:Promise.resolve({instituteType:'GOVERNMENT/AIDED',quota:'D1'})}));
  const list=screen.getByRole('list',{name:'Published Maharashtra P.T. historical records'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(2);
  expect(within(list).getAllByText(/First AIR and marks not published/)).toHaveLength(2);a.unmount();
  render(await Page({searchParams:Promise.resolve({instituteType:'PRIVATE',quota:'D1'})}));
  expect(screen.getByRole('status')).toHaveTextContent('0 published records out of 108');
 });
 it('rejects inferred qualifying course and invalid page',async()=>{
  const a=render(await Page({searchParams:Promise.resolve({course:'BPT'})}));expect(screen.getByRole('alert')).toHaveTextContent('unsupported or repeated');a.unmount();
  render(await Page({searchParams:Promise.resolve({page:'6'})}));expect(screen.getByRole('alert')).toHaveTextContent('unsupported or repeated');
 });
});
