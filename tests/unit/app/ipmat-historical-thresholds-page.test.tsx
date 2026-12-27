// @vitest-environment jsdom
import {render,screen,fireEvent} from '@testing-library/react';
import {describe,it,expect,vi} from 'vitest';
import Page from '@/app/(public)/ipmat-historical-thresholds/page';
describe('IPMAT historical scope page',()=>{
 it('Indore three separate raw section minima and explicit unavailable ATS denominators',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));expect(screen.getAllByRole('table')).toHaveLength(3);expect(screen.getByText(/RTI summary does not publish/)).toBeInTheDocument();expect(screen.getByLabelText('Quantitative Ability SA raw marks')).toBeDisabled();expect(screen.getByText('17,916',{exact:false})).toBeInTheDocument();
 });
 it('Indore local three-section comparison requires whole marks and renewed confirmation',async()=>{
  const f=vi.spyOn(globalThis,'fetch'),store=vi.spyOn(Storage.prototype,'setItem');
  try{
   const {container}=render(await Page({searchParams:Promise.resolve({source:'indore26'})}));const url=window.location.href,category=screen.getByLabelText('Exact printed category'),sa=screen.getByLabelText('Quantitative Ability SA raw marks'),mcq=screen.getByLabelText('Quantitative Ability MCQ raw marks'),va=screen.getByLabelText('Verbal Ability raw marks'),confirm=screen.getByRole('checkbox',{name:/Confirm the exact Indore/});
   fireEvent.change(category,{target:{value:'General'}});fireEvent.change(sa,{target:{value:'28'}});fireEvent.change(mcq,{target:{value:'27'}});expect(confirm).toBeDisabled();fireEvent.change(va,{target:{value:'111'}});fireEvent.click(confirm);expect(screen.getByRole('status')).toHaveTextContent('All entered marks are at or above');
   fireEvent.change(sa,{target:{value:'27'}});expect(confirm).not.toBeChecked();fireEvent.click(confirm);expect(screen.getByRole('status')).toHaveTextContent('One or more entered marks are below');fireEvent.change(va,{target:{value:'111x'}});expect(confirm).toBeDisabled();expect(screen.getByRole('status')).toHaveTextContent('No numerical comparison');
   fireEvent.keyDown(va,{key:'Enter',code:'Enter'});expect(container.querySelector('form,input[name],select[name]')).toBeNull();expect(window.location.href).toBe(url);expect(f).not.toHaveBeenCalled();expect(store).not.toHaveBeenCalled();
  }finally{f.mockRestore();store.mockRestore();}
 });
 it('Rohtak 2026 exact local total marks and confirmation reset without private submission',async()=>{
  const f=vi.spyOn(globalThis,'fetch'),store=vi.spyOn(Storage.prototype,'setItem');
  try{
   const {container}=render(await Page({searchParams:Promise.resolve({source:'rohtak26'})}));expect(screen.getAllByRole('table')).toHaveLength(5);expect(screen.getByText(/Two questions were declared void/)).toBeInTheDocument();const url=window.location.href,category=screen.getByLabelText('Exact printed category'),value=screen.getByLabelText('IPM AT 2026 total marks (out of 472)'),confirm=screen.getByRole('checkbox',{name:/Confirm the exact Rohtak/});
   fireEvent.change(category,{target:{value:'General'}});fireEvent.change(value,{target:{value:'363'}});expect(screen.getByRole('status')).toHaveTextContent('No numerical comparison');fireEvent.click(confirm);expect(screen.getByRole('status')).toHaveTextContent('All entered marks are at or above');
   fireEvent.change(value,{target:{value:'363x'}});expect(confirm).not.toBeChecked();expect(confirm).toBeDisabled();fireEvent.change(value,{target:{value:'362'}});fireEvent.click(confirm);expect(screen.getByRole('status')).toHaveTextContent('One or more entered marks are below');
   fireEvent.change(category,{target:{value:'DAP-NC-OBC'}});expect(value).toHaveValue('');expect(confirm).not.toBeChecked();
   fireEvent.keyDown(value,{key:'Enter',code:'Enter'});expect(container.querySelector('form,input[name],select[name]')).toBeNull();expect(window.location.href).toBe(url);expect(f).not.toHaveBeenCalled();expect(store).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'Clear local inputs'}));expect(category).toHaveValue('');
  }finally{f.mockRestore();store.mockRestore();}
 });
 it('older source remains archive only and malformed scope fails closed',async()=>{
  const {unmount}=render(await Page({searchParams:Promise.resolve({source:'rohtak25'})}));expect(screen.getAllByRole('table')).toHaveLength(5);expect(screen.queryByRole('checkbox')).toBeNull();unmount();render(await Page({searchParams:Promise.resolve({source:['indore26','rohtak26']})}));expect(screen.queryAllByRole('table')).toHaveLength(0);expect(screen.getByText(/Invalid or ambiguous historical test scope/)).toBeInTheDocument();
 });
});
