// @vitest-environment jsdom
import {render,screen,within,fireEvent} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/andhra-medical-historical-ranks/page';
describe('Andhra MBBS CQ source route',()=>{
 it('renders only exact area scope, issuer warning and explicit record evidence',async()=>{
  render(await Page({searchParams:Promise.resolve({scope:'SWI-APUR',category:'OC'})}));
  expect(screen.getByText(/source expressly states it cannot be assessed for 2026–27/i)).toBeInTheDocument();
  const list=screen.getByRole('list',{name:'Published Andhra Pradesh historical college rank records'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(1);
  expect(within(list).getByText('Siddhartha Medical College, Vijayawada')).toBeInTheDocument();
  expect(within(list).getByText('23,720')).toBeInTheDocument();
  expect(within(list).getByRole('link',{name:/Rank table/})).toHaveAttribute('href','https://drntr.uhsap.in/index/notification/20260507123811617.pdf#page=1');
  expect(within(list).getByRole('link',{name:/College roster/})).toHaveAttribute('href','https://drntr.uhsap.in/index/notification/20260507123811617.pdf#page=2');
  const input=screen.getByRole('textbox',{name:'NEET UG 2025 rank'});
  expect(input).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.change(input,{target:{value:'23720'}});
  expect(within(list).getByText('Equals published last rank')).toBeInTheDocument();
  fireEvent.change(input,{target:{value:'23720.1'}});
  expect(screen.getByRole('alert')).toBeInTheDocument();
  expect(within(list).queryByText('Equals published last rank')).not.toBeInTheDocument();
  fireEvent.change(input,{target:{value:'1'.repeat(65)}});
  expect(screen.getByRole('alert')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('checkbox'));
  expect(input).toHaveValue('');expect(input).toBeDisabled();
 });
 it('fails closed with invalid filters or empty exact scope',async()=>{
  const a=render(await Page({searchParams:Promise.resolve({scope:'SWI',category:'OC'})}));
  expect(screen.getByRole('alert')).toBeInTheDocument();expect(screen.queryByRole('textbox')).not.toBeInTheDocument();a.unmount();
  render(await Page({searchParams:Promise.resolve({scope:'SWI-APUR',category:'BCC'})}));
  expect(screen.getByRole('status')).toHaveTextContent('No complete published pair');
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
 });
 it('shows all matching AU records, without a second area or pagination',async()=>{
  render(await Page({searchParams:Promise.resolve({scope:'AU',category:'OC'})}));
  const list=screen.getByRole('list',{name:'Published Andhra Pradesh historical college rank records'});
  expect(within(list).getAllByRole('listitem')).toHaveLength(20);
  expect(within(list).queryByText('Siddhartha Medical College, Vijayawada')).not.toBeInTheDocument();
 });
});
