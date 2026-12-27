// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ preview: vi.fn(), commit: vi.fn(), state: vi.fn(), refresh: vi.fn() }));
vi.mock('@/actions/admin/cutoff.actions', () => ({
    validateCutoffImportAction: mocks.preview, importCutoffDatasetAction: mocks.commit,
    datasetStateAction: mocks.state, deleteDatasetAction: vi.fn(),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));
import { CutoffImport } from '@/components/admin/cutoff-import';
beforeEach(() => {
    vi.resetAllMocks();
    mocks.preview.mockResolvedValue({ ok: true, data: { totalRows: 1, validRows: 1, invalidRows: 0, issues: [], sample: [], unmatchedColleges: [] } });
});
describe('cutoff review controls', () => {
    it('requires a fresh preview when column mapping or input changes', async () => {
        render(<CutoffImport predictors={[{ label: 'Fixture', value: 'predictor' }]} datasets={[]} />);
        const file = new File([''], 'fixture.csv', { type: 'text/csv' });
        Object.defineProperty(file, 'text', { value: async () => 'collegeName,branchName,category,closingRank\nCollege,B.Tech,General,100' });
        fireEvent.change(screen.getByLabelText('CSV file'), { target: { files: [file] } });
        await screen.findByRole('button', { name: 'Validate rows' });
        fireEvent.click(screen.getByRole('button', { name: 'Validate rows' }));
        expect(await screen.findByRole('button', { name: /Import 1 rows/ })).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('closingRank'), { target: { value: '' } });
        await waitFor(() => expect(screen.queryByRole('button', { name: /Import 1 rows/ })).not.toBeInTheDocument());
        expect(mocks.commit).not.toHaveBeenCalled();
    });
    it('shows Publish only for a completed nonempty version; drafts and zero-row versions not ready', () => {
        const common = { predictorName: 'Fixture', version: 1, year: 2025, validRowCount: 0, invalidRowCount: 0, rowCount: 0, createdAt: '2025-01-01' };
        render(<CutoffImport predictors={[]} datasets={[
            { ...common, id: 'draft', name: 'Draft', state: 'draft', validRowCount: 1, rowCount: 1 },
            { ...common, id: 'zero', name: 'Zero', state: 'validated' },
            { ...common, id: 'ready', name: 'Ready', state: 'validated', validRowCount: 1, rowCount: 2, invalidRowCount: 1 },
        ]} />);
        expect(screen.getAllByText('Not ready')).toHaveLength(2);
        expect(screen.getAllByRole('button', { name: 'Publish' })).toHaveLength(1);
    });
    it('rejects duplicate headers before any preview and clears previous validated import', async () => {
        render(<CutoffImport predictors={[{ label: 'Fixture', value:'predictor' }]} datasets={[]} />);
        const upload = (content: string) => {
            const file = new File([''], 'fixture.csv', { type:'text/csv' });
            Object.defineProperty(file,'text',{value:async()=>content});
            fireEvent.change(screen.getByLabelText('CSV file'),{target:{files:[file]}});
        };
        upload('collegeName,branchName,category,closingRank\nCollege,B.Tech,General,100');
        fireEvent.click(await screen.findByRole('button',{name:'Validate rows'}));
        await screen.findByRole('button',{name:/Import 1 rows/});
        upload('collegeName,branchName,category,closingRank,closingRank\nCollege,B.Tech,General,10,900');
        await waitFor(()=>expect(screen.getByRole('alert')).toHaveTextContent('Duplicate column headers'));
        expect(screen.queryByRole('button',{name:'Validate rows'})).not.toBeInTheDocument();
        expect(screen.queryByRole('button',{name:/Import 1 rows/})).not.toBeInTheDocument();
        expect(mocks.preview).toHaveBeenCalledOnce();expect(mocks.commit).not.toHaveBeenCalled();
    });
    it('preserves multiline valid cell values in exact preview payload and does not guess ambiguous header mapping',async()=>{
        render(<CutoffImport predictors={[{label:'Fixture',value:'predictor'}]} datasets={[]}/>);
        const file=new File([''],'fixture.csv',{type:'text/csv'});
        Object.defineProperty(file,'text',{value:async()=> 'collegeName,branchName,category,Closing Rank,closing_rank\r\n"College, Campus","B.Tech\r\nSpecial",General,10,900'});
        fireEvent.change(screen.getByLabelText('CSV file'),{target:{files:[file]}});
        const validate=await screen.findByRole('button',{name:'Validate rows'});
        const rank=screen.getByLabelText('closingRank');
        expect(rank).toHaveValue('');
        fireEvent.change(rank,{target:{value:'Closing Rank'}});
        fireEvent.click(validate);
        await waitFor(()=>expect(mocks.preview).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
            columnMapping:expect.objectContaining({closingRank:'Closing Rank'}),
            rows:[{collegeName:'College, Campus',branchName:'B.Tech\r\nSpecial',category:'General','Closing Rank':'10',closing_rank:'900'}],
        })));
    });
});
