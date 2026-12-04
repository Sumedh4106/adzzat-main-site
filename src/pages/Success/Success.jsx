import { useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router';
import { useAppAuth } from '../../context/AuthContext';
import { getProfile, syncOnboarding } from '../../api/adzzat';

export default function Success() {
    const navigate = useNavigate();
    const location = useLocation();
    const { getToken, completeOnboarding } = useAppAuth();
    const step4Synced = useRef(false);

    const fromStorage = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('success_whatsapp_link') : null;

    useEffect(() => {
        if (step4Synced.current) return;
        let cancelled = false;
        (async () => {
            try {
                const token = await getToken();
                if (!token || cancelled) return;
                const profile = await getProfile(token);
                if (cancelled || !profile) return;
                const status = profile.onboardingStatus || {};
                if (status.step4 || status.isComplete) {
                    completeOnboarding();
                    return;
                }
                step4Synced.current = true;
                await syncOnboarding(token, {
                    onboardingStatus: { step1: true, step2: true, step3: true, step4: true, isComplete: true },
                    designation: profile.designation || '',
                    educationList: profile.educationList || [],
                    experienceList: profile.experienceList || [],
                    skills: profile.skills || []
                });
                if (!cancelled) completeOnboarding();
            } catch (e) {
                if (!cancelled) console.error('Failed to complete step 4 (success)', e);
            }
        })();
        return () => { cancelled = true; };
    }, [getToken, completeOnboarding]);
    const whatsappLink = fromStorage || location.state?.whatsappLink || import.meta.env.VITE_GENERAL_COMMUNITY_LINK || 'https://chat.whatsapp.com/GENERAL_COMMUNITY_LINK';

    return (
        <div className="min-h-screen bg-gray-100 p-8 flex items-center justify-center">
            <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-8 border border-gray-100 text-center">
                <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                    <svg className="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                </div>
                <h1 className="text-3xl font-semibold text-gray-800 mb-2">Profile Complete!</h1>
                <p className="text-gray-500 mb-8">
                    Your profile has been successfully submitted and saved.
                </p>

                <div className="bg-green-50 rounded-xl p-6 border border-green-100 mb-8">
                    <h2 className="text-lg font-semibold text-green-900 mb-2">Join Our Community</h2>
                    <p className="text-sm text-green-700 mb-4">
                        Connect with peers and access exclusive consulting opportunities through our WhatsApp community!
                    </p>
                    <a
                        href={whatsappLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center w-full px-5 py-2.5 bg-[#25D366] text-white rounded-lg font-bold hover:bg-[#20bd5a] transition shadow-sm break-all text-sm"
                    >
                        <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.888-.788-1.489-1.761-1.663-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" /></svg>
                        Join WhatsApp Community
                    </a>
                </div>

                <button
                    onClick={() => navigate('/home')}
                    className="w-full px-6 py-3 bg-brand-navy text-white rounded-lg font-bold hover:bg-brand-navy-light transition shadow-sm cursor-pointer"
                >
                    Go to Dashboard
                </button>
            </div>
        </div>
    );
}
