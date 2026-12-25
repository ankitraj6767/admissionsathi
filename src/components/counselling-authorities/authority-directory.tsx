'use client';

import { useState } from 'react';
import { COUNSELLING_DISCIPLINES, type OfficialCounsellingRoute } from '@/config/counselling-authorities';
import { DEFAULT_AUTHORITY_FILTER, filterCounsellingAuthorities, reviewedCounsellingStates, type CounsellingAuthorityFilter } from '@/lib/counselling-authorities';
import { OfficialRouteCard } from './official-route-card';

const field = 'mt-1 min-h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 py-2 text-sm text-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2';

export function AuthorityDirectory({ routes }: { routes: OfficialCounsellingRoute[] }) {
    const [filter, setFilter] = useState<CounsellingAuthorityFilter>(DEFAULT_AUTHORITY_FILTER);
    const visible = filterCounsellingAuthorities(routes, filter);
    const states = reviewedCounsellingStates();
    return <div className="space-y-4">
        <section className="rounded-panel border border-line bg-white p-4 shadow-card sm:p-5" aria-labelledby="authority-filter-heading">
            <h2 id="authority-filter-heading" className="text-lg font-extrabold text-navy-900">Find an official route by programme scope</h2>
            <p className="mt-1 text-sm text-ink-soft">Filters describe published routes, not personal eligibility. This is a selected directory, not every authority or seat type in India.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <label className="min-w-0 text-sm font-bold text-navy-800">Authority scope<select className={field} value={filter.scope} onChange={event => { const scope = event.target.value as CounsellingAuthorityFilter['scope']; setFilter({ ...filter, scope, state: scope === 'national' ? 'all' : filter.state }); }}><option value="all">All authorities</option><option value="national">National / central</option><option value="state">Selected states / UTs</option></select></label>
                <label className="min-w-0 text-sm font-bold text-navy-800">State / UT<select className={field} value={filter.state} disabled={filter.scope === 'national'} onChange={event => setFilter({ ...filter, state: event.target.value, scope: event.target.value === 'all' ? filter.scope : 'state' })}><option value="all">All reviewed states</option>{states.map(state => <option key={state.slug} value={state.slug}>{state.name}</option>)}</select></label>
                <label className="min-w-0 text-sm font-bold text-navy-800">Programme area<select className={field} value={filter.discipline} onChange={event => setFilter({ ...filter, discipline: event.target.value as CounsellingAuthorityFilter['discipline'] })}><option value="all">All programme areas</option>{COUNSELLING_DISCIPLINES.map(discipline => <option key={discipline} value={discipline}>{discipline}</option>)}</select></label>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><p role="status" className="text-sm font-bold text-navy-800">{visible.length} of {routes.length} reviewed routes shown</p><button type="button" onClick={() => setFilter(DEFAULT_AUTHORITY_FILTER)} className="min-h-11 rounded-xl border border-line px-4 text-sm font-bold text-navy-800 hover:bg-navy-50">Reset filters</button></div>
        </section>
        {visible.length > 0 ? <div className="grid min-w-0 items-stretch gap-4 lg:grid-cols-2">{visible.map(route => <OfficialRouteCard key={route.id} route={route} />)}</div> : <section className="rounded-panel border border-dashed border-line bg-white p-6 text-center"><h3 className="font-extrabold text-navy-900">No reviewed route in this combination</h3><p className="mt-2 text-sm text-ink-soft">This does not mean counselling is unavailable. Check the official programme or institution notices for the designated authority.</p><button className="mt-3 min-h-11 rounded-xl bg-navy-800 px-4 text-sm font-bold text-white" type="button" onClick={() => setFilter(DEFAULT_AUTHORITY_FILTER)}>Show all reviewed routes</button></section>}
    </div>;
}
