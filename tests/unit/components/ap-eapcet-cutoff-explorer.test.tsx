// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {ApEapcetCutoffExplorer} from '@/components/predictors/ap-eapcet-cutoff-explorer';
import {apEapcetData,packApEapcetRows,publicApEapcetInstitutions,AP_EAPCET_SOURCE} from '@/lib/ap-eapcet-cutoffs';
describe('AP EAPCET explorer',()=>{it('filters source cells, preserves exact workbook address and absent cells',()=>{
    render(<ApEapcetCutoffExplorer packedRows={packApEapcetRows(apEapcetData.records)} institutions={publicApEapcetInstitutions(apEapcetData.institutions)}/>);
    expect(screen.getByRole('status')).toHaveTextContent('Showing 1–25');
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(26);
    fireEvent.click(screen.getByRole('button',{name:'Next'}));
    expect(screen.getByRole('status')).toHaveTextContent('Showing 26');

    fireEvent.change(screen.getByLabelText('College code'),{target:{value:'AUCE'}});
    fireEvent.change(screen.getByLabelText('Published branch code'),{target:{value:'CSE'}});
    expect(screen.getByRole('status')).toHaveTextContent('1 matching published rank');
    const table=screen.getByRole('table');expect(within(table).getByText('2524')).toBeInTheDocument();
    expect(within(table).getByRole('link',{name:/Official XLS · cell M647/})).toHaveAttribute('href',AP_EAPCET_SOURCE);
    fireEvent.change(screen.getByLabelText('Published category column'),{target:{value:'OC_GIRLS'}});
    expect(within(table).getByText('2544')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Admission region (A_REG)'),{target:{value:'SVU'}});
    expect(screen.getByRole('status')).toHaveTextContent('0 matching published ranks');
});});
