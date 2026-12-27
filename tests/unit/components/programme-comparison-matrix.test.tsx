// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {render,screen,within} from '@testing-library/react';
import { ProgrammeComparisonMatrix } from '@/components/colleges/programme-comparison-matrix';
import type { StoredProgrammeFeeSchedule } from '@/lib/programme-fee-evidence';
import type { ProgrammeComparisonRecord } from '@/services/programme-comparison.service';
const id='a'.repeat(24);
const row:ProgrammeComparisonRecord={id,institution:'Reviewed institution',collegeSlug:'reviewed-institution',courseSlug:'reviewed-course',programme:'Reviewed programme',level:'Undergraduate',duration:null,mode:null,programmeSource:'https://www.iitm.ac.in/',admissionsSource:null,reviewedOn:'2026-12-25',feeSnapshot:false,schedules:[]};
describe('programme comparison public view',()=>{
 it('shows missing fees and facts honestly and precise college programme link',()=>{
  render(<ProgrammeComparisonMatrix records={[row]}/>);
  const article=screen.getByRole('article');expect(within(article).getAllByText('Not recorded')).toHaveLength(2);
  expect(within(article).getByText(/does not mean fees are zero/)).toBeInTheDocument();
  expect(within(article).queryByRole('link',{name:'Full programme fee evidence'})).not.toBeInTheDocument();
  expect(within(article).getByRole('link',{name:/Other institution fee references/})).toHaveAttribute('href','/colleges/reviewed-institution/fees');
  expect(within(article).getByRole('link',{name:'Exact college programme record'})).toHaveAttribute('href','/colleges/reviewed-institution/courses#programme-'+id);
  expect(within(article).getByRole('link',{name:/Official programme source/})).toHaveAttribute('href','https://www.iitm.ac.in/');
  expect(within(article).getByText(/No programme-level placement/)).toBeInTheDocument();
 });
 it('shows exact fee basis, cycle, category, currency and conditions without totals, rankings or annualization',()=>{
   const schedule:StoredProgrammeFeeSchedule={evidenceId:'b'.repeat(64),evidenceHash:'c'.repeat(64),sourceId:'IR-E-U-0456',institutionName:row.institution,city:'Chennai',state:'Tamil Nadu',programmeName:row.programme,programmeSourceUrl:row.programmeSource,academicCycle:'2026-27',sourceUrl:'https://www.iitm.ac.in/fee-notice',sourceSection:'Published schedule',retrievedOn:'2026-12-25',sourceNotes:['Conditions apply'],fees:[{feeType:'Tuition component',amount:12345,currency:'INR',basis:'per_semester',applicableCategory:'Specified category only',provisional:true,waiver:'Subject to terms',refundable:false}]};
   render(<ProgrammeComparisonMatrix records={[{...row,feeSnapshot:true,schedules:[{schedule,reviewed:true}]}]}/>);
   const article=screen.getByRole('article');expect(within(article).getByText(/Academic cycle 2026-27/)).toBeInTheDocument();
   expect(within(article).getByText(/Per semester · INR · Specified category only · Provisional/)).toBeInTheDocument();
   expect(within(article).getByText(/12,345/)).toBeInTheDocument();
   expect(within(article).getByText(/Subject to terms/)).toBeInTheDocument();
   expect(within(article).getByText(/never add or annualise/)).toBeInTheDocument();
   expect(within(article).queryByText(/24,690/)).not.toBeInTheDocument();
   expect(within(article).getByText(/not a stored programme fee record/)).toBeInTheDocument();
   expect(within(article).getByText(/Contains provisional amounts subject to approval/)).toBeInTheDocument();
   expect(within(article).getByRole('link',{name:'Full programme fee evidence'})).toHaveAttribute('href','/colleges/reviewed-institution/fees#programme-fees-'+id);
 });
});

it('labels historical and provisional schedule conditions even outside the bounded line-item excerpt',()=>{
 const ordinary={feeType:'Tuition component',amount:12345,currency:'INR' as const,basis:'per_semester' as const,applicableCategory:'Published category'};
 const schedule:StoredProgrammeFeeSchedule={evidenceId:'b'.repeat(64),evidenceHash:'c'.repeat(64),sourceId:'IR-E-U-0456',institutionName:row.institution,city:'Chennai',state:'Tamil Nadu',programmeName:row.programme,programmeSourceUrl:row.programmeSource,academicCycle:'2025-26',historical:true,sourceUrl:'https://www.iitm.ac.in/fee-notice',sourceSection:'Published schedule',retrievedOn:'2026-12-25',sourceNotes:[],fees:[...Array.from({length:8},()=>ordinary),{...ordinary,feeType:'Provisional fee beyond excerpt',provisional:true}]};
 render(<ProgrammeComparisonMatrix records={[{...row,schedules:[{schedule,reviewed:false}]}]}/>);
 const article=screen.getByRole('article');
 expect(within(article).getByText(/Stored source-linked programme fee records/)).toBeInTheDocument();
 expect(within(article).getByText(/not independently matched to reviewed evidence/)).toBeInTheDocument();
 expect(within(article).getByText('Historical schedule; current fees not verified.')).toBeInTheDocument();
 expect(within(article).getByText(/Contains provisional amounts subject to approval/)).toBeInTheDocument();
 expect(within(article).queryByText(/Provisional fee beyond excerpt/)).not.toBeInTheDocument();
 expect(within(article).getByText(/First 8 published components/)).toBeInTheDocument();
});

it('compares multiple exact programme fields side by side in one semantic table, with direct detail links',()=>{
 const second:ProgrammeComparisonRecord={...row,id:'d'.repeat(24),institution:'Second institution',programme:'Second programme',duration:'2 years',mode:'Full-time',level:'Postgraduate'};
 render(<ProgrammeComparisonMatrix records={[row,second]}/>);
 const table=screen.getByRole('table');
 expect(within(table).getAllByRole('columnheader')).toHaveLength(3);
 expect(within(table).getAllByRole('rowheader')).toHaveLength(5);
 expect(within(table).getAllByText('Not recorded')).toHaveLength(2);
 expect(within(table).getByText('2 years')).toBeInTheDocument();
 expect(within(table).getByText('Full-time')).toBeInTheDocument();
 expect(within(table).getAllByText('No matching schedule')).toHaveLength(2);
 for(const item of [row,second]){
   const link=within(table).getByRole('link',{name:'View programme details for '+item.programme+' at '+item.institution});
   const href='#comparison-programme-'+item.id;
   expect(link).toHaveAttribute('href',href);
   expect(document.getElementById(href.slice(1))).toHaveAttribute('tabindex','-1');
 }
 expect(screen.getByText(/missing fee schedule is not a zero fee/)).toBeInTheDocument();
});

it('distinguishes historical cycle, snapshot and independently-unmatched fee evidence in overview',()=>{
 const schedule:StoredProgrammeFeeSchedule={evidenceId:'b'.repeat(64),evidenceHash:'c'.repeat(64),sourceId:'IR-E-U-0456',institutionName:row.institution,city:'Chennai',state:'Tamil Nadu',programmeName:row.programme,programmeSourceUrl:row.programmeSource,academicCycle:'2025-26',historical:true,sourceUrl:'https://www.iitm.ac.in/fee-notice',sourceSection:'Published schedule',retrievedOn:'2026-12-25',sourceNotes:[],fees:[{feeType:'Tuition component',amount:12345,currency:'INR',basis:'per_semester',applicableCategory:'Specified category only'}]};
 const second:ProgrammeComparisonRecord={...row,id:'d'.repeat(24),institution:'Second institution',programme:'Second programme'};
 render(<ProgrammeComparisonMatrix records={[{...row,feeSnapshot:true,schedules:[{schedule,reviewed:true}]},{...second,schedules:[{schedule:{...schedule,academicCycle:'2026-27',historical:false},reviewed:false}]}]}/>);
 const table=screen.getByRole('table');
 expect(within(table).getByText('2025-26 (historical)')).toBeInTheDocument();
 expect(within(table).getByText('2026-27')).toBeInTheDocument();
 expect(within(table).getAllByText('1 matching schedule')).toHaveLength(2);
 expect(within(table).getByText('Reviewed source snapshot')).toBeInTheDocument();
 expect(within(table).getByText(/not independently matched/)).toBeInTheDocument();
 expect(within(table).queryByText(/12,345/)).not.toBeInTheDocument();
});

it('does not add a comparison summary to a one-programme view',()=>{
 render(<ProgrammeComparisonMatrix records={[row]}/>);
 expect(screen.queryByRole('table')).not.toBeInTheDocument();
});
