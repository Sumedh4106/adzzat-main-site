import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router';
import { recordReferralClick, recordJoinIntent, confirmJoin } from '../../api/referral';
import { getProfile, syncOnboarding } from '../../api/adzzat';
import { Link } from 'react-router';
import { useAppAuth } from '../../context/AuthContext';
import SEO from '../../components/SEO';

// Canonical Adzzat WhatsApp invite. Env vars take precedence so
// staging/preview deploys can route to a separate test group, but
// the hard-coded fallback is the real production invite — the old
// `https://chat.whatsapp.com/` placeholder used to dead-end users
// when the env var wasn't set in a given environment.
const WHATSAPP_LINK = import.meta.env.VITE_GENERAL_COMMUNITY_LINK || import.meta.env.VITE_REFERRAL_COMMUNITY_LINK || 'https://chat.whatsapp.com/KsqJj2X3Ogy7trjj5TyLSR';

export default function Community() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const { user, isLoaded, getToken, completeOnboarding } = useAppAuth();
    const [step, setStep] = useState(1);
    const [visitorId, setVisitorId] = useState(null);
    const [refCode, setRefCode] = useState(null);
    const [statusMsg, setStatusMsg] = useState('');
    const [errorMsg, setErrorMsg] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [confirmCooldown, setConfirmCooldown] = useState(0);

    useEffect(() => {
        if (confirmCooldown > 0) {
            const timer = setTimeout(() => setConfirmCooldown(c => c - 1), 1000);
            return () => clearTimeout(timer);
        }
    }, [confirmCooldown]);

    useEffect(() => {
        let cancelled = false;
        let vid = localStorage.getItem('visitor_id');
        if (!vid) {
            vid = crypto.randomUUID();
            localStorage.setItem('visitor_id', vid);
        }
        setVisitorId(vid);

        const refFromUrl = searchParams.get('ref');
        const refFromStorage = localStorage.getItem('referral_code');
        const ref = refFromUrl || refFromStorage;
        if (ref) {
            const trimmed = String(ref).trim().toUpperCase();
            setRefCode(trimmed);
            localStorage.setItem('referral_code', trimmed);

            if (refFromUrl) {
                recordReferralClick(trimmed, vid).then(() => {}).catch(err => {
                    if (!cancelled) console.error("Failed to record referral click", err);
                });
            }
        }
        return () => { cancelled = true; };
    }, [searchParams]);

    useEffect(() => {
        if (!isLoaded) return;
        const refInUrl = searchParams.get('ref');
        if (!user && refInUrl) {
            const trimmed = String(refInUrl).trim().toUpperCase();
            navigate(`/?ref=${encodeURIComponent(trimmed)}`, { replace: true });
        }
    }, [isLoaded, user, searchParams, navigate]);

    useEffect(() => {
        if (!isLoaded || !user || !refCode) return;
        let cancelled = false;
        getToken()
            .then((token) => {
                if (!token || cancelled) return;
                return getProfile(token);
            })
            .then((profile) => {
                if (cancelled || !profile?.onboardingStatus) return;
                const s = profile.onboardingStatus;
                if (s.isComplete) return;
                if (!s.step1 || !s.step2 || !s.step3) {
                    navigate('/profile', { replace: true });
                }
            })
            .catch(() => {});
        return () => { cancelled = true; };
    }, [isLoaded, user, refCode, getToken, navigate]);

    const handleJoinClick = async () => {
        // Two paths through this page:
        //
        // 1. Referred user (refCode present) — record join intent
        //    against the referrer, open WhatsApp, then prompt to
        //    confirm so we can credit the referral.
        //
        // 2. Direct user (no refCode) — clicked "Community" from the
        //    sidebar / navbar / footer. There's no referrer to credit;
        //    we just open WhatsApp and land on the success step. The
        //    OLD code required refCode here and dead-ended every
        //    non-referred visitor with "Please wait a moment for the
        //    page to load, then try again." Hard bug, hard frustration.
        setErrorMsg('');
        setIsLoading(true);
        try {
            if (refCode && visitorId) {
                await recordJoinIntent(refCode, visitorId);
                window.open(WHATSAPP_LINK, '_blank', 'noopener,noreferrer');
                setStep(2);
                setConfirmCooldown(5);
            } else {
                // No referral context — straight-through join. Skip
                // the confirmation step (nothing to credit) and land
                // on the success message.
                window.open(WHATSAPP_LINK, '_blank', 'noopener,noreferrer');
                setStatusMsg('You\'re in! Welcome to the Adzzat community.');
                setStep(3);
            }
        } catch (err) {
            console.error(err);
            // recordJoinIntent failed — but the user can still join
            // the group. Open WhatsApp anyway and degrade to the
            // direct-join success step rather than blocking the
            // primary action because of an analytics call.
            window.open(WHATSAPP_LINK, '_blank', 'noopener,noreferrer');
            setStatusMsg('You\'re in! Welcome to the Adzzat community.');
            setStep(3);
        } finally {
            setIsLoading(false);
        }
    };

    const handleConfirm = async () => {
        setIsLoading(true);
        setErrorMsg('');
        setStatusMsg('');
        try {
            if (refCode && visitorId) {
                let token = null;
                try {
                    token = await getToken();
                } catch { /* ignore */ }
                
                await confirmJoin(refCode, visitorId, token);
                setStatusMsg('Thank you for confirming! Your join has been recorded.');
                try {
                    const apiToken = await getToken();
                    const profileData = await getProfile(apiToken);
                    await syncOnboarding(apiToken, {
                        onboardingStatus: { step1: true, step2: true, step3: true, step4: true, isComplete: true },
                        designation: profileData.designation || '',
                        educationList: profileData.educationList || [],
                        experienceList: profileData.experienceList || [],
                        skills: profileData.skills || []
                    });
                    completeOnboarding();
                } catch (err) {
                    console.error('Failed to sync step 4', err);
                    setStatusMsg("Your join was recorded. If the Dashboard still shows 'Complete onboarding', please refresh the page after going there.");
                }
                setStep(3);
            } else {
                setStatusMsg('Enjoy the community!');
                setStep(3);
            }
        } catch (err) {
            console.error(err);
            const backendMsg = err.response?.data?.error || '';
            if (backendMsg === 'join intent not found') {
                setErrorMsg("Please click 'Join WhatsApp Community' first, then after joining the group return here and click 'Yes, I Joined!'");
            } else if (backendMsg === 'confirmation too fast') {
                setErrorMsg('Please wait at least 5 seconds after opening the WhatsApp link before confirming.');
            } else if (backendMsg === 'already confirmed') {
                setErrorMsg('You have already confirmed. You can go to Dashboard.');
            } else if (backendMsg) {
                setErrorMsg(backendMsg);
            } else {
                setErrorMsg('Failed to confirm join. Make sure you clicked Join WhatsApp first and waited a few seconds.');
            }
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
            <SEO
                title="Join the Adzzat AI talent community"
                description="Get curated AI engineering roles, hiring trends, and opportunity drops delivered directly. Join our growing community of remote AI builders."
                canonical="/community"
            />
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
                <div className="bg-indigo-600 text-white p-6 text-center">
                    <h2 className="text-2xl font-semibold">Join Our Community</h2>
                    <p className="mt-2 text-indigo-100">Connect, learn, and grow with us on WhatsApp</p>
                </div>

                <div className="p-8">
                    {errorMsg && (
                        <div className="mb-4 bg-red-50 text-red-600 p-3 rounded-lg text-sm">
                            {errorMsg}
                        </div>
                    )}

                    {step === 1 && (
                        <div className="text-center space-y-6 animate-fade-in">
                            <div className="space-y-4 text-left">
                                <div className="flex items-start">
                                    <div className="bg-indigo-100 text-indigo-600 rounded-full w-6 h-6 flex items-center justify-center font-semibold text-sm shrink-0 mt-0.5">1</div>
                                    <p className="ml-3 text-gray-700">Click the button below to open WhatsApp</p>
                                </div>
                                <div className="flex items-start opacity-50">
                                    <div className="bg-gray-100 text-gray-400 rounded-full w-6 h-6 flex items-center justify-center font-semibold text-sm shrink-0 mt-0.5">2</div>
                                    <p className="ml-3 text-gray-500">Join the group inside the WhatsApp app</p>
                                </div>
                                <div className="flex items-start opacity-50">
                                    <div className="bg-gray-100 text-gray-400 rounded-full w-6 h-6 flex items-center justify-center font-semibold text-sm shrink-0 mt-0.5">3</div>
                                    <p className="ml-3 text-gray-500">Return here to confirm your join</p>
                                </div>
                            </div>

                            <button
                                onClick={handleJoinClick}
                                disabled={isLoading}
                                className="w-full bg-[#25D366] hover:bg-[#128C7E] text-white font-bold py-3 px-4 rounded-xl transition duration-200 transform hover:scale-[1.02] flex items-center justify-center space-x-2 shadow-lg shadow-green-500/30"
                            >
                                {isLoading ? (
                                    <span className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></span>
                                ) : (
                                    <>
                                        <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                                            <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.004 1.252.38 2.29 1.051 3.249l-1.096 3.197 3.328-1.077c.915.589 1.957.928 3.018.929h.001c3.181 0 5.77-2.587 5.77-5.768 0-3.181-2.588-5.766-5.77-5.766l-.534-.03zm3.179 8.169c-.161.458-.934.887-1.312.934-.365.045-.889.141-2.484-.52-1.92-1.125-3.111-3.192-3.204-3.32-.093-.127-.768-1.022-.768-1.951 0-.928.483-1.385.653-1.57.17-.184.37-.23.493-.23.123 0 .246 0 .354.004.116.005.27-.042.42.327.155.38.53 1.258.577 1.352.046.095.077.206.015.33-.062.124-.092.2-.185.31-.093.107-.194.228-.275.31-.087.087-.179.182-.078.355.101.173.45 .744.97 1.206.671.597 1.229.8 1.399.888.17.087.27.073.37-.045.101-.118.436-.508.552-.68.115-.173.23-.146.388-.087.158.058 1.006.474 1.178.56.173.085.285.126.326.196.04.07.04.407-.12.864z" />
                                        </svg>
                                        <span>Join WhatsApp Community</span>
                                    </>
                                )}
                            </button>
                        </div>
                    )}

                    {step === 2 && (
                        <div className="text-center space-y-6 animate-fade-in">
                            <div className="bg-yellow-50 text-yellow-800 p-4 rounded-xl border border-yellow-200">
                                <h3 className="font-semibold text-lg">Did you join?</h3>
                                <p className="text-sm mt-1">Please confirm that you have successfully joined the WhatsApp group to complete your referral.</p>
                            </div>

                            <div className="space-y-3">
                                <button
                                    onClick={handleConfirm}
                                    disabled={isLoading || confirmCooldown > 0}
                                    className={`w-full font-bold py-3 px-4 rounded-xl transition duration-200 flex items-center justify-center space-x-2 ${
                                        confirmCooldown > 0 
                                            ? 'bg-indigo-400 cursor-not-allowed text-white' 
                                            : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                                    }`}
                                >
                                    {isLoading ? (
                                        <span className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></span>
                                    ) : (
                                        <>
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                            </svg>
                                            <span>{confirmCooldown > 0 ? `Please wait ${confirmCooldown}s...` : 'Yes, I Joined!'}</span>
                                        </>
                                    )}
                                </button>

                                <button
                                    onClick={() => setStep(1)}
                                    disabled={isLoading}
                                    className="w-full bg-white text-gray-600 border border-gray-300 hover:bg-gray-50 font-semibold py-3 px-4 rounded-xl transition duration-200"
                                >
                                    No, I had an issue
                                </button>
                            </div>
                        </div>
                    )}

                    {step === 3 && (
                        <div className="text-center space-y-4 animate-fade-in">
                            <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-green-100">
                                <svg className="h-8 w-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                            </div>
                            <div>
                                <h3 className="text-xl font-semibold text-gray-900">Success!</h3>
                                <p className="mt-2 text-gray-600">{statusMsg}</p>
                            </div>
                            <div className="pt-4 flex flex-col sm:flex-row gap-3 justify-center items-center">
                                <button
                                    onClick={() => navigate('/home')}
                                    className="w-full sm:w-auto px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg transition"
                                >
                                    Go to Dashboard
                                </button>
                                <Link to="/" className="text-indigo-600 font-semibold hover:text-indigo-800">
                                    Return to Homepage &rarr;
                                </Link>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
