// @vitest-environment jsdom
import {render,screen,within,fireEvent} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/chhattisgarh-medical-historical-ranks/page';
describe('Chhattisgarh official state-rank source route',()=>{
 it('renders all exact default scope, separate State Rank and NEET scores, local confirmed comparison',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));
  expect(screen.getByText(/State Rank is not All India Rank/)).toBeInTheDocument();
  const list=screen.getByRole('list',{name:'Chhattisgarh NEET UG Round 1 historical state rank records'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(21);
  const row=within(list).getAllByRole('listitem').find(el=>el.textContent?.includes('Pt. Jawahar Lal Nehru Memorial Medical College, Raipur C.G.'))!;
  expect(within(row).getByText('4')).toBeInTheDocument();expect(within(row).getByText('64')).toBeInTheDocument();
  expect(within(row).getByText('625')).toBeInTheDocument();expect(within(row).getByText('583')).toBeInTheDocument();
  expect(within(row).getByRole('link')).toHaveAttribute('href',expect.stringMatching(/20260825134077093\.pdf#page=1$/));
  const input=screen.getByRole('textbox',{name:'Chhattisgarh NEET UG counselling 2026 State Rank'});
  expect(input).toBeDisabled();fireEvent.click(screen.getByRole('checkbox'));fireEvent.change(input,{target:{value:'64'}});
  expect(within(row).getByText(/within published State Rank range/)).toBeInTheDocument();
  fireEvent.change(input,{target:{value:'64.1'}});expect(screen.getByRole('alert')).toBeInTheDocument();
  expect(within(row).queryByText(/within published State Rank range/)).not.toBeInTheDocument();
  fireEvent.change(input,{target:{value:'1'.repeat(65)}});expect(screen.getByRole('alert')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('checkbox'));expect(input).toBeDisabled();expect(input).toHaveValue('');
 });
 it('rejects repeated gender or no-record exact scope without an input',async()=>{
  const a=render(await Page({searchParams:Promise.resolve({gender:['Both','Female']})}));
  expect(screen.getByRole('alert')).toHaveTextContent(/unrecognised or repeated/i);expect(screen.queryByRole('textbox')).not.toBeInTheDocument();a.unmount();
  render(await Page({searchParams:Promise.resolve({course:'BDS',quota:'Jain Minority Quota',category:'UR',subcategory:'NO',gender:'Female'})}));
  expect(screen.getByRole('status')).toHaveTextContent('No published record');expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
 });
 it('retains Jain Minority quota distinct single BDS record',async()=>{
  render(await Page({searchParams:Promise.resolve({course:'BDS',quota:'Jain Minority Quota',category:'UR',subcategory:'NO',gender:'Both'})}));
  const list=screen.getByRole('list',{name:'Chhattisgarh NEET UG Round 1 historical state rank records'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(1);expect(within(list).getByText('6,576')).toBeInTheDocument();
  expect(within(list).getByText('8,973')).toBeInTheDocument();expect(within(list).getByText('213')).toBeInTheDocument();
 });
});
