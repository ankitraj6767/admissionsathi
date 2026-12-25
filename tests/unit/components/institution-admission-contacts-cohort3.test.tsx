// @vitest-environment jsdom
import { describe,expect,it } from 'vitest';
import { render,screen } from '@testing-library/react';
import manifest from '../../../data/verified/institution-contact-evidence-3.json';
import { validateThirdInstitutionContactEvidence } from '@/lib/institution-contact-evidence-cohort3';
import { InstitutionAdmissionContacts } from '@/components/colleges/institution-admission-contacts';
const rows=validateThirdInstitutionContactEvidence(manifest).rows;
describe('source-only and general office references',()=>{
 it('links a source-only historical notice without fake office channels',()=>{
  render(<InstitutionAdmissionContacts rows={rows.filter(r=>r.sourceId==='issuer-university-ladakh')}/>);
  expect(screen.getByText('Official admissions source references')).toBeTruthy();
  expect(screen.getByText(/Direct office email and telephone not verified/)).toBeTruthy();
  expect(screen.getByRole('link',{name:/Check official admissions source/}).getAttribute('href')).toContain('dcs.uol.ac.in');
  expect(screen.queryByText('Office email')).toBeNull();expect(screen.queryByText('Office telephone')).toBeNull();
 });
 it('labels general office enquiries and supplies the published general role channel only',()=>{
  render(<InstitutionAdmissionContacts rows={rows.filter(r=>r.sourceId==='issuer-baba-ghulam-shah-badshah-university')}/>);
  expect(screen.getByText('Official institution enquiry contacts')).toBeTruthy();
  expect(screen.getByRole('link',{name:'info@bgsbu.ac.in'}).getAttribute('href')).toBe('mailto:info@bgsbu.ac.in');
  expect(screen.getByRole('link',{name:'01962241002'}).getAttribute('href')).toBe('tel:01962241002');
  expect(screen.queryByText(/response within/i)).toBeNull();
 });
});
