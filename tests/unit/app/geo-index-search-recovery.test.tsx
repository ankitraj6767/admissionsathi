import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import CityIndex from '@/app/(public)/colleges/city/page';
import StateIndex from '@/app/(public)/colleges/state/page';
import { searchDirectoryHref } from '@/lib/search-results-presentation';
vi.mock('@/db/repositories/geo.repository', () => ({
    listCities: async () => [{_id:'city',slug:'new-delhi',name:'New Delhi',stateName:'Delhi',collegeCount:1}],
    listStates: async () => [{_id:'state',slug:'delhi',name:'Delhi',region:'North',collegeCount:1}],
}));

describe('public geo search recovery route entry points', () => {
    it('renders city and state index routes used by search', async () => {
        const city = renderToStaticMarkup(await CityIndex());
        const state = renderToStaticMarkup(await StateIndex());
        expect(searchDirectoryHref('city','')).toBe('/colleges/city');
        expect(searchDirectoryHref('state','')).toBe('/colleges/state');
        expect(city).toContain('Colleges by city');
        expect(city).toContain('/colleges/city/new-delhi');
        expect(state).toContain('Colleges by state');
        expect(state).toContain('/colleges/state/delhi');
    });
});
