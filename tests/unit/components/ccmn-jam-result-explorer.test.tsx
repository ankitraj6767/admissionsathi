// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {CcmnJamResultExplorer} from '@/components/predictors/ccmn-jam-result-explorer';
import {ccmnJamData} from '@/lib/ccmn-jam-results';
import {CCMN_JAM_SOURCE,packCcmnJamRows} from '@/lib/ccmn-jam-filters';
describe('CCMN historical closing result explorer',()=>{it('filters exact round, JAM paper and programme, and preserves separate AIR and marks',()=>{
 render(<CcmnJamResultExplorer packedRows={packCcmnJamRows(ccmnJamData.records)}/>);
 fireEvent.change(screen.getByLabelText('Published round'),{target:{value:'Round 1'}});
 expect(screen.getByRole('status')).toHaveTextContent('Showing 1–25');
 fireEvent.click(screen.getByRole('button',{name:'Next'}));
 expect(screen.getByRole('status')).toHaveTextContent('Showing 26');
 fireEvent.change(screen.getByLabelText('Institute'),{target:{value:'National Institute of Technology, Rourkela'}});
 fireEvent.change(screen.getByLabelText('Published programme'),{target:{value:'M.Sc. in Physics'}});
 expect(screen.getByRole('status')).toHaveTextContent('1 matching published closing result');
 const table=screen.getByRole('table');expect(within(table).getByText('788')).toBeInTheDocument();expect(within(table).getByText('27.67')).toBeInTheDocument();
 expect(within(table).getByRole('link',{name:/Sr.No 169/})).toHaveAttribute('href',CCMN_JAM_SOURCE+'#ORCRGridView');
 fireEvent.change(screen.getByLabelText('Published round'),{target:{value:'Round 2'}});
 expect(within(table).getByText('899')).toBeInTheDocument();
 fireEvent.change(screen.getByLabelText('JAM paper'),{target:{value:'Chemistry'}});
 expect(screen.getByRole('status')).toHaveTextContent('0 matching published closing results');
});});
