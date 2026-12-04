import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import AgreementStep from './AgreementStep';

const agreement = { title: 'Mutual NDA', contentMd: '# Confidentiality\n\nKeep it **secret**.\n\n<script>alert(1)</script><img src=x onerror="alert(1)">' };

function renderStep(props = {}) {
    const onContinue = vi.fn();
    const onBack = vi.fn();
    render(
        <AgreementStep
            agreement={agreement}
            defaultName="Ada Lovelace"
            initialSignature={null}
            submitting={false}
            onContinue={onContinue}
            onBack={onBack}
            {...props}
        />,
    );
    return { onContinue, onBack };
}

describe('AgreementStep', () => {
    it('renders the title and sanitized markdown', () => {
        renderStep();
        expect(screen.getByRole('heading', { name: 'Mutual NDA' })).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Confidentiality' })).toBeInTheDocument();
        expect(screen.getByText('secret').tagName).toBe('STRONG');
        expect(document.querySelector('script')).toBeNull();
        expect(document.querySelector('img[onerror]')).toBeNull();
    });

    it('prefills the signature name and requires the consent checkbox', () => {
        const { onContinue } = renderStep();
        const nameInput = screen.getByPlaceholderText(/your full name/i);
        expect(nameInput).toHaveValue('Ada Lovelace');

        fireEvent.click(screen.getByRole('button', { name: /agree and continue/i }));
        expect(onContinue).not.toHaveBeenCalled();
        expect(screen.getByText(/confirm that you have read/i)).toBeInTheDocument();
    });

    it('requires a signature name', () => {
        const { onContinue } = renderStep({ defaultName: '' });
        fireEvent.click(screen.getByRole('checkbox'));
        fireEvent.click(screen.getByRole('button', { name: /agree and continue/i }));
        expect(onContinue).not.toHaveBeenCalled();
        expect(screen.getByText(/full name is required/i)).toBeInTheDocument();
    });

    it('hands back the trimmed name and an ISO date on continue', () => {
        const { onContinue } = renderStep();
        fireEvent.change(screen.getByPlaceholderText(/your full name/i), { target: { value: '  Ada L.  ' } });
        fireEvent.click(screen.getByRole('checkbox'));
        fireEvent.click(screen.getByRole('button', { name: /agree and continue/i }));
        expect(onContinue).toHaveBeenCalledTimes(1);
        const sig = onContinue.mock.calls[0][0];
        expect(sig.signatureName).toBe('Ada L.');
        expect(sig.signatureDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it('restores a previous signature and calls onBack', () => {
        const { onBack } = renderStep({ initialSignature: { signatureName: 'Prev Name', signatureDate: '2026-01-01' } });
        expect(screen.getByPlaceholderText(/your full name/i)).toHaveValue('Prev Name');
        expect(screen.getByRole('checkbox')).toBeChecked();
        fireEvent.click(screen.getByRole('button', { name: /back/i }));
        expect(onBack).toHaveBeenCalled();
    });
});
