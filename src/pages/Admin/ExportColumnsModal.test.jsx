import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ExportColumnsModal from './ExportColumnsModal';
import { EXPORT_COLUMNS, EXPORT_COLUMNS_STORAGE_KEY } from './exportColumns';

function open(props = {}) {
    const onExport = vi.fn();
    const onClose = vi.fn();
    render(<ExportColumnsModal open onClose={onClose} onExport={onExport} count={12} {...props} />);
    return { onExport, onClose };
}

beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
});

describe('ExportColumnsModal', () => {
    it('renders nothing when closed', () => {
        const { container } = render(<ExportColumnsModal open={false} onClose={() => {}} onExport={() => {}} count={3} />);
        expect(container).toBeEmptyDOMElement();
    });

    it('lists every exportable column as a checkbox, all checked by default', () => {
        open();
        for (const col of EXPORT_COLUMNS) {
            const cb = screen.getByRole('checkbox', { name: new RegExp(col.label, 'i') });
            expect(cb).toBeChecked();
        }
    });

    it('exports the selected keys in canonical order, excluding unchecked ones', () => {
        const { onExport } = open();
        // Uncheck Email.
        fireEvent.click(screen.getByRole('checkbox', { name: /email/i }));
        fireEvent.click(screen.getByRole('button', { name: /export/i }));

        expect(onExport).toHaveBeenCalledTimes(1);
        const keys = onExport.mock.calls[0][0];
        expect(keys).not.toContain('email');
        // Order must follow EXPORT_COLUMNS, not click order.
        const canonical = EXPORT_COLUMNS.map((c) => c.key).filter((k) => k !== 'email');
        expect(keys).toEqual(canonical);
    });

    it('supports select-none then picking a single column', () => {
        const { onExport } = open();
        fireEvent.click(screen.getByRole('button', { name: /deselect all/i }));
        fireEvent.click(screen.getByRole('checkbox', { name: /^city$/i }));
        fireEvent.click(screen.getByRole('button', { name: /export/i }));
        expect(onExport).toHaveBeenCalledWith(['city']);
    });

    it('disables Export when no columns are selected', () => {
        open();
        fireEvent.click(screen.getByRole('button', { name: /deselect all/i }));
        expect(screen.getByRole('button', { name: /export/i })).toBeDisabled();
    });

    it('persists the selection to sessionStorage and restores it on reopen', () => {
        const onExport = vi.fn();
        const first = render(<ExportColumnsModal open onClose={() => {}} onExport={onExport} count={5} />);
        fireEvent.click(screen.getByRole('checkbox', { name: /github/i }));
        fireEvent.click(screen.getByRole('button', { name: /export/i }));

        const stored = JSON.parse(sessionStorage.getItem(EXPORT_COLUMNS_STORAGE_KEY));
        expect(stored).not.toContain('githubUrl');

        // Remount — the previously stored selection should drive the checkboxes.
        first.unmount();
        render(<ExportColumnsModal open onClose={() => {}} onExport={onExport} count={5} />);
        expect(screen.getByRole('checkbox', { name: /github/i })).not.toBeChecked();
    });

    it('calls onClose from the Cancel button', () => {
        const { onClose } = open();
        fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
        expect(onClose).toHaveBeenCalled();
    });

    it('closes on Escape', () => {
        const { onClose } = open();
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(onClose).toHaveBeenCalled();
    });

    it('closes on backdrop click', () => {
        const { onClose } = open();
        // The dialog panel stops propagation; the backdrop is the parent.
        fireEvent.click(screen.getByRole('dialog').parentElement);
        expect(onClose).toHaveBeenCalled();
    });

    it('moves focus into the dialog on open', () => {
        open();
        expect(screen.getByRole('dialog')).toHaveFocus();
    });

    it('disables Export and shows progress text while exporting', () => {
        const onExport = vi.fn();
        render(<ExportColumnsModal open onClose={() => {}} onExport={onExport} exporting count={3} />);
        const btn = screen.getByRole('button', { name: /exporting/i });
        expect(btn).toBeDisabled();
        fireEvent.click(btn);
        expect(onExport).not.toHaveBeenCalled();
    });
});
