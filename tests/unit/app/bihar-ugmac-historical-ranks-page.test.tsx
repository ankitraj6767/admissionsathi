// @vitest-environment jsdom
import {render,screen,within,fireEvent} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/bihar-ugmac-historical-ranks/page';
describe('Bihar UGMAC source route',()=>{
 it('renders exact Female ST source rows, AIR source link, and local confirmed comparison',async()=>{
  render(await Page({searchParams:Promise.resolve({course:'M.B.B.S.',seatType:'Female',category:'ST'})}));
  const list=screen.getByRole('list',{name:'Published Bihar UGMAC Round 1 historical AIR records'});
  const row=within(list).getAllByRole('listitem').find(el=>el.textContent?.includes('A.N.M.M.C. GAYA'))!;
  expect(row).toBeDefined();
  expect(within(row).getAllByText('92,320')).toHaveLength(2);
  expect(within(row).getByRole('link')).toHaveAttribute('href','https://bceceboard.bihar.gov.in/pdf_Web/UGMAC26_OCR_R1.pdf#page=1');
  const input=screen.getByRole('textbox',{name:'NEET UG 2026 AIR'});
  expect(input).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.change(input,{target:{value:'92320'}});
  expect(within(row).getByText(/within reported AIR range/)).toBeInTheDocument();
  fireEvent.change(input,{target:{value:'92320.1'}});
  expect(screen.getByRole('alert')).toBeInTheDocument();
  expect(within(row).queryByText(/within reported AIR range/)).not.toBeInTheDocument();
  fireEvent.change(input,{target:{value:'1'.repeat(65)}});
  expect(screen.getByRole('alert')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('checkbox'));
  expect(input).toHaveValue('');expect(input).toBeDisabled();
 });
 it('rejects duplicate filters and empty supported exact scope',async()=>{
  const a=render(await Page({searchParams:Promise.resolve({seatType:['General','Female']})}));
  expect(screen.getByRole('alert')).toHaveTextContent(/unrecognised or repeated/i);expect(screen.queryByRole('textbox')).not.toBeInTheDocument();a.unmount();
  render(await Page({searchParams:Promise.resolve({course:'B.D.S.',seatType:'Female',category:'NRI'})}));
  expect(screen.getByRole('status')).toHaveTextContent('No included published record');
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
 });
 it('shows the entire default exact scope with all 24 records and explicit no forecast',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));
  const list=screen.getByRole('list',{name:'Published Bihar UGMAC Round 1 historical AIR records'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(24);
  expect(screen.getByText(/not later-round evidence, current vacancies/)).toBeInTheDocument();
 });
});
