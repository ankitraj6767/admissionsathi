// @vitest-environment jsdom
import {render,screen,fireEvent} from '@testing-library/react';
import {describe,it,expect,vi} from 'vitest';
import Page from '@/app/(public)/mp-mba-2025-historical-ranks/page';
describe('MP DTE MBA historical source page',()=>{
 it('bounded exact source facts and literal separate scope warning',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));expect(screen.getAllByRole('article')).toHaveLength(24);expect(screen.getByText(/not specify that its opening and closing rank numbers are national CMAT ranks/)).toBeInTheDocument();expect(screen.getByRole('link',{name:/Official eight-page/})).toHaveAttribute('href',expect.stringContaining('MBA_SR_2025.pdf'));expect(screen.getByText('Source rows 1–24 of 198, in printed serial order.')).toBeInTheDocument();
 });
 it('last page includes 6 rows and invalid scope fails closed',async()=>{
  const {unmount}=render(await Page({searchParams:Promise.resolve({page:'9'})}));expect(screen.getAllByRole('article')).toHaveLength(6);expect(screen.getByText('PDF page 8 · serial 198')).toBeInTheDocument();unmount();
  render(await Page({searchParams:Promise.resolve({page:['1','2']})}));expect(screen.queryAllByRole('article')).toHaveLength(0);expect(screen.getByText(/Invalid public source page/)).toBeInTheDocument();
 });
 it('exposes exact selected source row scope even when the native option is too long, and removes it when cleared',async()=>{
  render(await Page({searchParams:Promise.resolve({page:'7'})}));
  const select=screen.getByLabelText('Source serial');
  expect(select).not.toHaveAttribute('aria-describedby');
  fireEvent.change(select,{target:{value:'163'}});
  const summary=document.getElementById(select.getAttribute('aria-describedby')!);
  expect(summary).toHaveTextContent('Selected literal source row · PDF p.6, serial 163');
  expect(summary).toHaveTextContent('PT. Jawahrlal Nehru Institute of Business Management, Vikram University, Ujjain');
  expect(summary).toHaveTextContent('MBA(BUSINESS MANAGEMENT)');
  expect(summary).toHaveTextContent('Institute typeS.F.I.');
  expect(summary).toHaveTextContent('FWY');
  expect(summary).toHaveTextContent('Eligible categoryEWS/X/F');
  expect(summary).toHaveTextContent('Allotted categoryFW/OP');
  expect(summary).toHaveTextContent('DomicileY');
  expect(summary).toHaveTextContent('Printed opening259');
  expect(summary).toHaveTextContent('Printed closing259');
  fireEvent.click(screen.getByRole('button',{name:'Clear local inputs'}));
  expect(select).not.toHaveAttribute('aria-describedby');
  expect(screen.queryByText(/Selected literal source row/)).not.toBeInTheDocument();
 });
 it('browser-local whole rank and confirmation, reset on row/value edits',async()=>{
  const f=vi.spyOn(globalThis,'fetch'),s=vi.spyOn(Storage.prototype,'setItem');
  try{
   const {container}=render(await Page({searchParams:Promise.resolve({})}));const url=window.location.href,select=screen.getByLabelText('Source serial'),value=screen.getByLabelText('Optional identical historical rank'),confirm=screen.getByRole('checkbox',{name:/Confirm identical 2025 MP DTE/});
   fireEvent.change(select,{target:{value:'1'}});fireEvent.change(value,{target:{value:'589'}});fireEvent.click(confirm);expect(screen.getByRole('status')).toHaveTextContent('Numerically within');
   fireEvent.change(value,{target:{value:'589x'}});expect(confirm).not.toBeChecked();expect(confirm).toBeDisabled();
   fireEvent.change(value,{target:{value:'590'}});fireEvent.click(confirm);expect(screen.getByRole('status')).toHaveTextContent('Numerically above');
   fireEvent.change(select,{target:{value:'2'}});expect(confirm).not.toBeChecked();expect(value).toHaveValue('');
   fireEvent.keyDown(value,{key:'Enter',code:'Enter'});expect(container.querySelector('form,input[name],select[name]')).toBeNull();expect(window.location.href).toBe(url);expect(f).not.toHaveBeenCalled();expect(s).not.toHaveBeenCalled();
   fireEvent.click(screen.getByRole('button',{name:'Clear local inputs'}));expect(select).toHaveValue('');
  }finally{f.mockRestore();s.mockRestore();}
 });
});
