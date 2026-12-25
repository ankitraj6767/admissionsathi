// @vitest-environment jsdom
import { describe,expect,it } from 'vitest';
import { render,screen } from '@testing-library/react';
import manifest from '../../../data/verified/nongovernment-institution-contact-evidence-1.json';
import { validateNongovernmentInstitutionContactEvidence } from '@/lib/nongovernment-institution-contact-evidence';
import { InstitutionAdmissionContacts } from '@/components/colleges/institution-admission-contacts';
const data=validateNongovernmentInstitutionContactEvidence(manifest).rows;
describe('nongovernment admissions contact display',()=>{
 it('labels official source-only route without unverified communication channel',()=>{
   render(<InstitutionAdmissionContacts rows={data.filter(r=>r.sourceId==='issuer-private-gopal-narayan-singh-university')}/>);
   expect(screen.getByText('Official admissions source references')).toBeTruthy();
   expect(screen.getByRole('link',{name:/Check official admissions source/}).getAttribute('href')).toContain('gnsu.ac.in/Docs/Information-Bulletin-2026.pdf');
   expect(screen.queryByText('Office email')).toBeNull();expect(screen.queryByText('Office telephone')).toBeNull();
 });
 it('shows Tadong medical campus role inbox and explicit scope, not separate technical campus helpdesk',()=>{
   render(<InstitutionAdmissionContacts rows={data.filter(r=>r.sourceId==='issuer-private-sikkim-manipal-university')}/>);
   expect(screen.getByText('Tadong medical campus admission cell')).toBeTruthy();
   expect(screen.getByRole('link',{name:'admission.smims@smu.edu.in'}).getAttribute('href')).toBe('mailto:admission.smims@smu.edu.in');
   expect(screen.getByText(/not the separate Majitar/)).toBeTruthy();
 });
});
