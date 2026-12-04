import { useLocation, useNavigate } from 'react-router';

// Shown after an applicant submits for an internal Adzzat job. No external
// redirect fires — the applicant stays inside the app.
export default function ApplyThanks() {
    const navigate = useNavigate();
    const location = useLocation();
    const jobTitle = location.state?.jobTitle || '';
    const company = location.state?.company || '';
    const hasContext = jobTitle || company;

    return (
        <div className="min-h-screen bg-[#F8F9FB] flex items-center justify-center p-4 selection:bg-[#3E4E80] selection:text-white">
            <div className="max-w-md w-full bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
                <div
                    role="img"
                    aria-label="Success"
                    className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto mb-5"
                >
                    <svg className="w-7 h-7 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                </div>

                <h1 className="text-2xl font-bold text-gray-900 mb-2">Thanks for applying!</h1>

                <p className="text-sm text-gray-600 mb-6">
                    {hasContext ? (
                        <>
                            Your application for{' '}
                            <span className="font-semibold text-gray-900">{jobTitle || 'this role'}</span>
                            {company && (
                                <>
                                    {' at '}
                                    <span className="font-semibold text-gray-900">{company}</span>
                                </>
                            )}
                            {' '}has been received. The Adzzat team will review it and reach out soon.
                        </>
                    ) : (
                        <>Your application has been received. The Adzzat team will review it and reach out soon.</>
                    )}
                </p>

                <div className="flex flex-col sm:flex-row gap-3">
                    <button
                        type="button"
                        onClick={() => navigate('/explore', { replace: true })}
                        className="flex-1 px-4 py-2.5 bg-[#3E4E80] text-white rounded-lg font-semibold text-sm hover:bg-[#2D3A5E] transition cursor-pointer"
                    >
                        Browse more jobs
                    </button>
                    <button
                        type="button"
                        onClick={() => navigate('/home')}
                        className="flex-1 px-4 py-2.5 bg-gray-100 text-gray-700 rounded-lg font-semibold text-sm hover:bg-gray-200 transition cursor-pointer"
                    >
                        View my applications
                    </button>
                </div>
            </div>
        </div>
    );
}
