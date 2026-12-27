// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect,vi} from 'vitest';
import Page from '@/app/(public)/comedk-historical-cutoffs/page';
import {comedkPage} from '@/lib/comedk-historical-cutoffs';
describe('COMEDK bounded historical source page',()=>{
 it('discloses exact unmatched scopes and both issuer PDFs, at most 24 records',async()=>{
  render(await Page({searchParams:Promise.resolve({mode:'gm-movement',branch:'CS',page:'1'})}));
  expect(screen.getAllByRole('article')).toHaveLength(24);
  expect(screen.getByRole('link',{name:/Round 1 cutoff PDF/})).toHaveAttribute('href','https://comedk.org/uploads/Engineering_Round-1_Cutoff_Ranks.%20Notified_on_27.07.2026.pdf');
  expect(screen.getByText(/69 literal label disagreements/)).toBeInTheDocument();
  expect(screen.getByText(/R1 GM 136 · R4 GM 70 · R1 KKR 58 · exact GM pair 66/)).toBeInTheDocument();
  expect(screen.getByRole('link',{name:'Next page'})).toHaveAttribute('href','/comedk-historical-cutoffs?mode=gm-movement&branch=CS&page=2');
 });
 it('shows complete applied branch label separately from the draft selector, with Round 4 label disagreements explicit',async()=>{
  const {unmount}=render(await Page({searchParams:Promise.resolve({mode:'gm-r1',branch:'IC',page:'1'})}));
  const selector=screen.getByLabelText('Public branch code');
  expect(selector).toHaveValue('IC');
  expect(selector).toHaveAccessibleDescription('Applied branch (Round 1 selector label): IC · Computer Science & Engineering (IOT & Cyber Security Including Block Chain Technology)');
  fireEvent.change(selector,{target:{value:'CS'}});
  expect(selector).toHaveValue('CS');
  expect(selector).toHaveAccessibleDescription('Applied branch (Round 1 selector label): IC · Computer Science & Engineering (IOT & Cyber Security Including Block Chain Technology)');
  unmount();
  const r4=render(await Page({searchParams:Promise.resolve({mode:'gm-r4',branch:'EC',page:'1'})}));
  expect(screen.getByLabelText('Public branch code')).toHaveAccessibleDescription('Applied branch (Round 1 selector label): EC · Electronics & Communicat- ion Engineering Round 4 source label: Electronics & Communication Engineering');
  r4.unmount();
  render(await Page({searchParams:Promise.resolve({mode:'gm-r4',branch:'IC',page:'7'})}));
  expect(screen.getByLabelText('Public branch code')).not.toHaveAttribute('aria-describedby');
  expect(screen.queryByText('Applied branch (Round 1 selector label):')).not.toBeInTheDocument();
 });
 it('last page remainder and KKR distinct; invalid scope fails closed',async()=>{
  const {unmount}=render(await Page({searchParams:Promise.resolve({mode:'gm-movement',branch:'CS',page:'3'})}));
  expect(screen.getAllByRole('article')).toHaveLength(18);unmount();
  const second=render(await Page({searchParams:Promise.resolve({mode:'kkr-r1',branch:'CS',page:'1'})}));
  expect(screen.getAllByText('Round 1 cutoff rank')).toHaveLength(24);expect(screen.queryByText('Round 4 cutoff rank')).toBeNull();second.unmount();
  render(await Page({searchParams:Promise.resolve({mode:'kkr-r4',branch:'CS',page:'1'})}));
  expect(screen.getByText(/Invalid or ambiguous public source scope/)).toBeInTheDocument();expect(screen.queryAllByRole('article')).toHaveLength(0);
 });
 it('public form contains only mode branch page; local rank no submission/network/storage, edited value requires fresh confirmation',async()=>{
  const f=vi.spyOn(globalThis,'fetch'),s=vi.spyOn(Storage.prototype,'setItem');
  try{
   const {container}=render(await Page({searchParams:Promise.resolve({mode:'gm-movement',branch:'CS',page:'1'})}));
   const url=window.location.href,rank=screen.getByLabelText('Optional COMEDK UGET 2026 rank'),confirm=screen.getByRole('checkbox',{name:/Confirm this exact historical UGET rank/});
   const first=comedkPage({mode:'gm-movement',branch:'CS',page:1})!.rows[0];
   fireEvent.change(rank,{target:{value:String(first.r4!.rank)}});expect(confirm).not.toBeDisabled();fireEvent.click(confirm);
   expect(screen.getAllByText('Equal to printed cutoff rank').length).toBeGreaterThan(0);
   fireEvent.change(rank,{target:{value:'123abc'}});expect(confirm).toBeDisabled();expect(confirm).not.toBeChecked();
   fireEvent.keyDown(rank,{key:'Enter',code:'Enter'});
   const form=container.querySelector('form');expect(form).not.toBeNull();expect([...form!.querySelectorAll('[name]')].map(x=>x.getAttribute('name'))).toEqual(['mode','branch','page']);
   expect(form!.contains(rank)).toBe(false);expect(rank).not.toHaveAttribute('name');
   expect(window.location.href).toBe(url);expect(f).not.toHaveBeenCalled();expect(s).not.toHaveBeenCalled();
   fireEvent.click(screen.getByRole('button',{name:'Clear local rank'}));expect(rank).toHaveValue('');
   expect(within(screen.getAllByRole('article')[0]).getAllByText('No numerical comparison')).toHaveLength(2);
  }finally{f.mockRestore();s.mockRestore();}
 });
});
