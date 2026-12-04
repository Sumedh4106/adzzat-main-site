import React, { useEffect, useRef, useState } from 'react';
import AdminIcon from './AdminIcon';
import { registerAdminConfirm, settleAdminConfirm } from './adminConfirmApi';

/**
 * AdminConfirm — the dialog behind `await adminConfirm({title, message, ...})`
 * (adminConfirmApi.js), a promise-based replacement for `window.confirm(...)`.
 *
 * Renders a single in-DOM dialog and resolves a promise with
 * true/false. Esc cancels, Enter confirms (or types into the
 * verification input when `requireText` is set).
 *
 * Mount once at the root of the app via <AdminConfirmProvider />.
 */

export function AdminConfirmProvider() {
    const [open, setOpen] = useState(false);
    const [props, setProps] = useState({});
    const [textValue, setTextValue] = useState('');
    const okRef = useRef(null);

    useEffect(
        () =>
            registerAdminConfirm({
                open: (p) => {
                    setProps(p);
                    setTextValue('');
                    setOpen(true);
                },
            }),
        []
    );

    const close = (result) => {
        settleAdminConfirm(result);
        setOpen(false);
    };

    useEffect(() => {
        if (!open) return;
        const onKey = (e) => {
            if (e.key === 'Escape') close(false);
        };
        document.addEventListener('keydown', onKey);
        const t = setTimeout(() => okRef.current?.focus(), 30);
        return () => {
            document.removeEventListener('keydown', onKey);
            clearTimeout(t);
        };
    }, [open]);

    if (!open) return null;

    const tone = props.tone || 'default';
    const toneClasses = TONE_STYLES[tone] || TONE_STYLES.default;
    const requireText = props.requireText || '';
    const requireMatch = !requireText || textValue.trim() === requireText;

    return (
        <div
            className="fixed inset-0 z-[70] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => close(false)}
        >
            <div
                className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-gray-100 overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="p-6">
                    <div className="flex items-start gap-3">
                        <div className={`shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${toneClasses.iconBg}`}>
                            <AdminIcon name={tone === 'danger' ? 'exclamation' : 'info'} className={`w-5 h-5 ${toneClasses.iconText}`} />
                        </div>
                        <div className="flex-1">
                            <h3 className="text-base font-semibold text-gray-900">{props.title || 'Are you sure?'}</h3>
                            {props.message ? <p className="text-sm text-gray-600 mt-1 whitespace-pre-line">{props.message}</p> : null}
                        </div>
                    </div>

                    {requireText ? (
                        <div className="mt-4">
                            <label className="block text-xs font-medium text-gray-600 mb-1">
                                Type <code className="bg-gray-100 px-1 rounded">{requireText}</code> to confirm
                            </label>
                            <input
                                type="text"
                                value={textValue}
                                onChange={(e) => setTextValue(e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter' && requireMatch) close(true); }}
                                autoFocus
                                className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/20 outline-none text-sm font-mono"
                            />
                        </div>
                    ) : null}
                </div>
                <div className="px-6 py-3 border-t border-gray-100 bg-gray-50 flex justify-end gap-2">
                    <button
                        onClick={() => close(false)}
                        className="px-3.5 py-2 text-sm font-semibold text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50"
                    >
                        {props.cancelLabel || 'Cancel'}
                    </button>
                    <button
                        ref={okRef}
                        onClick={() => close(true)}
                        disabled={!requireMatch}
                        className={`px-3.5 py-2 text-sm font-semibold rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed ${toneClasses.confirmBtn}`}
                    >
                        {props.confirmLabel || 'Confirm'}
                    </button>
                </div>
            </div>
        </div>
    );
}

const TONE_STYLES = {
    default: {
        iconBg: 'bg-brand-navy/10',
        iconText: 'text-brand-navy',
        confirmBtn: 'bg-brand-navy text-white hover:bg-brand-navy-light',
    },
    danger: {
        iconBg: 'bg-red-50',
        iconText: 'text-red-600',
        confirmBtn: 'bg-red-600 text-white hover:bg-red-700',
    },
    warning: {
        iconBg: 'bg-yellow-50',
        iconText: 'text-yellow-700',
        confirmBtn: 'bg-yellow-600 text-white hover:bg-yellow-700',
    },
};
