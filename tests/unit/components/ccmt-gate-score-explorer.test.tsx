// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {CcmtGateScoreExplorer} from '@/components/predictors/ccmt-gate-score-explorer';
import {ccmtGateData} from '@/lib/ccmt-gate-scores';
import {CCMT_GATE_SOURCE,packCcmtGateRows} from '@/lib/ccmt-gate-filters';
describe('CCMT historical score explorer',()=>{it('paginates and filters exact programme group/category with reliable source serial',()=>{
 render(<CcmtGateScoreExplorer packedRows={packCcmtGateRows(ccmtGateData.records)}/>);
 expect(screen.getByRole('status')).toHaveTextContent('Showing 1–25');
 fireEvent.click(screen.getByRole('button',{name:'Next'}));
 expect(screen.getByRole('status')).toHaveTextContent('Showing 26–50');
 fireEvent.change(screen.getByLabelText('Institute'),{target:{value:'National Institute of Technology Patna'}});
 fireEvent.change(screen.getByLabelText('Published programme'),{target:{value:'Cyber Security'}});
 expect(screen.getByRole('status')).toHaveTextContent('1 matching published score pair');
 const table=screen.getByRole('table');expect(within(table).getByText('508')).toBeInTheDocument();expect(within(table).getByText('500')).toBeInTheDocument();
 expect(within(table).getByRole('link',{name:/Sr.No 6104/})).toHaveAttribute('href',CCMT_GATE_SOURCE+'#ORCRGridView');
 fireEvent.change(screen.getByLabelText('Published group'),{target:{value:'Group 4'}});
 expect(screen.getByRole('status')).toHaveTextContent('0 matching published score pairs');
 fireEvent.change(screen.getByLabelText('Published round'),{target:{value:'Round 1'}});
 expect(screen.getByLabelText('Published group')).toHaveValue('G1');
 expect(screen.getByRole('status')).toHaveTextContent('Showing 1–25');
 fireEvent.change(screen.getByLabelText('Institute'),{target:{value:'National Institute of Technology Patna'}});
 fireEvent.change(screen.getByLabelText('Published programme'),{target:{value:'Cyber Security'}});
 expect(within(screen.getByRole('table')).getByText('573')).toBeInTheDocument();
 expect(within(screen.getByRole('table')).getByText('532')).toBeInTheDocument();
 expect(within(screen.getByRole('table')).getByRole('link',{name:/Sr.No 1260/})).toHaveAttribute('href',CCMT_GATE_SOURCE+'#ORCRGridView');
});});
