// @vitest-environment jsdom
import {fireEvent,render,screen,within} from '@testing-library/react';
import {describe,expect,it} from 'vitest';
import {MaharashtraCapCutoffExplorer} from '@/components/predictors/maharashtra-cap-cutoff-explorer';
import {capData} from '@/lib/maharashtra-cap-cutoffs';

describe('Maharashtra CAP cutoff reference',()=>{
 it('defaults to one exact seat code and provides source PDF links, no rank entry',()=>{
  render(<MaharashtraCapCutoffExplorer rows={capData.rows}/>);
  expect(screen.getByRole('status')).toHaveTextContent('6 matching cutoff cells');
  expect(screen.getByLabelText('Exact seat code')).toHaveValue('GOPENS');
  expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
  const table=within(screen.getByRole('table'));
  expect(table.getByText('99.9923062')).toBeInTheDocument();
  expect(table.getByRole('link',{name:/Cutoff PDF, p. 258.*Computer Engineering/})).toHaveAttribute('href',capData.rows.find(r=>r.choiceCode==='0301224510')?.sourceUrl);
 });
 it('honest limited-pool empty state, exact filter and reset',()=>{
  render(<MaharashtraCapCutoffExplorer rows={capData.rows}/>);
  fireEvent.change(screen.getByLabelText('Institute'),{target:{value:'16006'}});
  expect(screen.getByRole('status')).toHaveTextContent('2 matching cutoff cells');
  fireEvent.change(screen.getByLabelText('Programme and choice code'),{target:{value:'1600624210'}});
  expect(screen.getByRole('status')).toHaveTextContent('1 matching cutoff cell');
  fireEvent.change(screen.getByLabelText('Exact seat code'),{target:{value:'EWS'}});
  expect(screen.getByRole('status')).toHaveTextContent('0 matching cutoff cells');
  expect(screen.getByText(/Absence here is not evidence/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Reset filters'}));
  expect(screen.getByRole('status')).toHaveTextContent('6 matching cutoff cells');
 });
});
