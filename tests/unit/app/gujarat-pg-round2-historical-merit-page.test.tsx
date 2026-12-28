// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/gujarat-pg-round2-historical-merit/page';
describe('Gujarat PG R2 route',()=>{
 it('first page bounded at 24 rows, with literal merit and PWD separate',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));
  expect(within(screen.getByRole('list',{name:'Reconciled historical merit records'})).getAllByRole('listitem')).toHaveLength(24);
  expect(screen.getByRole('status')).toHaveTextContent('53 reconciled merit values');
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.getByText(/Show all 11 PWD subrows/)).toBeInTheDocument();
 });
 it('second page has bounded source rows; exact selection remains',async()=>{
  render(await Page({searchParams:Promise.resolve({page:'2'})}));
  expect(within(screen.getByRole('list',{name:'Reconciled historical merit records'})).getAllByRole('listitem')).toHaveLength(24);
  expect(screen.getByRole('status')).toHaveTextContent('Page 2 of 3');
 });
 it('withholds visible disputed strings from ordinary rows; malformed scopes fail closed',async()=>{
  const a=render(await Page({searchParams:Promise.resolve({subject:'Community Medicine',category:'SE'})}));
  expect(screen.getByRole('status')).toHaveTextContent('2 disputed');
  expect(within(screen.getByRole('list',{name:'Reconciled historical merit records'})).queryByText('GMED')).not.toBeInTheDocument();
  expect(screen.getByText('166.5')).toBeInTheDocument();expect(screen.getByText('1166.5')).toBeInTheDocument();a.unmount();
  render(await Page({searchParams:Promise.resolve({category:'UR'})}));expect(screen.getByRole('alert')).toHaveTextContent('Unsupported');
 });
});
