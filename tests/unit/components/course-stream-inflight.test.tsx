// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createContext, Suspense, useContext, useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DirectoryQueryScope } from '@/components/shared/directory-query-scope';
import { CourseStreamShortcuts } from '@/components/courses/course-stream-shortcuts';
import { FilterPanel } from '@/components/shared/filter-panel';
import { SortSelect } from '@/components/shared/sort-select';

const router = vi.hoisted(()=>({push:vi.fn(), read:()=>''}));
vi.mock('next/navigation',()=>({useSearchParams:()=>new URLSearchParams(router.read()),useRouter:()=>({push:router.push})}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props}>{children}</a>}));
const Query = createContext('');
function useQueryForMock(){return useContext(Query);}
router.read=useQueryForMock;
const categories=[{label:'Engineering',value:'engineering'},{label:'Science',value:'science'}];
const groups=[{key:'level',label:'Level',type:'radio' as const,options:[{label:'Postgraduate',value:'Postgraduate'}]}];
const sorts=[{value:'default',label:'Recommended'},{value:'name-asc',label:'Name'}];
let unblock:()=>void;
let commitRoute:Dispatch<SetStateAction<string>>;
let blocked = false;
let wait:Promise<void>;
const initial='q=physics&feeMax=0&page=3';
function Gate({query}:{query:string}) {
    if(blocked&&query!==initial) throw wait;
    return <Query.Provider value={query}>
        <DirectoryQueryScope basePath="/courses">
            <CourseStreamShortcuts categories={categories} initialParams={{}}/>
            <FilterPanel groups={groups} basePath="/courses"/>
            <SortSelect options={sorts} basePath="/courses" defaultValue="default"/>
        </DirectoryQueryScope>
    </Query.Provider>;
}
function Harness(){
    const [query,setQuery]=useState(initial);
    useEffect(()=>{
        commitRoute=setQuery;
        router.push.mockImplementation((href:string)=>setQuery(href.split('?')[1]??''));
    },[]);
    return <Suspense fallback={<p>Loading</p>}><Gate query={query}/></Suspense>;
}
afterEach(cleanup);
describe('course controls under pending React navigation',()=>{
    it('composes stream→filter→sort before URL commit and returns to authoritative history after commit',async()=>{
        blocked=true;wait=new Promise(resolve=>{unblock=resolve});router.push.mockReset();
        render(<Harness/>);
        fireEvent.click(screen.getByRole('link',{name:'Engineering'}));
        await waitFor(()=>expect(screen.getByRole('link',{name:'Remove stream: Engineering'})).toBeInTheDocument());
        fireEvent.click(screen.getByRole('radio',{name:'Postgraduate'}));
        await waitFor(()=>expect(screen.getByRole('radio',{name:'Postgraduate'})).toBeChecked());
        fireEvent.change(screen.getByRole('combobox',{name:'Sort results'}),{target:{value:'name-asc'}});
        expect(router.push.mock.calls.map(row=>row[0])).toEqual([
            '/courses?q=physics&feeMax=0&category=engineering',
            '/courses?q=physics&feeMax=0&category=engineering&level=Postgraduate',
            '/courses?q=physics&feeMax=0&category=engineering&level=Postgraduate&sort=name-asc',
        ]);
        await act(async()=>{blocked=false;unblock();await wait});
        expect(screen.getByRole('combobox',{name:'Sort results'})).toHaveValue('name-asc');
        // Simulate history restoring previous real router URLs. No optimistic
        // state should survive after the suspended transition commits.
        await act(async()=>{commitRoute(initial)});
        expect(screen.getByRole('link',{name:'Engineering'})).toBeInTheDocument();
        expect(screen.getByRole('radio',{name:'Postgraduate'})).not.toBeChecked();
        expect(screen.getByRole('combobox',{name:'Sort results'})).toHaveValue('default');
        await act(async()=>{commitRoute('q=physics&feeMax=0&category=engineering&level=Postgraduate&sort=name-asc')});
        expect(screen.getByRole('link',{name:'Remove stream: Engineering'})).toBeInTheDocument();
        expect(screen.getByRole('radio',{name:'Postgraduate'})).toBeChecked();
        expect(screen.getByRole('combobox',{name:'Sort results'})).toHaveValue('name-asc');
    });
});
