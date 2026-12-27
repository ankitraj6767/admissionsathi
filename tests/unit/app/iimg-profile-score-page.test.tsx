// @vitest-environment jsdom
import {render,screen,fireEvent} from '@testing-library/react';
import {describe,it,expect,vi} from 'vitest';
import Page from '@/app/(public)/iim-guwahati-profile-score/page';
function fill(){
 fireEvent.change(screen.getByLabelText('Exact Table I category and PwBD scope'),{target:{value:'GENERAL/Non-PwBD CAT Cut-off'}});
 for(const [label,value] of [['Overall CAT percentile','90'],['VARC percentile','75'],['DILR percentile','75'],['QA percentile','75'],['Class 10 official percentage','80'],['Class 12 official percentage','90'],['Bachelor’s official percentage','70'],['Work experience in CAT application (whole months)','12'],['Non-male criterion (Table 4)','yes'],['Non-engineering undergraduate criterion (Table 4)','no']])fireEvent.change(screen.getByLabelText(label),{target:{value}});
}
const confirm=()=>screen.getByRole('checkbox',{name:/Confirm these exact CAT 2026 inputs/});
describe('IIMG profile score local interface',()=>{
 it('checks Stage 0+1 and requires fresh confirmation on edited values/scope',()=>{
  render(<Page/>);
  expect(screen.queryByText('Educational Stage 2 composite · out of 1')).not.toBeInTheDocument();
  fill();
  expect(confirm()).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox',{name:/Each of my three CAT 2026 raw/}));
  fireEvent.click(screen.getByRole('checkbox',{name:/The Stage 0 degree/}));
  expect(confirm()).not.toBeDisabled();
  fireEvent.click(confirm());expect(screen.getByText('Educational Stage 2 composite · out of 1')).toBeInTheDocument();
  expect(screen.getByText('0.747703')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('QA percentile'),{target:{value:'74.99'}});
  expect(confirm()).not.toBeChecked();expect(screen.getByText(/Below published Stage 1 numerical minimums/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('QA percentile'),{target:{value:'75'}});fireEvent.click(confirm());
  fireEvent.change(screen.getByLabelText('Exact Table I category and PwBD scope'),{target:{value:'GENERAL/PwBD CAT Cut-off'}});
  expect(confirm()).not.toBeChecked();expect(confirm()).toBeDisabled();
  expect(screen.queryByText('Educational Stage 2 composite · out of 1')).not.toBeInTheDocument();
 });
 it('associates every numeric field with precise local help and a permanent correction region',()=>{
  render(<Page/>);fill();
  fireEvent.click(screen.getByRole('checkbox',{name:/Each of my three CAT 2026 raw/}));
  fireEvent.click(screen.getByRole('checkbox',{name:/The Stage 0 degree/}));fireEvent.click(confirm());
  const cases=[
   ['Overall CAT percentile','100.001','90',/0 to 100 with at most two decimal places/],
   ['VARC percentile','075','75',/0 to 100 with at most two decimal places/],
   ['DILR percentile','75%','75',/0 to 100 with at most two decimal places/],
   ['QA percentile','75.000','75',/0 to 100 with at most two decimal places/],
   ['Class 10 official percentage','80.1234567','80',/0 to 100 with at most six decimal places/],
   ['Class 12 official percentage','90%','90',/0 to 100 with at most six decimal places/],
   ['Bachelor’s official percentage','100.000001','70',/0 to 100 with at most six decimal places/],
   ['Work experience in CAT application (whole months)','12.5','12',/one to four digits.*0 is valid/],
  ] as const;
  const allIds=new Set<string>();
  for(const [label,bad,good,help] of cases){
   const field=screen.getByRole('textbox',{name:label,exact:true});
   const helpId=field.getAttribute('aria-describedby')!;
   expect(field).toHaveAccessibleDescription(help);
   expect(field).toHaveAttribute('aria-invalid','false');
   const error=document.getElementById(field.id+'-error')!;
   expect(error).toHaveAttribute('aria-live','polite');
   expect(error).toBeEmptyDOMElement();
   expect(document.getElementById(helpId)).toHaveClass('sr-only');
   allIds.add(field.id);allIds.add(helpId);allIds.add(error.id);
   field.focus();
   fireEvent.change(field,{target:{value:bad}});
   expect(field).toHaveFocus();
   expect(field).toHaveAttribute('aria-invalid','true');
   expect(field).toHaveAttribute('aria-describedby',error.id);
   expect(field).toHaveAccessibleDescription(help);
   expect(error).toHaveTextContent(help);
   expect(error).toBeVisible();
   expect(error).not.toHaveTextContent(bad);
   expect(confirm()).not.toBeChecked();
   expect(confirm()).toBeDisabled();
   expect(screen.queryByText('Educational Stage 2 composite · out of 1')).not.toBeInTheDocument();
   fireEvent.change(field,{target:{value:good}});
   expect(field).toHaveFocus();
   expect(field).toHaveAttribute('aria-invalid','false');
   expect(field).toHaveAttribute('aria-describedby',helpId);
   expect(field).toHaveAccessibleDescription(help);
   expect(document.getElementById(error.id)).toBe(error);
   expect(error).toBeEmptyDOMElement();
   expect(confirm()).not.toBeChecked();
   fireEvent.click(confirm());expect(screen.getByText('0.747703')).toBeInTheDocument();
  }
  expect(allIds.size).toBe(24);
  const overall=screen.getByRole('textbox',{name:'Overall CAT percentile'});
  fireEvent.change(overall,{target:{value:'9'.repeat(80)}});
  expect(overall).toHaveValue('Input too long');expect(overall).toHaveAttribute('aria-invalid','true');
  expect(overall).toHaveAccessibleDescription(/at most two decimal places/);
  fireEvent.click(screen.getByRole('button',{name:'Clear local inputs'}));
  expect(overall).toHaveValue('');expect(overall).toHaveAttribute('aria-invalid','false');
  expect(document.getElementById(overall.id+'-error')).toBeEmptyDOMElement();
 });
 it('no URL, named submission, network or persistence; clear resets all fields',()=>{
  const fetchSpy=vi.spyOn(globalThis,'fetch'),storeSpy=vi.spyOn(Storage.prototype,'setItem');
  try{
   const {container}=render(<Page/>);const url=window.location.href;fill();
   fireEvent.click(screen.getByRole('checkbox',{name:/Each of my three CAT 2026 raw/}));
   fireEvent.click(screen.getByRole('checkbox',{name:/The Stage 0 degree/}));fireEvent.click(confirm());
   fireEvent.keyDown(screen.getByLabelText('Overall CAT percentile'),{key:'Enter',code:'Enter'});
   expect(container.querySelector('form')).toBeNull();expect(container.querySelector('input[name],select[name]')).toBeNull();
   expect(window.location.href).toBe(url);expect(fetchSpy).not.toHaveBeenCalled();expect(storeSpy).not.toHaveBeenCalled();
   fireEvent.click(screen.getByRole('button',{name:'Clear local inputs'}));
   expect(screen.getByLabelText('Overall CAT percentile')).toHaveValue('');expect(confirm()).not.toBeChecked();
   expect(screen.queryByText('Educational Stage 2 composite · out of 1')).not.toBeInTheDocument();
  }finally{fetchSpy.mockRestore();storeSpy.mockRestore();}
 });
});
