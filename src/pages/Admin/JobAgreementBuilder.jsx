import { useMemo, useState } from 'react';
import { renderAgreementMarkdown } from '../../lib/agreement/renderAgreementMarkdown';
import { validateAgreementConfigDraft, MAX_AGREEMENT_TITLE, MAX_AGREEMENT_CONTENT } from './jobAgreementConfig';

/**
 * Admin editor for the per-job signed agreement (NDA or any contract).
 * Enable → paste markdown → applicants see it rendered after the
 * assessment and sign with a typed name + date.
 *
 * @param {object} props
 * @param {{enabled: boolean, title: string, contentMd: string}} props.value
 * @param {(next: object) => void} props.onChange
 */
export default function JobAgreementBuilder({ value, onChange }) {
    const config = value;
    const [tab, setTab] = useState('write');
    const previewHtml = useMemo(() => (tab === 'preview' ? renderAgreementMarkdown(config.contentMd) : ''), [tab, config.contentMd]);
    const draftError = validateAgreementConfigDraft(config);

    return (
        <div className="rounded-lg border border-gray-200 bg-gray-50/50 p-3">
            <label className="flex items-start gap-2 cursor-pointer">
                <input
                    type="checkbox"
                    checked={config.enabled}
                    onChange={(e) => onChange({ ...config, enabled: e.target.checked })}
                    className="mt-0.5 h-4 w-4 rounded border-gray-300 text-brand-navy focus:ring-brand-navy/20"
                />
                <span className="text-xs text-gray-700">
                    <span className="font-medium">Require a signed agreement (NDA / contract)</span>
                    <span className="block text-[11px] text-gray-500 mt-0.5">
                        Shown to applicants right after the assessment (or after availability when there is no
                        test). The markdown below is rendered as the document; the applicant signs with their
                        typed name and the date. The exact text signed is stored with the application.
                    </span>
                </span>
            </label>

            {config.enabled && (
                <div className="mt-3 space-y-2">
                    <div>
                        <label htmlFor="job-agreement-title" className="block text-[11px] font-medium text-gray-600 mb-1">Document title</label>
                        <input
                            id="job-agreement-title"
                            type="text"
                            value={config.title}
                            maxLength={MAX_AGREEMENT_TITLE}
                            onChange={(e) => onChange({ ...config, title: e.target.value })}
                            placeholder="Non-Disclosure Agreement"
                            className="w-full px-3 py-2 text-xs bg-white border border-gray-200 rounded-md outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition"
                        />
                    </div>

                    <div>
                        <div className="flex items-center justify-between mb-1">
                            <label htmlFor="job-agreement-content" className="text-[11px] font-medium text-gray-600">Agreement content (markdown)</label>
                            <div className="inline-flex rounded-md border border-gray-200 bg-white p-0.5" role="tablist">
                                {['write', 'preview'].map((t) => (
                                    <button
                                        key={t}
                                        id={`job-agreement-tab-${t}`}
                                        aria-controls={t === 'preview' ? 'job-agreement-panel' : undefined}
                                        type="button"
                                        role="tab"
                                        aria-selected={tab === t}
                                        onClick={() => setTab(t)}
                                        className={`px-2 py-0.5 text-[11px] font-medium rounded ${tab === t ? 'bg-brand-navy text-white' : 'text-gray-600 hover:text-gray-900'}`}
                                    >
                                        {t === 'write' ? 'Write' : 'Preview'}
                                    </button>
                                ))}
                            </div>
                        </div>
                        {tab === 'write' ? (
                            <textarea
                                id="job-agreement-content"
                                maxLength={MAX_AGREEMENT_CONTENT}
                                value={config.contentMd}
                                onChange={(e) => onChange({ ...config, contentMd: e.target.value })}
                                rows={12}
                                placeholder={'# Non-Disclosure Agreement\n\nThis Agreement is entered into between ...'}
                                className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-md outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition resize-y"
                            />
                        ) : (
                            <div tabIndex={0} role="tabpanel" id="job-agreement-panel" aria-labelledby="job-agreement-tab-preview" className="max-h-80 overflow-y-auto bg-white border border-gray-200 rounded-md px-4 py-3 focus:outline-none focus:ring-1 focus:ring-brand-navy">
                                {previewHtml ? (
                                    <article className="blog-prose text-sm" dangerouslySetInnerHTML={{ __html: previewHtml }} />
                                ) : (
                                    <p className="text-[11px] text-gray-400 italic">Nothing to preview yet.</p>
                                )}
                            </div>
                        )}
                    </div>

                    {draftError && <p className="text-[11px] text-yellow-700">{draftError}</p>}
                </div>
            )}
        </div>
    );
}
