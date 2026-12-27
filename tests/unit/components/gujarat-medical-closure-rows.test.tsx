// @vitest-environment jsdom
import React from 'react';
import {render,screen,fireEvent} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {GujaratMedicalClosureRows} from '@/components/predictors/gujarat-medical-closure-rows';
import {GUJARAT_MEDICAL_DEFAULT,type GujaratMedicalRow} from '@/lib/gujarat-medical-closure-filters';
const row:GujaratMedicalRow={id:'1:1:OPEN',course:'MEDICAL',collegeName:'B. J Medical College Ahmedabad',code:'AMED',quota:'GQ',category:'OPEN',rank:4446,score:624,percentile:'99.7776',page:1,row:1};
describe('Gujarat historical local comparison',()=>{
 it('requires explicit scope confirmation and distinguishes partial-page counts',()=>{
  render(<GujaratMedicalClosureRows rows={[row]} scope={GUJARAT_MEDICAL_DEFAULT} total={25} page={1} pageCount={2}/>);
  const field=screen.getByRole('textbox',{name:'NEET UG 2026 rank'});
  expect(field).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox'));
  expect(field).not.toBeDisabled();
  fireEvent.change(field,{target:{value:'4446'}});
  expect(screen.getByText(/Equals reported last rank/)).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('1 of 1 records on this page');
  expect(screen.getByRole('status')).toHaveTextContent('Other pages are not compared here');
  expect(screen.getByRole('link')).toHaveAttribute('href','https://medadmgujarat.ncode.in/web/ug2026/Compiled_Closure_UG_202627.pdf?V=1#page=1');
  fireEvent.click(screen.getByRole('checkbox'));
  expect(field).toBeDisabled();
  expect(field).toHaveValue('');
  expect(screen.queryByText(/Equals reported last rank/)).not.toBeInTheDocument();
 });
 it('rejects invalid whole pasted ranks and never turns them into an earlier-rank match',()=>{
  render(<GujaratMedicalClosureRows rows={[row]} scope={GUJARAT_MEDICAL_DEFAULT} total={1} page={1} pageCount={1}/>);
  fireEvent.click(screen.getByRole('checkbox'));
  const field=screen.getByRole('textbox',{name:'NEET UG 2026 rank'});
  for(const value of ['4446.1','0','1'.repeat(65),'4446x']){
   fireEvent.change(field,{target:{value}});
   expect(screen.getByRole('alert')).toBeInTheDocument();
   expect(screen.queryByRole('status')).not.toBeInTheDocument();
  }
  fireEvent.change(field,{target:{value:'4445'}});
  expect(screen.getByRole('status')).toHaveTextContent('1 of 1 included exact-scope records');
  expect(screen.getByText(/Numerically earlier than reported last rank/)).toBeInTheDocument();
 });
});
