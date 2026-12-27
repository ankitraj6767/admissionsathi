// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/maharashtra-private-ayush-historical-cutoffs/page';
describe('Maharashtra private AYUSH source route',()=>{
 it('bounds default BAMS OPEN scope to 24 of 126 and preserves scope in pagination',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));
  const list=screen.getByRole('list',{name:'Published Maharashtra private AYUSH historical records'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(24);
  expect(screen.getByRole('status')).toHaveTextContent('126 published records out of 126');
  expect(screen.getByRole('link',{name:'Next page'})).toHaveAttribute('href','/maharashtra-private-ayush-historical-cutoffs?course=B.A.M.S.&quota=OPEN&page=2');
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
 });
 it('bounds BHMS NRI last-only page 3 to seven rows, no invented first',async()=>{
  render(await Page({searchParams:Promise.resolve({course:'B.H.M.S.',quota:'NRI',page:'3'})}));
  const list=screen.getByRole('list',{name:'Published Maharashtra private AYUSH historical records'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(7);
  expect(within(list).getAllByText(/First AIR and marks not published/)).toHaveLength(7);
  expect(within(list).queryByText('First AIR',{exact:true})).not.toBeInTheDocument();
  expect(screen.getByRole('link',{name:'Previous page'})).toHaveAttribute('href','/maharashtra-private-ayush-historical-cutoffs?course=B.H.M.S.&quota=NRI&page=2');
 });
 it('separates blank quota from invalid page',async()=>{
  const a=render(await Page({searchParams:Promise.resolve({course:'B.H.M.S.',quota:'D1'})}));
  expect(screen.getByRole('status')).toHaveTextContent('0 published records out of 55');
  expect(screen.getByRole('status')).toHaveTextContent('first values are not published');a.unmount();
  render(await Page({searchParams:Promise.resolve({page:'7'})}));
  expect(screen.getByRole('alert')).toHaveTextContent('unsupported or repeated');
  expect(screen.queryByRole('list',{name:'Published Maharashtra private AYUSH historical records'})).not.toBeInTheDocument();
 });
});
