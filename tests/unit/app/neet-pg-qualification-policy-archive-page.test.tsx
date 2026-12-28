// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/neet-pg-qualification-policy-archive/page';
describe('historical NEET PG policy archive page',()=>{
 it('presents only exact selected 2024 percentile criteria with no score',async()=>{
  render(await Page({searchParams:Promise.resolve({notice:'2024-february-revision'})}));
  const rows=within(screen.getByRole('list',{name:'Exact qualifying criteria'}));
  expect(rows.getAllByText('5th')).toHaveLength(3);
  expect(rows.getAllByText('Not stated in this notice')).toHaveLength(3);
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
 });
 it('preserves historical score values and correction link on 2021 notice',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));
  const rows=within(screen.getByRole('list',{name:'Exact qualifying criteria'}));
  expect(rows.getByText('302/800')).toBeInTheDocument();
  expect(screen.getByRole('link',{name:'Official correction ↗'})).toBeInTheDocument();
 });
 it('fails closed with repeated notice',async()=>{
  render(await Page({searchParams:Promise.resolve({notice:['2021-initial','2022-initial']})}));
  expect(screen.getByRole('alert')).toHaveTextContent('Unsupported');
 });
});
