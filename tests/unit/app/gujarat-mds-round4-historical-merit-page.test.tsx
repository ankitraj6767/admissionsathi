// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/gujarat-mds-round4-historical-merit/page';
describe('Gujarat MDS R4 route',()=>{
 it('shows exact default scope, literal merit and no applicant input',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));
  const list=within(screen.getByRole('list',{name:'Reconciled historical merit records'}));
  expect(list.getAllByRole('listitem')).toHaveLength(19);
  expect(list.getByText('0.5')).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('19 reconciled merit values');
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.getByText('No conversion marker is printed for this scope.')).toBeInTheDocument();
 });
 it('shows 99999 only in separate marker records, never as ordinary merit',async()=>{
  render(await Page({searchParams:Promise.resolve({category:'EWS'})}));
  const merit=within(screen.getByRole('list',{name:'Reconciled historical merit records'}));
  const markers=within(screen.getByRole('list',{name:'Seat-conversion source records'}));
  expect(merit.queryByText('AMRD')).not.toBeInTheDocument();
  expect(merit.getByText('53')).toBeInTheDocument();
  expect(markers.getByText('AMRD')).toBeInTheDocument();
  expect(markers.getByText('99999 · Seat conversion')).toBeInTheDocument();
 });
 it('fails closed on malformed category or repeated key',async()=>{
  const a=render(await Page({searchParams:Promise.resolve({category:'UR'})}));expect(screen.getByRole('alert')).toHaveTextContent('Unsupported');a.unmount();
  render(await Page({searchParams:Promise.resolve({subject:['Conservative Dentistry','Orthodontics']})}));expect(screen.getByRole('alert')).toHaveTextContent('Unsupported');
 });
});
