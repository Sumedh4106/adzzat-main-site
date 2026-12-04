import { useState } from 'react';
import { formatAdminDate } from '../../lib/admin';

function Field({ label, value }) {
    return (
        <div className="flex items-start gap-2">
            <span className="text-gray-500 font-medium min-w-[120px] shrink-0">{label}</span>
            <span className="text-gray-900">{String(value)}</span>
        </div>
    );
}

/**
 * Admin view of a stored signed-agreement snapshot
 * ({ title, contentMd, signatureName, signatureDate, acceptedAt, ... }).
 * The signed text is shown as plain text — exactly what was stored.
 */
export default function ApplicantAgreement({ record }) {
    const [open, setOpen] = useState(false);
    return (
        <div className="lg:col-span-2 space-y-2">
            <h4 className="font-semibold text-gray-700 text-sm">Signed Agreement</h4>
            <div className="bg-white rounded-lg border border-gray-200 p-3 space-y-2">
                <Field label="Document" value={record.title || 'Agreement'} />
                {record.signatureName && <Field label="Signed By" value={record.signatureName} />}
                {record.signatureDate && <Field label="Signed Date" value={record.signatureDate} />}
                {record.acceptedAt && <Field label="Accepted At" value={formatAdminDate(record.acceptedAt)} />}
                {record.ipAddress && <Field label="IP Address" value={record.ipAddress} />}
                <button
                    type="button"
                    onClick={() => setOpen((v) => !v)}
                    className="text-[11px] font-medium text-brand-navy hover:underline cursor-pointer"
                >
                    {open ? 'Hide signed text' : 'View signed text'}
                </button>
                {open && (
                    <pre className="mt-1 max-h-72 overflow-auto whitespace-pre-wrap text-[11px] text-gray-700 bg-gray-50 border border-gray-100 rounded p-2 font-mono">{record.contentMd}</pre>
                )}
            </div>
        </div>
    );
}
