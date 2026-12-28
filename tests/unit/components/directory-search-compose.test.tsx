// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { SearchBox } from '@/components/search/search-box';

const state = vi.hoisted(() => ({
    path: '/colleges', optimisticQuery: null as string | null,
    push: vi.fn(), navigate: vi.fn(),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: state.push }) }));
vi.mock('@/components/shared/directory-query-scope', () => ({
    useDirectoryQueryScope: (path: string) => path === state.path ? {
        optimisticQuery: state.optimisticQuery, pending: state.optimisticQuery !== null,
        navigate: state.navigate,
    } : null,
}));
vi.mock('@/lib/analytics/client', () => ({ firstPartyAnalyticsEnabled: () => true, track: vi.fn() }));
beforeEach(() => {
    state.path = '/colleges'; state.optimisticQuery = null;
    state.push.mockReset(); state.navigate.mockReset();
    state.navigate.mockImplementation((params: URLSearchParams, push: (url: string) => void) => {
        push(state.path + '?' + params.toString());
    });
    window.history.replaceState({}, '', '/colleges?city=delhi&page=3');
    window.localStorage.clear();
});

it.each(['/colleges', '/courses', '/exams'])('composes exact pending facets and sort on %s, resets page', path => {
    state.path = path;
    window.history.replaceState({}, '', path + '?city=delhi&page=3');
    state.optimisticQuery = 'city=delhi&ownership=government&sort=name-asc&page=3';
    render(<SearchBox searchPath={path} />);
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'technology' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(state.navigate.mock.calls[0][0].toString()).toBe('city=delhi&ownership=government&sort=name-asc&q=technology');
    expect(state.push).toHaveBeenCalledExactlyOnceWith(path + '?city=delhi&ownership=government&sort=name-asc&q=technology');
});
it('submits via shared scope even before first pending change so subsequent sort sees keyword', () => {
    render(<SearchBox searchPath="/colleges" directoryParams={{city:'representative'}} />);
    const input=screen.getByRole('combobox');
    fireEvent.change(input,{target:{value:'technology'}});
    fireEvent.click(screen.getByRole('button',{name:'Search',exact:true}));
    expect(state.navigate.mock.calls[0][0].toString()).toBe('city=delhi&q=technology');
});
it('clears pending applied keyword even before server has committed it', () => {
    state.optimisticQuery='city=delhi&ownership=government&q=technology';
    render(<SearchBox searchPath="/colleges" />);
    fireEvent.change(screen.getByRole('combobox'),{target:{value:'technology'}});
    fireEvent.click(screen.getByRole('button',{name:'Clear search'}));
    expect(state.navigate.mock.calls[0][0].toString()).toBe('city=delhi&ownership=government');
});
it('does not reuse unrelated directory scope or change global search URL', () => {
    state.optimisticQuery='ownership=government';
    render(<SearchBox searchPath="/search" directoryParams={{type:'course'}} />);
    fireEvent.change(screen.getByRole('combobox'),{target:{value:'technology'}});
    fireEvent.keyDown(screen.getByRole('combobox'),{key:'Enter'});
    expect(state.navigate).not.toHaveBeenCalled();
    expect(state.push).toHaveBeenCalledExactlyOnceWith('/search?q=technology&type=course');
});
