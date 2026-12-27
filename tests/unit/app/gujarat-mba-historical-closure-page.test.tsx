// @vitest-environment jsdom
import {render,screen,fireEvent} from '@testing-library/react';
import {describe,it,expect,vi} from 'vitest';
import Page from '@/app/(public)/gujarat-mba-historical-closure/page';
describe('Official Gujarat MBA historical closure page',()=>{
 it('source row bounds and distinct printed metric warning',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));expect(screen.getAllByRole('article')).toHaveLength(24);expect(screen.getByText(/not a national CMAT rank/)).toBeInTheDocument();expect(screen.getByRole('link',{name:/Official full MBA closure PDF/})).toHaveAttribute('href',expect.stringContaining('20260525220497095.pdf'));
 });
 it('local scope and metric comparison, reset, no private submission',async()=>{
  const f=vi.spyOn(globalThis,'fetch'),store=vi.spyOn(Storage.prototype,'setItem');
  try{
   const {container}=render(await Page({searchParams:Promise.resolve({})}));const url=window.location.href,row=screen.getByLabelText('Exact printed source row'),metric=screen.getByLabelText('Exact source metric'),value=screen.getByLabelText('Optional identical historical value'),confirm=screen.getByRole('checkbox',{name:/Confirm identical 2025–26/});
   fireEvent.change(row,{target:{value:'1|3'}});fireEvent.change(metric,{target:{value:'rank'}});fireEvent.change(value,{target:{value:'10594'}});expect(screen.getByRole('status')).toHaveTextContent('No numerical comparison');fireEvent.click(confirm);expect(screen.getByRole('status')).toHaveTextContent('Numerically within');
   fireEvent.change(metric,{target:{value:'score'}});expect(value).toHaveValue('');expect(confirm).not.toBeChecked();fireEvent.change(value,{target:{value:'1.1007945'}});fireEvent.click(confirm);expect(screen.getByRole('status')).toHaveTextContent('Numerically within');fireEvent.change(value,{target:{value:'1.10079451'}});expect(confirm).toBeDisabled();expect(confirm).not.toBeChecked();
   fireEvent.keyDown(value,{key:'Enter',code:'Enter'});expect(container.querySelector('form,input[name],select[name]')).toBeNull();expect(window.location.href).toBe(url);expect(f).not.toHaveBeenCalled();expect(store).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'Clear local inputs'}));expect(row).toHaveValue('');
  }finally{f.mockRestore();store.mockRestore();}
 });
 it('reversed score metric disabled, blank quads withheld and invalid scope fails closed',async()=>{
  const {unmount}=render(await Page({searchParams:Promise.resolve({quota:'HS',category:'DS',page:'1'})}));const row=screen.getByLabelText('Exact printed source row');fireEvent.change(row,{target:{value:'1|10'}});expect(screen.getByRole('option',{name:'Printed CMAT Score'})).toBeDisabled();expect(screen.getByRole('option',{name:'ACPC rank'})).not.toBeDisabled();fireEvent.change(row,{target:{value:'1|3'}});expect(screen.getByLabelText('Exact source metric')).toBeDisabled();unmount();
  render(await Page({searchParams:Promise.resolve({quota:'AI',category:'OPEN',page:'2'})}));expect(screen.queryAllByRole('article')).toHaveLength(0);expect(screen.getByText(/Invalid or ambiguous public source scope/)).toBeInTheDocument();
 });
});
