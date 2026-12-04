import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import SearchablePicker from './SearchablePicker';

const sampleItems = [
    { id: 1, title: 'Senior Backend Engineer', company: 'Acme' },
    { id: 2, title: 'Frontend Engineer', company: 'Beta Inc' },
    { id: 3, title: 'Data Scientist', company: 'Gamma' },
    { id: 4, title: 'Backend Engineer', company: 'Delta' },
];

const defaultProps = {
    items: sampleItems,
    value: null,
    onChange: vi.fn(),
    getKey: (i) => i.id,
    getLabel: (i) => i.title,
    getSecondary: (i) => i.company,
    placeholder: 'Pick a job',
};

describe('SearchablePicker', () => {
    beforeEach(() => vi.clearAllMocks());

    it('renders with placeholder when no value selected', () => {
        render(<SearchablePicker {...defaultProps} />);
        expect(screen.getByRole('combobox')).toHaveAttribute('placeholder', 'Pick a job');
    });

    it('opens dropdown on focus and shows all items', () => {
        render(<SearchablePicker {...defaultProps} />);
        fireEvent.focus(screen.getByRole('combobox'));
        // 4 options + their secondaries
        expect(screen.getAllByRole('option')).toHaveLength(4);
    });

    it('filters items by typed substring (label + secondary)', () => {
        render(<SearchablePicker {...defaultProps} />);
        const input = screen.getByRole('combobox');
        fireEvent.focus(input);
        fireEvent.change(input, { target: { value: 'backend' } });
        const opts = screen.getAllByRole('option');
        // 'Senior Backend Engineer' + 'Backend Engineer'
        expect(opts).toHaveLength(2);
    });

    it('filters by secondary (company) text too', () => {
        render(<SearchablePicker {...defaultProps} />);
        const input = screen.getByRole('combobox');
        fireEvent.focus(input);
        fireEvent.change(input, { target: { value: 'gamma' } });
        const opts = screen.getAllByRole('option');
        expect(opts).toHaveLength(1);
        expect(opts[0]).toHaveTextContent('Data Scientist');
    });

    it('shows empty-state text when no matches', () => {
        render(<SearchablePicker {...defaultProps} emptyText="Nothing here" />);
        const input = screen.getByRole('combobox');
        fireEvent.focus(input);
        fireEvent.change(input, { target: { value: 'zzzz-no-match' } });
        expect(screen.getByText('Nothing here')).toBeInTheDocument();
    });

    it('calls onChange with the clicked item', () => {
        const onChange = vi.fn();
        render(<SearchablePicker {...defaultProps} onChange={onChange} />);
        fireEvent.focus(screen.getByRole('combobox'));
        fireEvent.mouseDown(screen.getAllByRole('option')[1]);
        expect(onChange).toHaveBeenCalledWith(sampleItems[1]);
    });

    it('keyboard arrow + enter selects active item', () => {
        const onChange = vi.fn();
        render(<SearchablePicker {...defaultProps} onChange={onChange} />);
        const input = screen.getByRole('combobox');
        fireEvent.focus(input);
        fireEvent.keyDown(input, { key: 'ArrowDown' });
        fireEvent.keyDown(input, { key: 'ArrowDown' });
        // active idx is now 2 (Data Scientist)
        fireEvent.keyDown(input, { key: 'Enter' });
        expect(onChange).toHaveBeenCalledWith(sampleItems[2]);
    });

    it('escape closes the dropdown', () => {
        render(<SearchablePicker {...defaultProps} />);
        fireEvent.focus(screen.getByRole('combobox'));
        expect(screen.getAllByRole('option')).toHaveLength(4);
        fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' });
        expect(screen.queryAllByRole('option')).toHaveLength(0);
    });

    it('renders selected value as the input display', () => {
        render(<SearchablePicker {...defaultProps} value={sampleItems[0]} />);
        expect(screen.getByRole('combobox')).toHaveValue('Senior Backend Engineer');
    });

    it('clear button calls onChange(null)', () => {
        const onChange = vi.fn();
        render(<SearchablePicker {...defaultProps} value={sampleItems[0]} onChange={onChange} />);
        fireEvent.click(screen.getByRole('button', { name: /clear/i }));
        expect(onChange).toHaveBeenCalledWith(null);
    });

    it('with onQueryChange (server-search mode), does NOT client-filter', () => {
        const onQueryChange = vi.fn();
        // Items pre-filtered by server: pretend the BE only returned 1
        const props = { ...defaultProps, items: [sampleItems[0]], onQueryChange };
        render(<SearchablePicker {...props} />);
        const input = screen.getByRole('combobox');
        fireEvent.focus(input);
        fireEvent.change(input, { target: { value: 'gamma' } });
        // Even though 'gamma' would have filtered locally to 0 items,
        // server-search keeps the items prop authoritative — 1 option.
        expect(screen.getAllByRole('option')).toHaveLength(1);
        expect(onQueryChange).toHaveBeenCalledWith('gamma');
    });

    it('shows loading state when loading prop is true', () => {
        render(<SearchablePicker {...defaultProps} loading items={[]} />);
        fireEvent.focus(screen.getByRole('combobox'));
        expect(screen.getByText('Loading…')).toBeInTheDocument();
    });

    it('aria-expanded reflects open state', () => {
        render(<SearchablePicker {...defaultProps} />);
        const input = screen.getByRole('combobox');
        expect(input).toHaveAttribute('aria-expanded', 'false');
        fireEvent.focus(input);
        expect(input).toHaveAttribute('aria-expanded', 'true');
    });

    it('clicking outside closes the dropdown', async () => {
        render(
            <div>
                <button>outside</button>
                <SearchablePicker {...defaultProps} />
            </div>,
        );
        fireEvent.focus(screen.getByRole('combobox'));
        expect(screen.getAllByRole('option')).toHaveLength(4);
        fireEvent.mouseDown(screen.getByText('outside'));
        await waitFor(() => expect(screen.queryAllByRole('option')).toHaveLength(0));
    });
});
