import { useEffect, useMemo, useRef, useState } from 'react';
import AdminIcon from '../../components/admin/AdminIcon';
import { EXPORT_COLUMNS, GROUP_ORDER, ALL_KEYS, loadStoredSelection, persistSelection } from './exportColumns';

/**
 * ExportColumnsModal — the recruiter ticks which columns to include in
 * the talent-pool CSV before downloading. Selection persists for the
 * tab session (sessionStorage). onExport receives the chosen column
 * keys in canonical EXPORT_COLUMNS order (not click order), ready to
 * pass as the `columns` query param.
 *
 * Mount fresh on each open (the parent renders it only while open) so
 * the lazy initializer re-seeds from storage every time — no effect,
 * no stale state.
 *
 * @param {{
 *   open: boolean,
 *   onClose: () => void,
 *   onExport: (columnKeys: string[]) => void,
 *   exporting?: boolean,
 *   count?: number,
 *   verdictFilter?: string,
 * }} props
 */
export default function ExportColumnsModal({ open, onClose, onExport, exporting = false, count = 0, verdictFilter }) {
    // Set<string> of selected keys, seeded from the recruiter's last
    // choice so reopening starts where they left off.
    const [selected, setSelected] = useState(() => new Set(loadStoredSelection()));
    const panelRef = useRef(null);

    // Escape closes — matches AdminConfirm / AdminDrawer and the
    // expected dialog interaction. onClose is stable from the parent.
    useEffect(() => {
        const onKey = (e) => {
            if (e.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [onClose]);

    // Move focus into the dialog on open so keyboard / screen-reader
    // users land inside it (WCAG 2.4.3). The component mounts only when
    // open, so a one-shot mount effect is enough.
    useEffect(() => {
        panelRef.current?.focus();
    }, []);

    const grouped = useMemo(() => {
        const byGroup = new Map();
        for (const col of EXPORT_COLUMNS) {
            if (!byGroup.has(col.group)) byGroup.set(col.group, []);
            byGroup.get(col.group).push(col);
        }
        return GROUP_ORDER.filter((g) => byGroup.has(g)).map((g) => ({ group: g, cols: byGroup.get(g) }));
    }, []);

    if (!open) return null;

    const toggle = (key) => {
        setSelected((prev) => {
            const next = new Set(prev);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
        });
    };

    const selectAll = () => setSelected(new Set(ALL_KEYS));
    const selectNone = () => setSelected(new Set());

    const selectedCount = selected.size;
    const canExport = selectedCount > 0 && !exporting;

    const handleExport = () => {
        // Emit in canonical order so the CSV columns are predictable
        // regardless of the order the recruiter ticked them.
        const keys = ALL_KEYS.filter((k) => selected.has(k));
        if (keys.length === 0) return;
        persistSelection(keys);
        onExport(keys);
    };

    const isFiltered = verdictFilter && verdictFilter !== 'all';

    return (
        <div
            className="fixed inset-0 z-[70] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={onClose}
        >
            <div
                ref={panelRef}
                tabIndex={-1}
                className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-gray-100 overflow-hidden flex flex-col max-h-[85vh] outline-none"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="export-columns-title"
            >
                <div className="px-5 py-4 border-b border-gray-100">
                    <h2 id="export-columns-title" className="text-base font-bold text-gray-900">Export columns</h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                        Pick the columns to include for {count} {isFiltered ? `${verdictFilter} ` : ''}
                        candidate{count === 1 ? '' : 's'}.
                    </p>
                </div>

                <div className="px-5 py-2 flex items-center gap-3 border-b border-gray-100 text-xs">
                    <button type="button" onClick={selectAll} className="font-semibold text-brand-navy hover:underline">
                        Select all
                    </button>
                    <span className="text-gray-300">·</span>
                    <button type="button" onClick={selectNone} className="font-semibold text-gray-600 hover:underline">
                        Deselect all
                    </button>
                    <span className="ml-auto text-gray-500">{selectedCount} selected</span>
                </div>

                <div className="px-5 py-3 overflow-y-auto space-y-4">
                    {grouped.map(({ group, cols }) => (
                        <fieldset key={group}>
                            <legend className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1.5">{group}</legend>
                            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                                {cols.map((col) => (
                                    <label key={col.key} className="flex items-center gap-2 text-sm text-gray-800 cursor-pointer select-none">
                                        <input
                                            type="checkbox"
                                            checked={selected.has(col.key)}
                                            onChange={() => toggle(col.key)}
                                            className="rounded border-gray-300 text-brand-navy focus:ring-brand-navy/30"
                                        />
                                        {col.label}
                                    </label>
                                ))}
                            </div>
                        </fieldset>
                    ))}
                </div>

                <div className="px-5 py-4 border-t border-gray-100 flex items-center justify-end gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 text-sm font-semibold text-gray-600 hover:text-gray-900 rounded-lg transition"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={handleExport}
                        disabled={!canExport}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-brand-navy hover:bg-[#2d3a5f] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold rounded-lg transition shadow-sm"
                    >
                        <AdminIcon name="download" className="w-3.5 h-3.5" />
                        {exporting ? 'Exporting…' : `Export ${selectedCount} column${selectedCount === 1 ? '' : 's'}`}
                    </button>
                </div>
            </div>
        </div>
    );
}
