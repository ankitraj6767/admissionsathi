// @vitest-environment jsdom
import {describe,it,expect,vi} from 'vitest';
import {render,screen,fireEvent} from '@testing-library/react';
import Page,{metadata} from '@/app/(public)/neet-ug-2025-rank-anchors/page';
describe('NEET UG 2025 strict anchor route',()=>{
 it('shows broad historical bounds and tie exclusion after browser-local input',()=>{
  render(<Page/>);
  const textbox=screen.getByRole('textbox',{name:'Marks out of 720'});
  expect(screen.queryByText(/Historical AIR bounds · 2025 release only/)).not.toBeInTheDocument();
  fireEvent.change(textbox,{target:{value:'464'}});
  expect(screen.getByText('50,001–1,49,999')).toBeInTheDocument();
  expect(screen.getByText(/equal-score anchor does not establish a unique rank/)).toBeInTheDocument();
  expect(screen.getByText(/difference of 47/)).toBeInTheDocument();
  expect(screen.getByRole('link',{name:/NTA aggregate table \(m\)/})).toHaveAttribute('href','https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2025/06/2025061472.pdf#page=16');
  expect(metadata.robots).toMatchObject({index:false});
 });
 it('separates unsupported edge marks from invalid input and rejects whole pasted values',()=>{
  render(<Page/>);
  const textbox=screen.getByRole('textbox',{name:'Marks out of 720'});
  fireEvent.change(textbox,{target:{value:'502'}});
  expect(screen.getByText(/No two-sided historical bounds for this score/)).toBeInTheDocument();
  expect(screen.getByText(/one matching mark is not enough to resolve a tie/)).toBeInTheDocument();
  expect(screen.queryByText(/Historical AIR bounds · 2025 release only/)).not.toBeInTheDocument();
  for(const value of ['4640','464.0','464abc','1'.repeat(70)]){
   fireEvent.change(textbox,{target:{value}});
   expect(screen.getByText(/No numeric prefix is accepted/)).toBeInTheDocument();
   expect(screen.queryByText(/Historical AIR bounds · 2025 release only/)).not.toBeInTheDocument();
  }
 });
 it('score inspection has no URL form, named submission field, fetch or storage write',()=>{
  const fetchSpy=vi.spyOn(globalThis,'fetch');
  const setItem=vi.spyOn(Storage.prototype,'setItem');
  try{
   const {container}=render(<Page/>);
   const url=location.href,textbox=screen.getByRole('textbox',{name:'Marks out of 720'});
   expect(container.querySelector('form')).toBeNull();
   expect(textbox).not.toHaveAttribute('name');
   fireEvent.change(textbox,{target:{value:'500'}});
   fireEvent.keyDown(textbox,{key:'Enter',code:'Enter'});
   expect(screen.getByText('50,001–99,999')).toBeInTheDocument();
   expect(location.href).toBe(url);
   expect(fetchSpy).not.toHaveBeenCalled();
   expect(setItem).not.toHaveBeenCalled();
  }finally{fetchSpy.mockRestore();setItem.mockRestore();}
 });
});
