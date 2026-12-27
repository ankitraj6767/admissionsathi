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
