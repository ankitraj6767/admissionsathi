// @vitest-environment jsdom
import {render,screen,fireEvent} from '@testing-library/react';
import {describe,it,expect,vi} from 'vitest';
import Page from '@/app/(public)/maharashtra-mba-cap-historical-cutoffs/page';
import {getMhMbaPage} from '@/lib/maharashtra-mba-cap-r2';
describe('Maharashtra MBA CAP exact source page',()=>{
 it('renders bounded server page and exact public pool links with reconciliation',async()=>{
  render(await Page({searchParams:Promise.resolve({pool:'GOPENH',page:'1'})}));
  expect(screen.getAllByRole('article')).toHaveLength(24);
  expect(screen.getByRole('link',{name:/GOPENO · 239 pairs/})).toHaveAttribute('href','/maharashtra-mba-cap-historical-cutoffs?pool=GOPENO&page=1');
  expect(screen.getByRole('link',{name:'Next page'})).toHaveAttribute('href','/maharashtra-mba-cap-historical-cutoffs?pool=GOPENH&page=2');
  expect(screen.getByText(/All 526 pages and 712 exact open-pool/)).toBeInTheDocument();
  expect(screen.getByRole('link',{name:/Official CAP Round-II Maharashtra cutoff PDF/})).toBeInTheDocument();
 });
 it('last page remainder and invalid query fails closed',async()=>{
  const {unmount}=render(await Page({searchParams:Promise.resolve({pool:'GOPENS',page:'5'})}));
  expect(screen.getAllByRole('article')).toHaveLength(7);expect(screen.queryByRole('link',{name:'Next page'})).toBeNull();unmount();
  render(await Page({searchParams:Promise.resolve({pool:'GOPENH',page:['1','2']})}));
  expect(screen.getByText(/Invalid or ambiguous public source scope/)).toBeInTheDocument();expect(screen.queryAllByRole('article')).toHaveLength(0);
 });
 it('merit and score separate local state, fresh confirmation and no URL/network/storage',async()=>{
  const fetch=vi.spyOn(globalThis,'fetch'),storage=vi.spyOn(Storage.prototype,'setItem');
  try{
   const {container}=render(await Page({searchParams:Promise.resolve({pool:'GOPENS',page:'1'})}));
   const original=window.location.href,row=getMhMbaPage({pool:'GOPENS',page:1})[0];
   const metric=screen.getByLabelText('Exact historical metric'),value=screen.getByLabelText('Optional historical value'),confirm=screen.getByRole('checkbox',{name:/Confirm this value refers/});
   expect(confirm).toBeDisabled();fireEvent.change(metric,{target:{value:'merit'}});fireEvent.change(value,{target:{value:String(row.rank)}});
   expect(confirm).not.toBeDisabled();fireEvent.click(confirm);expect(screen.getAllByText('Equal to printed merit number').length).toBeGreaterThan(0);
   fireEvent.change(metric,{target:{value:'score'}});expect(confirm).not.toBeChecked();expect(value).toHaveValue('');
   fireEvent.change(value,{target:{value:row.score}});fireEvent.click(confirm);expect(screen.getAllByText('Equal to printed merit score').length).toBeGreaterThan(0);
   fireEvent.change(value,{target:{value:'100.0000001'}});expect(confirm).toBeDisabled();expect(confirm).not.toBeChecked();
   fireEvent.keyDown(value,{key:'Enter',code:'Enter'});expect(container.querySelector('form,input[name],select[name]')).toBeNull();
   expect(window.location.href).toBe(original);expect(fetch).not.toHaveBeenCalled();expect(storage).not.toHaveBeenCalled();
   fireEvent.click(screen.getByRole('button',{name:'Clear local inputs'}));expect(value).toHaveValue('');expect(metric).toHaveValue('');
  }finally{fetch.mockRestore();storage.mockRestore();}
 });
});
