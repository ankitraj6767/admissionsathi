// @vitest-environment jsdom
import {render,screen,fireEvent} from '@testing-library/react';
import {describe,it,expect,vi} from 'vitest';
import Page from '@/app/(public)/iit-jam-historical-ranks/page';
describe('IIT JAM exact historical rank page',()=>{
 it('SSR exposes six literal round labels, exact sources and bounded local page',async()=>{
  render(await Page({searchParams:Promise.resolve({round:'1',paper:'PH'})}));
  expect(screen.getByRole('link',{name:'Round 6'})).toHaveAttribute('href','/iit-jam-historical-ranks?round=6&paper=PH');
  expect(screen.getByRole('link',{name:/Original aggregate rank CSV/})).toHaveAttribute('href','https://jam2026.iitb.ac.in/files/rankv2.csv');
  expect(screen.getByText(/The rank CSV includes Round 6/)).toBeInTheDocument();
  expect(screen.queryAllByRole('article')).toHaveLength(0);
  const category=screen.getByLabelText('Exact printed seat category');
  category.focus();fireEvent.change(category,{target:{value:'GEN'}});
  expect(category).toHaveFocus();
  expect(screen.getAllByRole('article')).toHaveLength(24);expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();
  expect(screen.getByText('Showing 1–24 of 35 exact source rows')).toBeInTheDocument();
  const heading=screen.getByRole('heading',{name:'Historical programme-paper results'});
  const rank=screen.getByLabelText('Optional JAM 2026 All India Rank (same paper)');
  const confirm=screen.getByRole('checkbox',{name:/Confirm this is the exact JAM 2026 AIR/});
  fireEvent.change(rank,{target:{value:'74'}});fireEvent.click(confirm);
  fireEvent.click(screen.getByRole('button',{name:'Next'}));expect(screen.getAllByRole('article')).toHaveLength(11);expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();
  expect(screen.getByText('Showing 25–35 of 35 exact source rows')).toBeInTheDocument();
  expect(heading).toHaveFocus();expect(screen.getByRole('button',{name:'Next'})).toBeDisabled();
  expect(rank).toHaveValue('74');expect(confirm).toBeChecked();expect(category).toHaveValue('GEN');
  fireEvent.click(screen.getByRole('button',{name:'Previous'}));
  expect(screen.getByText('Showing 1–24 of 35 exact source rows')).toBeInTheDocument();
  expect(heading).toHaveFocus();expect(screen.getByRole('button',{name:'Previous'})).toBeDisabled();
  category.focus();fireEvent.change(category,{target:{value:'SC-PwD'}});
  expect(category).toHaveFocus();expect(confirm).not.toBeChecked();
  expect(screen.getByText('0 reported pairs · 35 paired hyphens (not reported) · 35 programme-paper rows.')).toBeInTheDocument();
  expect(screen.getAllByText('Not reported · no comparison')).toHaveLength(24);
 });
 it('rejects duplicated public scope; no client rows for invalid selection',async()=>{
  render(await Page({searchParams:Promise.resolve({round:['1','2'],paper:'PH'})}));
  expect(screen.getByText(/Invalid or ambiguous source scope/)).toBeInTheDocument();
  expect(screen.queryByLabelText('Exact printed seat category')).toBeNull();
 });
 it('rank and category local, confirmation invalidates edited values and reset clears',async()=>{
  const fetch=vi.spyOn(globalThis,'fetch'),storage=vi.spyOn(Storage.prototype,'setItem');
  try{
   const {container}=render(await Page({searchParams:Promise.resolve({round:'1',paper:'PH'})}));
   const original=window.location.href;
   fireEvent.change(screen.getByLabelText('Exact printed seat category'),{target:{value:'GEN'}});
   const rank=screen.getByLabelText('Optional JAM 2026 All India Rank (same paper)');
   fireEvent.change(rank,{target:{value:'74'}});
   const confirm=screen.getByRole('checkbox',{name:/Confirm this is the exact JAM 2026 AIR/});
   expect(screen.getAllByText('No AIR comparison').length).toBeGreaterThan(0);
   fireEvent.click(confirm);expect(screen.getAllByText('Within printed historical AIR range').length).toBeGreaterThan(0);
   fireEvent.change(rank,{target:{value:'74.5'}});expect(confirm).not.toBeChecked();expect(confirm).toBeDisabled();
   fireEvent.keyDown(rank,{key:'Enter',code:'Enter'});
   expect(container.querySelector('form,input[name],select[name]')).toBeNull();expect(window.location.href).toBe(original);expect(fetch).not.toHaveBeenCalled();expect(storage).not.toHaveBeenCalled();
   fireEvent.click(screen.getByRole('button',{name:'Clear local inputs'}));expect(rank).toHaveValue('');expect(screen.queryAllByRole('article')).toHaveLength(0);
  }finally{fetch.mockRestore();storage.mockRestore();}
 });
});
