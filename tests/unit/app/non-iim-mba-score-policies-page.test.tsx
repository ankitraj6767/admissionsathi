// @vitest-environment jsdom
import {render,screen,fireEvent} from '@testing-library/react';
import {describe,it,expect,vi} from 'vitest';
import Page from '@/app/(public)/non-iim-mba-score-policies/page';
function fill(){
 for(const [name,value] of [['Exact degree route','technical'],['Class X official percentage','85'],['Class XII official percentage','75'],['Bachelor’s official percentage','80'],['Additional MTech/ME/MS/MPharma qualification (Table 2.3)','no'],['Listed professional qualification (CA, CS, CMA, CFA or FRM)','yes'],['Eligible post-graduation work experience (whole days)','730']])fireEvent.change(screen.getByLabelText(name),{target:{value}});
}
describe('Official non-IIM MBA evidence',()=>{
 it('renders all three issuer policies and no invented full composite',()=>{
  render(<Page/>);
  expect(screen.getByRole('link',{name:/Official FMS information bulletin/})).toHaveAttribute('href','https://www.fms.edu/static/programmes/MBA_2027.pdf#page=7');
  expect(screen.getByRole('link',{name:/Official PI shortlisting criteria/})).toHaveAttribute('href','https://www.som.iitb.ac.in/pi-shortlisting-criteria/');
  expect(screen.getByRole('link',{name:/Official selection process/})).toHaveAttribute('href','https://som.iitkgp.ac.in/MBA/selectionprocess.php');
  expect(screen.getByText(/The bulletin names section scores/)).toBeInTheDocument();
  expect(screen.getByText(/Stage I CAT score conversion to 20 is not published/)).toBeInTheDocument();
 });
 it('gates exact local route and clears confirmation after edits',()=>{
  render(<Page/>);const confirm=screen.getByRole('checkbox',{name:/Confirm these exact published/});expect(confirm).toBeDisabled();fill();
  expect(confirm).not.toBeDisabled();fireEvent.click(confirm);expect(screen.getByText('16.9998')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Bachelor’s official percentage'),{target:{value:'59.99'}});expect(confirm).not.toBeChecked();expect(confirm).toBeDisabled();expect(screen.getByText(/At least one percentage is outside/)).toBeInTheDocument();
 });
 it('no form, URL, storage or network; reset clears score and inputs',()=>{
  const fetch=vi.spyOn(globalThis,'fetch'),storage=vi.spyOn(Storage.prototype,'setItem');
  try{
   const {container}=render(<Page/>);const url=window.location.href;fill();
   fireEvent.click(screen.getByRole('checkbox',{name:/Confirm these exact published/}));
   fireEvent.keyDown(screen.getByLabelText('Class X official percentage'),{key:'Enter',code:'Enter'});
   expect(container.querySelector('form,input[name],select[name]')).toBeNull();expect(window.location.href).toBe(url);expect(fetch).not.toHaveBeenCalled();expect(storage).not.toHaveBeenCalled();
   fireEvent.click(screen.getByRole('button',{name:'Clear local inputs'}));expect(screen.getByLabelText('Class X official percentage')).toHaveValue('');expect(screen.queryByText('Educational AR component only')).not.toBeInTheDocument();
  }finally{fetch.mockRestore();storage.mockRestore();}
 });
});
