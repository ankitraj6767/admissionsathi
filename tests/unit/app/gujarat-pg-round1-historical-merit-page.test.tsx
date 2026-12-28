// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/gujarat-pg-round1-historical-merit/page';
describe('Gujarat PG R1 route',()=>{
 it('first page bounded at 24 rows, with literal merit and PWD separate',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));
  expect(within(screen.getByRole('list',{name:'Reconciled historical merit records'})).getAllByRole('listitem')).toHaveLength(24);
  expect(screen.getByRole('status')).toHaveTextContent('47 reconciled merit values');
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.getByText(/Show all 10 PWD subrows/)).toBeInTheDocument();
 });
 it('second page has remaining source rows; exact selection remains',async()=>{
  render(await Page({searchParams:Promise.resolve({page:'2'})}));
  expect(within(screen.getByRole('list',{name:'Reconciled historical merit records'})).getAllByRole('listitem')).toHaveLength(23);
  expect(screen.getByRole('status')).toHaveTextContent('Page 2 of 2');
 });
 it('withholds visible disputed strings from ordinary rows; malformed scopes fail closed',async()=>{
  const a=render(await Page({searchParams:Promise.resolve({subject:'Community Medicine',category:'EWS'})}));
  expect(screen.getByRole('status')).toHaveTextContent('1 disputed');
  expect(within(screen.getByRole('list',{name:'Reconciled historical merit records'})).queryByText('ANAMED')).not.toBeInTheDocument();
  expect(screen.getByText('091.5')).toBeInTheDocument();expect(screen.getByText('1091.5')).toBeInTheDocument();a.unmount();
  render(await Page({searchParams:Promise.resolve({category:'UR'})}));expect(screen.getByRole('alert')).toHaveTextContent('Unsupported');
 });
});
