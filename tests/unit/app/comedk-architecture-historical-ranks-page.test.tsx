// @vitest-environment jsdom
import {render,screen,fireEvent} from '@testing-library/react';
import {describe,it,expect,vi} from 'vitest';
import Page from '@/app/(public)/comedk-architecture-historical-ranks/page';
describe('COMEDK architecture exact historical page',()=>{
 it('renders 19 cells and separate rank list, preserves blank and sources',async()=>{
  render(await Page({searchParams:Promise.resolve({view:'r4-gm',branch:'BP'})}));
  expect(screen.getAllByRole('article')).toHaveLength(19);
  expect(screen.getByText('B.Plan separate COMEDK counselling rank list · JEE 2026 Paper 2B')).toBeInTheDocument();
  expect(screen.getByText(/0 numeric cells · 19 blank source cells/)).toBeInTheDocument();
  expect(screen.getAllByText('Not reported · no numerical comparison')).toHaveLength(19);
  expect(screen.getByRole('link',{name:/Official rank-list notification/})).toHaveAttribute('href','https://comedk.org/uploads/NOTIFICATION-ARCHITECTURE-2026-COUNSELLING-PROCESS-NOTIFIED-ON-22-JUNE-2026%20final.pdf');
  expect(screen.queryByRole('link',{name:'Round 4 · KKR'})).toBeNull();
 });
 it('invalid rank list view rejected; BI literal kept',async()=>{
  const {unmount}=render(await Page({searchParams:Promise.resolve({view:'r2-gm',branch:'AT'})}));
  expect(screen.getByText(/Invalid or unsupported source scope/)).toBeInTheDocument();expect(screen.queryAllByRole('article')).toHaveLength(0);unmount();
  render(await Page({searchParams:Promise.resolve({view:'r1-gm',branch:'BI'})}));
  expect(screen.getByText(/B.Arch\/B.Design COMEDK counselling rank list/)).toBeInTheDocument();
  expect(screen.getByText(/0?1 numeric cells · 18 blank source cells/)).toBeInTheDocument();
 });
 it('local rank requires fresh confirmation, no form or URL/network/storage',async()=>{
  const f=vi.spyOn(globalThis,'fetch'),s=vi.spyOn(Storage.prototype,'setItem');
  try{
   const {container}=render(await Page({searchParams:Promise.resolve({view:'r4-gm',branch:'AT'})}));
   const url=window.location.href,rank=screen.getByLabelText('Optional 2026 COMEDK architecture-counselling rank'),confirm=screen.getByRole('checkbox',{name:/Confirm that this historical COMEDK counselling rank/});
   fireEvent.change(rank,{target:{value:'737'}});fireEvent.click(confirm);expect(screen.getByText('Equal to printed cutoff rank')).toBeInTheDocument();
   expect(screen.getAllByText('No historical change inferred from blank cells.')).toHaveLength(11);
   fireEvent.change(rank,{target:{value:'737x'}});expect(confirm).not.toBeChecked();expect(confirm).toBeDisabled();
   fireEvent.keyDown(rank,{key:'Enter',code:'Enter'});expect(container.querySelector('form,input[name],select[name]')).toBeNull();expect(window.location.href).toBe(url);expect(f).not.toHaveBeenCalled();expect(s).not.toHaveBeenCalled();
   fireEvent.click(screen.getByRole('button',{name:'Clear local rank'}));expect(rank).toHaveValue('');
  }finally{f.mockRestore();s.mockRestore();}
 });
});
