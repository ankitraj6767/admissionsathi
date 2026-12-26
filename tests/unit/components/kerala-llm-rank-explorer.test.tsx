// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {KeralaLlmRankExplorer} from '@/components/predictors/kerala-llm-rank-explorer';
import {keralaLlmData} from '@/lib/kerala-llm-ranks';
import {KERALA_LLM_SOURCE,packKeralaLlmRows} from '@/lib/kerala-llm-filters';
describe('Kerala LL.M historical explorer',()=>{it('filters exact published programme/type/category and links the source page',()=>{
 render(<KeralaLlmRankExplorer packedRows={packKeralaLlmRows(keralaLlmData.records)}/>);
 fireEvent.change(screen.getByLabelText('College'),{target:{value:'KKL'}});
 expect(within(screen.getByRole('table')).getByText('39')).toBeInTheDocument();
 expect(within(screen.getByRole('table')).getByRole('link',{name:/p. 1, row 4/})).toHaveAttribute('href',KERALA_LLM_SOURCE+'#page=1');
 fireEvent.change(screen.getByLabelText('Published course'),{target:{value:'Commercial Law'}});
 expect(screen.getByLabelText('College')).toHaveValue('all');
 fireEvent.change(screen.getByLabelText('College'),{target:{value:'MKL'}});
 expect(within(screen.getByRole('table')).getByText('412')).toBeInTheDocument();
 fireEvent.change(screen.getByLabelText('Source type'),{target:{value:'G'}});
 expect(screen.getByLabelText('College')).toHaveValue('all');
 expect(screen.getByRole('status')).toHaveTextContent('0 matching published last ranks');
});});
