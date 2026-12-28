// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/maharashtra-nursing-historical-cutoffs/page';
import {queryMahaNursing} from '@/lib/maharashtra-nursing-ranks';
describe('Maharashtra Nursing exact SML source route',()=>{
 it('bounds private OPEN 270 records at 24, preserves type and quota in page URL',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));
  const list=screen.getByRole('list',{name:'Published Maharashtra Nursing historical records'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(24);
  expect(screen.getByRole('status')).toHaveTextContent('270 published records out of 277');
  expect(screen.getByRole('link',{name:'Next page'})).toHaveAttribute('href','/maharashtra-nursing-historical-cutoffs?instituteType=PRIVATE&quota=OPEN&page=2');
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.getByText('7 institutions have wholly blank printed rows')).toBeInTheDocument();
 });
 it('preserves decimal trailing zero in literal SML string and exact marks, not AIR',async()=>{
  render(await Page({searchParams:Promise.resolve({instituteType:'GOVERNMENT/AIDED',quota:'VJ'})}));
  const list=screen.getByRole('list',{name:'Published Maharashtra Nursing historical records'});
  const row=within(list).getAllByRole('listitem').find(r=>r.textContent?.includes('COL. OF NURSING, MUMBAI'))!;
  expect(within(row).getAllByText('791.10')).toHaveLength(2);
  expect(within(row).getAllByText('96')).toHaveLength(2);
  expect(within(row).getByText('First SML NUMBER')).toBeInTheDocument();
  expect(within(row).queryByText('First AIR')).not.toBeInTheDocument();
  expect(within(row).getByRole('link')).toHaveAttribute('href','https://cetcell.mahacet.org/wp-content/uploads/2026/06/FirstLst-UG.pdf#page=22');
 });
 it('preserves partial mark absence and government-only last fields, rejects private D1',async()=>{
  let page=1;while(!queryMahaNursing({page:String(page)})?.rows.some(r=>r.code==='9373')&&page<=12)page++;
  const a=render(await Page({searchParams:Promise.resolve({page:String(page)})}));
  const list=screen.getByRole('list',{name:'Published Maharashtra Nursing historical records'});
  const row=within(list).getAllByRole('listitem').find(r=>r.textContent?.includes('VM DESHMUKH COL NUR'))!;
  expect(within(row).getByText('15189')).toBeInTheDocument();expect(within(row).getByText('Not published')).toBeInTheDocument();a.unmount();
  const b=render(await Page({searchParams:Promise.resolve({instituteType:'GOVERNMENT/AIDED',quota:'D3'})}));
  expect(within(screen.getByRole('list',{name:'Published Maharashtra Nursing historical records'})).getAllByText(/First SML and marks not published/)).toHaveLength(7);b.unmount();
  render(await Page({searchParams:Promise.resolve({instituteType:'PRIVATE',quota:'D1'})}));
  expect(screen.getByRole('alert')).toHaveTextContent('unsupported or repeated');
 });
});
