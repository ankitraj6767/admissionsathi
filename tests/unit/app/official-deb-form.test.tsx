// @vitest-environment jsdom
import type {ComponentProps} from 'react';
import {fireEvent,render,screen,within} from '@testing-library/react';
import {describe,expect,it,vi} from 'vitest';
import Page from '@/app/(public)/official-online-distance-programmes/page';
import {parseUgcDebFilters,searchUgcDebProgrammes,UGC_DEB_ROUTE} from '@/lib/official-ugc-deb-programmes';
vi.mock('next/form',()=>({default:({prefetch,...props}:ComponentProps<'form'>&{prefetch?:boolean|null})=><form {...props} data-next-prefetch={String(prefetch)}/> }));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href}>{children}</a>}));
vi.mock('@/components/shared/page-header',()=>({PageHeader:({title}:{title:string})=><h1>{title}</h1>}));
vi.mock('@/lib/seo/json-ld',()=>({JsonLd:()=>null,buildBreadcrumbJsonLd:()=>({})}));
const form=()=>screen.getByRole('search',{name:'Search official programme listings'}) as HTMLFormElement;
const renderPage=(params:Record<string,string>)=>Page({searchParams:Promise.resolve(params)});
function expectResult(params:Record<string,string>){const r=searchUgcDebProgrammes(parseUgcDebFilters(params));expect(screen.getByRole('status')).toHaveTextContent(`Showing ${r.first.toLocaleString('en-IN')}–${r.last.toLocaleString('en-IN')} of ${r.total.toLocaleString('en-IN')} matching source listings.`)}
describe('official DEB source form',()=>{
 it('uses progressive GET with no speculative query prefetch and unchanged exact server counts',async()=>{
  render(await renderPage({q:'English',mode:'online'}));const f=form();expect(f.method).toBe('get');expect(f).toHaveAttribute('action',UGC_DEB_ROUTE);expect(f).toHaveAttribute('data-next-prefetch','false');expect(Object.fromEntries(new FormData(f))).toEqual({q:'English',state:'',mode:'online',level:''});expect(f.querySelector('[name=page]')).toBeNull();expectResult({q:'English',mode:'online'});
 });
 it('resets every normalized control and restores exact prior filters',async()=>{
  const initial={q:'English',mode:'online',level:'ug'};const {rerender}=render(await renderPage(initial));const f=form();fireEvent.change(within(f).getByLabelText('Programme or institution'),{target:{value:'unsaved input'}});const next={q:'English',mode:'odl',level:'pg'};rerender(await renderPage(next));const nextForm=form();expect(nextForm).not.toBe(f);expect(Object.fromEntries(new FormData(nextForm))).toEqual({q:'English',state:'',mode:'odl',level:'pg'});expectResult(next);
  rerender(await renderPage({}));const clear=form();expect(clear).not.toBe(nextForm);expect(Object.fromEntries(new FormData(clear))).toEqual({q:'',state:'',mode:'',level:''});expectResult({});
  rerender(await renderPage(initial));expect(Object.fromEntries(new FormData(form()))).toEqual({q:'English',state:'',mode:'online',level:'ug'});expectResult(initial);
 });
});
