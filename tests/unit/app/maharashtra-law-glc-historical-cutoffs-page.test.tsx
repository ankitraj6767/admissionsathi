// @vitest-environment jsdom
import {render,screen,fireEvent} from '@testing-library/react';
import {describe,it,expect,vi} from 'vitest';
import Page from '@/app/(public)/maharashtra-law-glc-historical-cutoffs/page';
describe('Exact GLC historical law cutoff page',()=>{
 it('renders all exact source table rows, limited scope disclosure and observed source links',async()=>{
  render(await Page({searchParams:Promise.resolve({division:'2401710112',round:'1'})}));
  expect(screen.getByRole('link',{name:/Jump to local cutoff comparison/})).toHaveAttribute('href','#glc-local-comparison');
  expect(screen.getByRole('region',{name:'Inspect one exact printed cutoff cell locally'})).toHaveAttribute('tabindex','-1');
  expect(screen.getByText('Active source: Round-I · 2401710112 · LL.B. (3 Yrs.), Government, English, Co-Education')).toBeInTheDocument();
  expect(screen.getByRole('region',{name:'Exact captured source table'})).toHaveAttribute('tabindex','-1');
  expect(screen.getByRole('link',{name:/Return to exact source table/})).toHaveAttribute('href','#glc-source-table');
  expect(screen.getAllByRole('article')).toHaveLength(11);expect(screen.getByText('99.7157637(MH - 175)')).toBeInTheDocument();
  expect(screen.getByRole('link',{name:/Official 3-year cutoff form/})).toHaveAttribute('href','https://llb3cap26.mahacet.org/Public/InstituteWiseCutOffList.aspx');
  expect(screen.getByText(/same printed 84.5432323 score/)).toBeInTheDocument();expect(screen.getByText(/not a statewide download/)).toBeInTheDocument();
 });
 it('exact five-year self-financed source and unsupported scope fail closed',async()=>{
  const {unmount}=render(await Page({searchParams:Promise.resolve({division:'2401310212',round:'3'})}));
  expect(screen.getAllByRole('article')).toHaveLength(3);expect(screen.getByText('99.3639014(MH - 1)')).toBeInTheDocument();unmount();
  render(await Page({searchParams:Promise.resolve({division:'2401710112',round:'4'})}));expect(screen.getByText(/Invalid or unsupported source scope/)).toBeInTheDocument();expect(screen.queryAllByRole('article')).toHaveLength(0);expect(screen.queryByRole('link',{name:/Jump to local cutoff comparison/})).not.toBeInTheDocument();
 });
 it('local exact row/seat/metric confirmation, no form/network/URL/storage, blank and zero withholding',async()=>{
  const f=vi.spyOn(globalThis,'fetch'),s=vi.spyOn(Storage.prototype,'setItem');
  try{
   const {container}=render(await Page({searchParams:Promise.resolve({division:'2401710112',round:'3'})}));
   const url=window.location.href,quota=screen.getByLabelText('Printed quota and category'),col=screen.getByLabelText('Printed seat column'),metric=screen.getByLabelText('Exact comparison metric'),value=screen.getByLabelText('Optional exact historical value'),confirm=screen.getByRole('checkbox',{name:/Confirm exact historical CAP round/});
   fireEvent.change(quota,{target:{value:'1'}});fireEvent.change(col,{target:{value:'2'}});
   fireEvent.change(metric,{target:{value:'rank'}});fireEvent.change(value,{target:{value:'3540'}});fireEvent.click(confirm);expect(screen.getByText('Equal to printed merit number')).toBeInTheDocument();
   fireEvent.change(metric,{target:{value:'score'}});expect(confirm).not.toBeChecked();expect(value).toHaveValue('');
   fireEvent.change(value,{target:{value:'84.5432323'}});fireEvent.click(confirm);expect(screen.getByText('Equal to printed score')).toBeInTheDocument();
   fireEvent.change(quota,{target:{value:'9'}});fireEvent.change(col,{target:{value:'0'}});expect(metric).toBeDisabled();expect(screen.getByText(/Rank zero or unsupported source quota/)).toBeInTheDocument();
   fireEvent.change(quota,{target:{value:'0'}});fireEvent.change(col,{target:{value:'2'}});expect(metric).toBeDisabled();expect(screen.getByText(/Not reported. No comparison/)).toBeInTheDocument();
   fireEvent.keyDown(value,{key:'Enter',code:'Enter'});expect(container.querySelector('form,input[name],select[name]')).toBeNull();expect(window.location.href).toBe(url);expect(f).not.toHaveBeenCalled();expect(s).not.toHaveBeenCalled();
   fireEvent.click(screen.getByRole('button',{name:'Clear local inputs'}));expect(quota).toHaveValue('');
  }finally{f.mockRestore();s.mockRestore();}
 });
});
