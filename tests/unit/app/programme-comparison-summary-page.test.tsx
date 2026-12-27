// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { ProgrammeComparisonRecord } from '@/services/programme-comparison.service';

const mocks=vi.hoisted(()=>({build:vi.fn()}));
vi.mock('@/services/programme-comparison.service',()=>({buildProgrammeComparison:mocks.build}));
vi.mock('@/components/shared/page-header',()=>({PageHeader:({title}:{title:string})=><h1>{title}</h1>}));
import Page from '@/app/(public)/compare-programmes/page';

afterEach(()=>{cleanup();vi.resetAllMocks();});

const row:ProgrammeComparisonRecord={id:'a'.repeat(24),institution:'Selected institution',collegeSlug:'selected-institution',courseSlug:'selected-course',programme:'Selected programme',level:'Undergraduate',duration:null,mode:null,programmeSource:'https://www.iitm.ac.in/',admissionsSource:null,reviewedOn:'2026-12-25',feeSnapshot:false,schedules:[]};
const other={...row,id:'b'.repeat(24),institution:'Another institution',programme:'Another programme'};
const missing='c'.repeat(24);

it('only compares available selected public programmes, without another record lookup',async()=>{
    mocks.build.mockResolvedValue({records:[other,row],missing:1,unavailable:false});
    render(await Page({searchParams:Promise.resolve({programmes:[other.id,row.id,missing].join(',')})}));
    expect(mocks.build).toHaveBeenCalledExactlyOnceWith([other.id,row.id,missing]);
    expect(screen.getByRole('status')).toHaveTextContent('1 selected records are unavailable');
    const table=screen.getByRole('table');
    expect(within(table).getAllByRole('columnheader').map(node=>node.textContent)).toEqual(['Recorded field',other.programme+other.institution,row.programme+row.institution]);
    expect(table.outerHTML).not.toContain(missing);
    expect(screen.getAllByRole('article').map(node=>node.id)).toEqual(['comparison-programme-'+other.id,'comparison-programme-'+row.id]);
});

it('preserves invalid and unavailable states without a summary or misleading comparison', async()=>{
    const {rerender}=render(await Page({searchParams:Promise.resolve({programmes:'invalid'})}));
    expect(mocks.build).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('Invalid selection');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    mocks.build.mockResolvedValue({records:[],missing:0,unavailable:true});
    rerender(await Page({searchParams:Promise.resolve({programmes:row.id})}));
    expect(screen.getByRole('status')).toHaveTextContent('Programme catalogue temporarily unavailable');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
});
