// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page,{metadata} from '@/app/(public)/gujarat-medical-historical-drift/page';
describe('Gujarat exact historical drift page',()=>{
 it('renders exact scope, bounded published pairs, direct official evidence and no forecast',async()=>{
  render(await Page({searchParams:Promise.resolve({})}));
  const records=screen.getByRole('list',{name:'Exact Gujarat historical rank pairs'});
  expect(within(records).getAllByRole('listitem')).toHaveLength(24);
  const amed=within(records).getAllByRole('listitem').find(el=>el.textContent?.includes('B. J Medical College Ahmedabad'))!;
  expect(amed).toBeDefined();
  expect(within(amed).getByText('4,016')).toBeInTheDocument();
  expect(within(amed).getByText('4,446')).toBeInTheDocument();
  expect(within(amed).getByText('+ 430 (later)')).toBeInTheDocument();
  expect(within(amed).getByRole('link',{name:/2025 p. 1, row 1/})).toHaveAttribute('href','https://medadmgujarat.ncode.in/web/ug2025/Compiled_Closure_UG_2025-26.pdf?V=1#page=1');
  expect(screen.getByRole('link',{name:/Next/})).toHaveAttribute('href','/gujarat-medical-historical-drift?course=MEDICAL&quota=GQ&category=OPEN&page=2');
  expect(screen.getByText(/Each rank is relative to its own exam cohort/)).toBeInTheDocument();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(metadata.robots).toMatchObject({index:false});
 });
 it('rejects repeated category or unsupported AYUSH scope without historical results',async()=>{
  const {unmount}=render(await Page({searchParams:Promise.resolve({category:['OPEN','SC']})}));
  expect(screen.getByRole('alert')).toHaveTextContent(/unrecognised or repeated/i);
  expect(screen.queryByRole('list',{name:'Exact Gujarat historical rank pairs'})).not.toBeInTheDocument();unmount();
  render(await Page({searchParams:Promise.resolve({course:'AYURVEDIC'})}));
  expect(screen.getByRole('alert')).toBeInTheDocument();
 });
});
