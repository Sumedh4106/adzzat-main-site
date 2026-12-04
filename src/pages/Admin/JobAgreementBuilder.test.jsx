import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import JobAgreementBuilder from './JobAgreementBuilder';
import { EMPTY_AGREEMENT_CONFIG } from './jobAgreementConfig';

describe('JobAgreementBuilder', () => {
    it('is collapsed until enabled and reports the enable toggle', () => {
        const onChange = vi.fn();
        render(<JobAgreementBuilder value={EMPTY_AGREEMENT_CONFIG} onChange={onChange} />);
        expect(screen.queryByLabelText(/document title/i)).toBeNull();
        fireEvent.click(screen.getByRole('checkbox'));
        expect(onChange).toHaveBeenCalledWith({ ...EMPTY_AGREEMENT_CONFIG, enabled: true });
    });

    it('edits title and content immutably and shows the draft error', () => {
        const onChange = vi.fn();
        const value = { enabled: true, title: '', contentMd: '' };
        render(<JobAgreementBuilder value={value} onChange={onChange} />);
        fireEvent.change(screen.getByLabelText(/document title/i), { target: { value: 'NDA' } });
        expect(onChange).toHaveBeenLastCalledWith({ ...value, title: 'NDA' });
        fireEvent.change(screen.getByLabelText(/agreement content/i), { target: { value: '# Terms' } });
        expect(onChange).toHaveBeenLastCalledWith({ ...value, contentMd: '# Terms' });
        expect(value.title).toBe('');
        expect(screen.getByText(/paste the agreement content/i)).toBeInTheDocument();
    });

    it('renders a sanitized preview on the Preview tab', () => {
        render(<JobAgreementBuilder value={{ enabled: true, title: 'NDA', contentMd: '# Terms\n\n<div class="fixed inset-0">x</div>' }} onChange={() => {}} />);
        fireEvent.click(screen.getByRole('tab', { name: /preview/i }));
        expect(screen.getByRole('heading', { name: 'Terms' })).toBeInTheDocument();
        expect(document.querySelector('.fixed.inset-0')).toBeNull();
    });
});
