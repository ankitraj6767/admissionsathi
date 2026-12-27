// @vitest-environment jsdom
import {render,screen,fireEvent} from '@testing-library/react';
import {describe,it,expect,vi} from 'vitest';
import Page from '@/app/(public)/xat-xlri-historical-thresholds/page';
describe('XLRI XAT historical threshold comparison page',()=>{
 it('separate 2024 programme source with exact labels and unsupported 2026',async()=>{
  const {unmount}=render(await Page({searchParams:Promise.resolve({year:'2024',programme:'HRM'})}));expect(screen.getAllByRole('article')).toHaveLength(4);expect(screen.getByText('PGDHRM Jamshedpur only.',{exact:false})).toBeInTheDocument();expect(screen.getByRole('link',{name:/Official corroborating 2024/})).toBeInTheDocument();expect(screen.getByRole('option',{name:'ENGINEER · MALE'})).toBeInTheDocument();unmount();
  render(await Page({searchParams:Promise.resolve({year:'2026',programme:'BM'})}));expect(screen.queryAllByRole('article')).toHaveLength(0);expect(screen.queryByRole('checkbox')).toBeNull();expect(screen.getByText(/Invalid or unsupported historical source scope/)).toBeInTheDocument();
 });
 it('exact 2025 scorecard percentiles preserved, confirmation renewed, no private submission',async()=>{
  const f=vi.spyOn(globalThis,'fetch'),store=vi.spyOn(Storage.prototype,'setItem');
  try{
   const {container}=render(await Page({searchParams:Promise.resolve({})}));const url=window.location.href,select=screen.getByLabelText('Exact published stream and gender row'),inputs=['TOTAL','QA','VALR','DM'].map(m=>screen.getByLabelText(m+' percentile')),confirm=screen.getByRole('checkbox',{name:/Confirm exact XAT 2025/});
   expect(screen.getByRole('option',{name:'ENGINEER/TECH · MALE'})).toBeInTheDocument();fireEvent.change(select,{target:{value:'ENGINEER/TECH|MALE'}});
   ['96','88','84','84'].forEach((value,i)=>fireEvent.change(inputs[i],{target:{value}}));expect(screen.getByRole('status')).toHaveTextContent('No numerical comparison');fireEvent.click(confirm);expect(screen.getByRole('status')).toHaveTextContent('All four entered percentiles meet');
   fireEvent.change(inputs[0],{target:{value:'95.999999'}});expect(confirm).not.toBeChecked();fireEvent.click(confirm);expect(screen.getByRole('status')).toHaveTextContent('One or more entered percentiles are below');
   fireEvent.change(inputs[0],{target:{value:'96x'}});expect(confirm).toBeDisabled();expect(screen.getByRole('status')).toHaveTextContent('No numerical comparison');
   fireEvent.change(select,{target:{value:'NON-ENGINEER|FEMALE'}});expect(inputs[0]).toHaveValue('');expect(confirm).not.toBeChecked();
   fireEvent.keyDown(inputs[0],{key:'Enter',code:'Enter'});expect(container.querySelector('form,input[name],select[name]')).toBeNull();expect(window.location.href).toBe(url);expect(f).not.toHaveBeenCalled();expect(store).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'Clear local inputs'}));expect(select).toHaveValue('');
  }finally{f.mockRestore();store.mockRestore();}
 });
});
