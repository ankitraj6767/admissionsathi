// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect,vi} from 'vitest';
import Page from '@/app/(public)/jee-advanced-category-rank-evidence/page';

describe('JEE category evidence local inspection',()=>{
 it('shows separate heldout denominators, no pooled confidence, and no initial score result',()=>{
  render(<Page/>);
  expect(screen.getByText('36/36 evaluated anchors inside')).toBeInTheDocument();
  expect(screen.getByText('70/70 evaluated anchors inside')).toBeInTheDocument();
  expect(screen.getByText('48/48 evaluated anchors inside')).toBeInTheDocument();
  expect(screen.getByText('16/16 evaluated anchors inside')).toBeInTheDocument();
  expect(screen.queryByText('Frozen historical interval from prior editions')).not.toBeInTheDocument();
 });
 it('requires eligibility confirmation afresh for each changed score and exact scope',()=>{
  const {container}=render(<Page/>);
  const list=screen.getByLabelText('Exact published rank list');
  const marks=screen.getByLabelText('Aggregate marks (0–360)');
  const check=screen.getByRole('checkbox');
  fireEvent.change(list,{target:{value:'GEN-EWS'}});fireEvent.change(marks,{target:{value:'150'}});
  expect(screen.queryByText('Frozen historical interval from prior editions')).not.toBeInTheDocument();
  fireEvent.click(check);
  expect(screen.getByText('Frozen historical interval from prior editions')).toBeInTheDocument();
  expect(screen.getByRole('heading',{name:'Historical brackets by edition · GEN-EWS'})).toBeInTheDocument();
  fireEvent.change(marks,{target:{value:'1500'}});expect(check).not.toBeChecked();expect(check).toBeDisabled();
  fireEvent.change(marks,{target:{value:'100'}});fireEvent.click(check);
  fireEvent.change(list,{target:{value:'CRL-PwD'}});expect(check).not.toBeChecked();
  fireEvent.click(check);
  expect(screen.getByText('CRL-PwD has only sparse historical anchors; no cross-year model.')).toBeInTheDocument();
  const section=screen.getByRole('region',{name:'Historical brackets by edition · CRL-PwD'});
  expect(within(section).getAllByRole('listitem')).toHaveLength(3);
  expect(container.querySelector('form')).toBeNull();
  expect(container.querySelector('input[name],select[name]')).toBeNull();
 });
 it('score and rank-list interactions do not submit via URL, fetch or storage',()=>{
  const fetchSpy=vi.spyOn(globalThis,'fetch'),setItem=vi.spyOn(Storage.prototype,'setItem');
  try{
   render(<Page/>);
   const old=window.location.href;
   fireEvent.change(screen.getByLabelText('Exact published rank list'),{target:{value:'ST'}});
   const input=screen.getByLabelText('Aggregate marks (0–360)');
   fireEvent.change(input,{target:{value:'90'}});fireEvent.click(screen.getByRole('checkbox'));
   fireEvent.keyDown(input,{key:'Enter',code:'Enter'});
   expect(window.location.href).toBe(old);expect(fetchSpy).not.toHaveBeenCalled();expect(setItem).not.toHaveBeenCalled();
  }finally{fetchSpy.mockRestore();setItem.mockRestore();}
 });
});

describe('JEE exact-score source-boundary explanations',()=>{
 it('separates below published aggregate, unbounded eligible-format score and above highest anchor on actual route',()=>{
  render(<Page/>);
  const list=screen.getByLabelText('Exact published rank list');
  const marks=screen.getByLabelText('Aggregate marks (0–360)');
  const confirm=screen.getByRole('checkbox');
  fireEvent.change(list,{target:{value:'CRL-PwD'}});
  fireEvent.change(marks,{target:{value:'40'}});
  expect(screen.queryByRole('heading',{name:'Historical brackets by edition · CRL-PwD'})).toBeNull();
  fireEvent.click(confirm);
  const card=(year:number)=>screen.getByRole('heading',{name:year+' · CRL-PwD'}).closest('li')!;
  expect(within(card(2024)).getByText('Below this edition’s qualifying aggregate')).toBeInTheDocument();
  expect(within(card(2025)).getByText('No finite upper rank bound')).toBeInTheDocument();
  expect(within(card(2025)).getByText(/lowest sampled score is 41/)).toBeInTheDocument();
  expect(within(card(2025)).getByText(/aggregate minimum alone does not establish eligibility/)).toBeInTheDocument();
  expect(within(card(2026)).getByText('Below this edition’s qualifying aggregate')).toBeInTheDocument();
  expect(within(card(2025)).getByRole('link',{name:/Qualifying minima/})).toHaveAttribute('href','https://jeeadv.ac.in/reports/2025.pdf#page=17');
  fireEvent.change(marks,{target:{value:'261'}});
  expect(confirm).not.toBeChecked();expect(screen.queryByRole('heading',{name:'Historical brackets by edition · CRL-PwD'})).toBeNull();
  fireEvent.click(confirm);
  expect(within(card(2025)).getByText('Above this edition’s sampled score maximum')).toBeInTheDocument();
  expect(within(card(2025)).getByText(/highest sampled score is 260/)).toBeInTheDocument();
  fireEvent.change(marks,{target:{value:'3600'}});
  expect(confirm).toBeDisabled();expect(screen.queryByRole('heading',{name:'Historical brackets by edition · CRL-PwD'})).toBeNull();
 });
 it('shows exact common support direction yet never changes the supported formula',()=>{
  render(<Page/>);
  const list=screen.getByLabelText('Exact published rank list'),marks=screen.getByLabelText('Aggregate marks (0–360)'),confirm=screen.getByRole('checkbox');
  fireEvent.change(list,{target:{value:'GEN-EWS'}});
  fireEvent.change(marks,{target:{value:'98'}});fireEvent.click(confirm);
  expect(screen.getByText(/98 marks is below the common prior score support of 99–292 marks/)).toBeInTheDocument();
  fireEvent.change(marks,{target:{value:'293'}});fireEvent.click(confirm);
  expect(screen.getByText(/293 marks is above the common prior score support of 99–292 marks/)).toBeInTheDocument();
  fireEvent.change(marks,{target:{value:'150'}});fireEvent.click(confirm);
  expect(screen.getByText('Frozen historical interval from prior editions')).toBeInTheDocument();
  expect(screen.getByText(/At exactly 150 marks in the held-out 2026 report/)).toBeInTheDocument();
 });
});
