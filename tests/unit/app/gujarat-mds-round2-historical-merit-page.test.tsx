// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/gujarat-mds-round2-historical-merit/page';
describe('Gujarat MDS R2 route',()=>{
 it('shows exact default scope, literal merit and no applicant input',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));
  const list=within(screen.getByRole('list',{name:'Reconciled historical merit records'}));
  expect(list.getAllByRole('listitem')).toHaveLength(18);
  expect(list.getByText('0.5')).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('18 reconciled merit values');
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.getByText('No conversion marker is printed for this scope.')).toBeInTheDocument();
 });
 it('shows exact ordinary merit and no nonexistent marker',async()=>{
  render(await Page({searchParams:Promise.resolve({category:'EWS'})}));
  const merit=within(screen.getByRole('list',{name:'Reconciled historical merit records'}));
  expect(merit.getByText('AMRD')).toBeInTheDocument();
  expect(merit.getByText('64')).toBeInTheDocument();
  expect(merit.getByText('53')).toBeInTheDocument();
  expect(screen.queryByRole('list',{name:'Seat-conversion source records'})).not.toBeInTheDocument();
  expect(screen.getByText('No conversion marker is printed for this scope.')).toBeInTheDocument();
 });
 it('fails closed on malformed category or repeated key',async()=>{
  const a=render(await Page({searchParams:Promise.resolve({category:'UR'})}));expect(screen.getByRole('alert')).toHaveTextContent('Unsupported');a.unmount();
  render(await Page({searchParams:Promise.resolve({subject:['Conservative Dentistry','Orthodontics']})}));expect(screen.getByRole('alert')).toHaveTextContent('Unsupported');
 });
});
