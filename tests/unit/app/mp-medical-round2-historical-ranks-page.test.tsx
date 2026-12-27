// @vitest-environment jsdom
import {render,screen,within,fireEvent} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/mp-medical-round2-historical-ranks/page';
describe('MP DME revised R2 source route',()=>{
 it('renders literal source scope, ranks and scores, reporting status, local confirmation and rejection',async()=>{
  render(await Page({searchParams:Promise.resolve({course:'MBBS',instituteType:'GOVT',categoryClass:'EWS/X/OP',domicile:'YES',needToReport:'YES'})}));
  const list=screen.getByRole('list',{name:'MP DME revised second-round historical rank records'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(19);
  const row=within(list).getAllByRole('listitem').find(el=>el.textContent?.includes('ATAL BIHARI VAJPAYEE GOVERNMENT MEDICAL COLLEGE VIDISHA'))!;
  expect(within(row).getByText('32,816')).toBeInTheDocument();expect(within(row).getByText('40,661')).toBeInTheDocument();
  expect(within(row).getByText('556')).toBeInTheDocument();expect(within(row).getByText('546')).toBeInTheDocument();
  expect(within(row).getByText(/Published TOTAL ALLOTTED: 4 \(not enrolment\)/)).toBeInTheDocument();
  expect(within(row).getByRole('link')).toHaveAttribute('href',expect.stringMatching(/REPORT_42\.pdf#page=1$/));
  const input=screen.getByRole('textbox',{name:'NEET UG 2026 AI rank'});
  expect(input).toBeDisabled();fireEvent.click(screen.getByRole('checkbox'));fireEvent.change(input,{target:{value:'32816'}});
  expect(within(row).getByText(/within published AI rank range/)).toBeInTheDocument();
  fireEvent.change(input,{target:{value:'32816.1'}});expect(screen.getByRole('alert')).toBeInTheDocument();
  expect(within(row).queryByText(/within published AI rank range/)).not.toBeInTheDocument();
  fireEvent.change(input,{target:{value:'1'.repeat(65)}});expect(screen.getByRole('alert')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('checkbox'));expect(input).toBeDisabled();expect(input).toHaveValue('');
 });
 it('rejects malformed report status or empty exact scope',async()=>{
  const a=render(await Page({searchParams:Promise.resolve({needToReport:['YES','NO']})}));
  expect(screen.getByRole('alert')).toHaveTextContent(/unrecognised or repeated/i);expect(screen.queryByRole('textbox')).not.toBeInTheDocument();a.unmount();
  render(await Page({searchParams:Promise.resolve({course:'MBBS',instituteType:'GOVT',categoryClass:'NRI',domicile:'NO',needToReport:'YES'})}));
  expect(screen.getByRole('status')).toHaveTextContent('No published record');expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
 });
 it('displays all exact default rows and explicit reporting status limits',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));
  expect(within(screen.getByRole('list',{name:'MP DME revised second-round historical rank records'})).getAllByRole('listitem')).toHaveLength(20);
  expect(screen.getByText(/not proof that anyone reported or enrolled/i)).toBeInTheDocument();
 });
});
