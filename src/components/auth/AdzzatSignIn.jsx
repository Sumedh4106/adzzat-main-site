import { useState, useEffect } from 'react';
import { useAppAuth } from '../../context/AuthContext';
import { login, sendOtp, verifyOtp, forgotPassword, resetPassword } from '../../api/adzzat';
import { isValidEmail } from '../../utils/validation';

/**
 * Reads (and clears) the cross-provider conflict hint set by the
 * AuthCallback error path. We display a tailored banner so the user
 * understands why they're back here. The hint is single-use — once
 * consumed it's removed so a later session-store inspection doesn't
 * surface stale state.
 *
 * Hint shape: { kind, attemptedProvider, at } — see
 * src/pages/AuthCallback/AuthCallback.jsx (rememberProviderConflictForLanding).
 */
function consumeAuthHint() {
    try {
        const raw = sessionStorage.getItem('adzzat_auth_hint');
        if (!raw) return null;
        sessionStorage.removeItem('adzzat_auth_hint');
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return null;
        // Drop hints older than 5 minutes — relevant only to a
        // just-failed attempt the user is actively retrying.
        if (typeof parsed.at === 'number' && Date.now() - parsed.at > 5 * 60 * 1000) return null;
        return parsed;
    } catch {
        return null;
    }
}

export default function AdzzatSignIn({ initialMode = 'signIn' }) {
    const {
        loginWithGoogle,
        loginWithLinkedIn,
        closeAuthModal,
        loginWithEmailOtp,
        loginWithPassword,
        rememberMe,
        setRememberMe,
    } = useAppAuth();

    const [mode, setMode] = useState(initialMode); // 'signIn' | 'signUp'
    const [step, setStep] = useState('email');   // for signUp: 'email' | 'otp'
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [otp, setOtp] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [forgotPasswordMode, setForgotPasswordMode] = useState(false);
    const [forgotStep, setForgotStep] = useState('email');
    const [dataStorageConsent, setDataStorageConsent] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    // Consumed once on mount — set by the AuthCallback error path
    // when a 409 (cross-provider conflict) blocked sign-in. Drives
    // the amber banner above the provider buttons.
    const [authHint, setAuthHint] = useState(null);
    useEffect(() => { setAuthHint(consumeAuthHint()); }, []);

    const handleSignIn = async (e) => {
        e?.preventDefault();
        setError('');
        const trimmed = email.trim().toLowerCase();
        if (!isValidEmail(trimmed)) {
            setError('Please enter a valid email address.');
            return;
        }
        if (!password) {
            setError('Please enter your password.');
            return;
        }
        setLoading(true);
        try {
            const result = await login({
                email: trimmed,
                password,
                remember_me: rememberMe,
            });
            await loginWithPassword(result, { email: trimmed, rememberMe });
        } catch (err) {
            setError(err.response?.data?.error || err.message || 'Invalid email or password.');
        } finally {
            setLoading(false);
        }
    };

    const handleSendCode = async (e) => {
        e?.preventDefault();
        setError('');
        const trimmed = email.trim().toLowerCase();
        if (!isValidEmail(trimmed)) {
            setError('Please enter a valid email address.');
            return;
        }
        setLoading(true);
        try {
            await sendOtp(trimmed);
            setStep('otp');
        } catch (err) {
            setError(err.response?.data?.error || err.message || 'Failed to send code. Try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleVerifyAndSignUp = async (e) => {
        e?.preventDefault();
        setError('');
        const trimmed = email.trim().toLowerCase();
        if (!trimmed) {
            setError('Email is required.');
            return;
        }
        if (!otp.trim() || otp.trim().length !== 6) {
            setError('Please enter the 6-digit code from your email.');
            return;
        }
        if (!password || password.length < 8) {
            setError('Password must be at least 8 characters.');
            return;
        }
        if (password !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }
        setLoading(true);
        try {
            const result = await verifyOtp({
                email: trimmed,
                otp: otp.trim(),
                password,
                remember_me: rememberMe,
            });
            await loginWithEmailOtp(result, {
                email: trimmed,
                displayName: trimmed,
                rememberMe,
            });
        } catch (err) {
            setError(err.response?.data?.error || err.message || 'Invalid or expired code. Try again.');
        } finally {
            setLoading(false);
        }
    };

    const backToEmail = () => {
        setStep('email');
        setOtp('');
        setConfirmPassword('');
        setError('');
    };

    const handleForgotSendCode = async (e) => {
        e?.preventDefault();
        setError('');
        const trimmed = email.trim().toLowerCase();
        if (!isValidEmail(trimmed)) {
            setError('Please enter a valid email address.');
            return;
        }
        setLoading(true);
        try {
            await forgotPassword(trimmed);
            setForgotStep('otp');
            setOtp('');
            setPassword('');
            setConfirmPassword('');
        } catch (err) {
            setError(err.response?.data?.error || err.message || 'Failed to send reset code. Try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleResetPassword = async (e) => {
        e?.preventDefault();
        setError('');
        const trimmed = email.trim().toLowerCase();
        if (!trimmed) {
            setError('Email is required.');
            return;
        }
        if (!otp.trim() || otp.trim().length !== 6) {
            setError('Please enter the 6-digit code from your email.');
            return;
        }
        if (!password || password.length < 8) {
            setError('Password must be at least 8 characters.');
            return;
        }
        if (password !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }
        setLoading(true);
        try {
            await resetPassword({ email: trimmed, otp: otp.trim(), new_password: password });
            const result = await login({ email: trimmed, password, remember_me: rememberMe });
            await loginWithPassword(result, { email: trimmed, rememberMe });
            setForgotPasswordMode(false);
            setForgotStep('email');
            setPassword('');
            setConfirmPassword('');
            setOtp('');
            closeAuthModal();
        } catch (err) {
            setError(err.response?.data?.error || err.message || 'Invalid or expired code. Try again.');
        } finally {
            setLoading(false);
        }
    };

    const backToSignIn = () => {
        setForgotPasswordMode(false);
        setForgotStep('email');
        setOtp('');
        setPassword('');
        setConfirmPassword('');
        setError('');
    };

    const switchToSignUp = () => {
        setMode('signUp');
        setStep('email');
        setError('');
        setPassword('');
        setConfirmPassword('');
        setOtp('');
        setDataStorageConsent(false);
    };

    const switchToSignIn = () => {
        setMode('signIn');
        setStep('email');
        setError('');
        setOtp('');
    };

    return (
        <div className="w-full h-full bg-white/95 backdrop-blur-2xl border border-gray-200 rounded-4xl p-7 sm:px-10 sm:py-9 shadow-[0_10px_40px_rgba(0,0,0,0.08)] relative overflow-hidden">
            <div className="absolute top-0 inset-x-0 h-px bg-linear-to-r from-transparent via-blue-400 to-transparent opacity-50"></div>
            <div className="absolute -top-48 -inset-x-24 w-[200%] h-48 bg-blue-400/10 blur-3xl rounded-full pointer-events-none"></div>

            <button onClick={closeAuthModal} className="absolute top-5 right-5 w-8 h-8 flex items-center justify-center bg-gray-50 border border-gray-200 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-all cursor-pointer z-10">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
            </button>

            <div className="flex justify-center mb-4 relative z-10">
                <img src="/Adzzat.png" alt="Adzzat Logo" className="h-12 object-contain" />
            </div>

            <div className="text-center mb-6 relative z-10">
                <h2 className="text-[1.75rem] leading-tight font-extrabold text-gray-900 mb-1.5 tracking-tight">
                    {forgotPasswordMode ? 'Reset your sign-in' : mode === 'signUp' ? 'Create account' : 'Welcome Back'}
                </h2>
                <h3 className="text-sm font-medium text-gray-500">
                    {mode === 'signUp'
                        ? (step === 'otp' ? 'Verify your email and set a password' : 'Sign up with your email')
                        : forgotPasswordMode
                            ? (forgotStep === 'otp' ? 'Enter the code from your email and choose a new password.' : "We'll send a verification code to your email.")
                            : 'Sign in to your ADZZAT account'}
                </h3>
            </div>

            <div className="flex flex-col gap-3.5 max-w-[340px] mx-auto relative z-10">
                {/* Cross-provider conflict banner — visible only when
                    the user has just been bounced from AuthCallback
                    with a 409. Tells them to use a different sign-in
                    method without leaking which one originally created
                    the account (BE deliberately doesn't disclose to
                    defeat enumeration). */}
                {authHint?.kind === 'provider_conflict' ? (
                    <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 leading-relaxed">
                        <p className="font-semibold mb-1">Use a different sign-in method</p>
                        <p>
                            An account already exists with that email under a different sign-in method. Try the option you used originally
                            {authHint.attemptedProvider && authHint.attemptedProvider !== 'unknown' ? (
                                <> — not <strong className="capitalize">{authHint.attemptedProvider}</strong></>
                            ) : null}.
                        </p>
                    </div>
                ) : null}

                {(mode === 'signIn' || (mode === 'signUp' && step === 'email')) && (
                    <>
                        <div className="flex flex-col gap-3">
                            <button
                                onClick={loginWithGoogle}
                                className="w-full flex items-center justify-center gap-3 bg-white border border-gray-200 text-gray-700 font-semibold py-2.5 px-4 rounded-xl hover:bg-gray-50 hover:border-gray-300 transition-all cursor-pointer shadow-sm"
                            >
                                <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-5 h-5 bg-white rounded-full p-0.5" />
                                Continue with Google
                            </button>
                            <button
                                onClick={loginWithLinkedIn}
                                className="w-full flex items-center justify-center gap-3 bg-[#0A66C2]/5 border border-[#0A66C2]/20 text-[#0A66C2] font-semibold py-2.5 px-4 rounded-xl hover:bg-[#0A66C2]/10 hover:border-[#0A66C2]/30 transition-all cursor-pointer"
                            >
                                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" /></svg>
                                Continue with LinkedIn
                            </button>
                        </div>

                        <div className="flex items-center gap-3 my-0.5">
                            <div className="h-px bg-gray-200 flex-1"></div>
                            <span className="text-gray-400 font-medium text-xs uppercase tracking-wider">Or</span>
                            <div className="h-px bg-gray-200 flex-1"></div>
                        </div>
                    </>
                )}

                {mode === 'signIn' && forgotPasswordMode && forgotStep === 'email' && (
                    <form onSubmit={handleForgotSendCode} className="space-y-3">
                        <input
                            type="email"
                            placeholder="Email address"
                            value={email}
                            onChange={(e) => { setEmail(e.target.value); setError(''); }}
                            className="w-full bg-gray-50 text-gray-900 placeholder-gray-400 font-medium py-2.5 px-4 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all focus:bg-white"
                        />
                        {error && <p className="text-sm text-red-600">{error}</p>}
                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-brand-navy text-white font-bold text-base py-3 px-6 rounded-xl hover:bg-brand-navy-light focus:ring-4 focus:ring-brand-navy/30 transition-all cursor-pointer shadow-lg hover:shadow-xl disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                            {loading ? 'Sending…' : 'Send reset code'}
                        </button>
                        <p className="text-center text-sm text-gray-500">
                            <button type="button" onClick={backToSignIn} className="text-blue-600 font-semibold hover:underline cursor-pointer">
                                Back to sign in
                            </button>
                        </p>
                    </form>
                )}

                {mode === 'signIn' && forgotPasswordMode && forgotStep === 'otp' && (
                    <form onSubmit={handleResetPassword} className="space-y-3">
                        <div>
                            <label className="block text-xs font-medium text-gray-500 mb-1">Email</label>
                            <div className="w-full bg-gray-50 text-gray-700 font-medium py-2.5 px-4 rounded-xl border border-gray-200">
                                {email}
                            </div>
                            <button type="button" onClick={() => { setForgotStep('email'); setError(''); }} className="mt-1 text-xs text-blue-600 hover:underline cursor-pointer">
                                Change email
                            </button>
                        </div>
                        <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            maxLength={6}
                            placeholder="Enter 6-digit code"
                            value={otp}
                            onChange={(e) => { setOtp(e.target.value.replace(/\D/g, '').slice(0, 6)); setError(''); }}
                            className="w-full bg-gray-50 text-gray-900 placeholder-gray-400 font-medium py-2.5 px-4 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all focus:bg-white text-center tracking-widest text-lg"
                        />
                        <div className="relative">
                            <input
                                type={showPassword ? 'text' : 'password'}
                                placeholder="New password (min 8 characters)"
                                value={password}
                                onChange={(e) => { setPassword(e.target.value); setError(''); }}
                                className="w-full bg-gray-50 text-gray-900 placeholder-gray-400 font-medium py-2.5 px-4 pr-11 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all focus:bg-white"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword((p) => !p)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 rounded cursor-pointer"
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                            >
                                {showPassword ? (
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                                    </svg>
                                ) : (
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                    </svg>
                                )}
                            </button>
                        </div>
                        <div className="relative">
                            <input
                                type={showPassword ? 'text' : 'password'}
                                placeholder="Confirm new password"
                                value={confirmPassword}
                                onChange={(e) => { setConfirmPassword(e.target.value); setError(''); }}
                                className="w-full bg-gray-50 text-gray-900 placeholder-gray-400 font-medium py-2.5 px-4 pr-11 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all focus:bg-white"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword((p) => !p)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 rounded cursor-pointer"
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                            >
                                {showPassword ? (
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                                    </svg>
                                ) : (
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                    </svg>
                                )}
                            </button>
                        </div>
                        {error && <p className="text-sm text-red-600">{error}</p>}
                        <button
                            type="submit"
                            disabled={loading || !password || !confirmPassword}
                            className="w-full bg-brand-navy text-white font-bold text-base py-3 px-6 rounded-xl hover:bg-brand-navy-light focus:ring-4 focus:ring-brand-navy/30 transition-all cursor-pointer shadow-lg hover:shadow-xl disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                            {loading ? 'Resetting…' : 'Reset password'}
                        </button>
                        <p className="text-center text-sm text-gray-500">
                            <button type="button" onClick={backToSignIn} className="text-blue-600 font-semibold hover:underline cursor-pointer">
                                Back to sign in
                            </button>
                        </p>
                    </form>
                )}

                {mode === 'signIn' && !forgotPasswordMode && (
                    <form onSubmit={handleSignIn} className="space-y-3">
                        <input
                            type="email"
                            placeholder="Email address"
                            value={email}
                            onChange={(e) => { setEmail(e.target.value); setError(''); }}
                            className="w-full bg-gray-50 text-gray-900 placeholder-gray-400 font-medium py-2.5 px-4 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all focus:bg-white"
                        />
                        <div className="relative">
                            <input
                                type={showPassword ? 'text' : 'password'}
                                placeholder="Password"
                                value={password}
                                onChange={(e) => { setPassword(e.target.value); setError(''); }}
                                className="w-full bg-gray-50 text-gray-900 placeholder-gray-400 font-medium py-2.5 px-4 pr-11 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all focus:bg-white"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword((p) => !p)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 rounded cursor-pointer"
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                            >
                                {showPassword ? (
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                                    </svg>
                                ) : (
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                    </svg>
                                )}
                            </button>
                        </div>
                        {error && <p className="text-sm text-red-600">{error}</p>}
                        <div className="flex items-center justify-between mt-1 px-1">
                            <label className="flex items-center gap-2 cursor-pointer group">
                                <input
                                    type="checkbox"
                                    checked={rememberMe}
                                    onChange={(e) => setRememberMe(e.target.checked)}
                                    className="w-3.5 h-3.5 rounded border-gray-300 bg-white checked:bg-blue-600 checked:border-blue-600 text-blue-600 focus:ring-blue-600/50 cursor-pointer transition-all"
                                />
                                <span className="text-gray-600 group-hover:text-gray-900 text-xs font-medium transition-colors">Remember me</span>
                            </label>
                            <button
                                type="button"
                                onClick={() => { setForgotPasswordMode(true); setForgotStep('email'); setError(''); }}
                                className="text-blue-600 hover:text-blue-700 text-xs font-semibold hover:underline transition-colors cursor-pointer"
                            >
                                Forgot Password?
                            </button>
                        </div>
                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-brand-navy text-white font-bold text-base py-3 px-6 rounded-xl hover:bg-brand-navy-light focus:ring-4 focus:ring-brand-navy/30 transition-all cursor-pointer shadow-lg hover:shadow-xl disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                            {loading ? 'Signing in…' : 'Sign in'}
                        </button>
                        <p className="text-center text-sm text-gray-500">
                            Don&apos;t have an account?{' '}
                            <button type="button" onClick={switchToSignUp} className="text-blue-600 font-semibold hover:underline cursor-pointer">
                                Sign up
                            </button>
                        </p>
                    </form>
                )}

                {mode === 'signUp' && step === 'email' && (
                    <form onSubmit={handleSendCode} className="space-y-3">
                        <input
                            type="email"
                            placeholder="Email address"
                            value={email}
                            onChange={(e) => { setEmail(e.target.value); setError(''); }}
                            className="w-full bg-gray-50 text-gray-900 placeholder-gray-400 font-medium py-2.5 px-4 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all focus:bg-white"
                        />
                        <label className="flex items-start gap-3 cursor-pointer group">
                            <input
                                type="checkbox"
                                checked={dataStorageConsent}
                                onChange={(e) => setDataStorageConsent(e.target.checked)}
                                className="w-4 h-4 mt-0.5 rounded border-gray-300 bg-white checked:bg-blue-600 checked:border-blue-600 text-blue-600 focus:ring-blue-600/50 cursor-pointer transition-all shrink-0"
                            />
                            <span className="text-gray-600 group-hover:text-gray-900 text-sm font-medium transition-colors">
                                I agree to the storage and processing of my data as per the Privacy Policy. <span className="text-red-500">*</span>
                            </span>
                        </label>
                        {error && <p className="text-sm text-red-600">{error}</p>}
                        <button
                            type="submit"
                            disabled={loading || !dataStorageConsent}
                            className="w-full bg-brand-navy text-white font-bold text-base py-3 px-6 rounded-xl hover:bg-brand-navy-light focus:ring-4 focus:ring-brand-navy/30 transition-all cursor-pointer shadow-lg hover:shadow-xl disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                            {loading ? 'Sending…' : 'Send verification code'}
                        </button>
                        <p className="text-center text-sm text-gray-500">
                            Already have an account?{' '}
                            <button type="button" onClick={switchToSignIn} className="text-blue-600 font-semibold hover:underline cursor-pointer">
                                Sign in
                            </button>
                        </p>
                    </form>
                )}

                {mode === 'signUp' && step === 'otp' && (
                    <form onSubmit={handleVerifyAndSignUp} className="space-y-3">
                        <div>
                            <label className="block text-xs font-medium text-gray-500 mb-1">Email</label>
                            <div className="w-full bg-gray-50 text-gray-700 font-medium py-2.5 px-4 rounded-xl border border-gray-200">
                                {email}
                            </div>
                            <button type="button" onClick={backToEmail} className="mt-1 text-xs text-blue-600 hover:underline cursor-pointer">
                                Change email
                            </button>
                        </div>
                        <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            maxLength={6}
                            placeholder="Enter 6-digit code"
                            value={otp}
                            onChange={(e) => { setOtp(e.target.value.replace(/\D/g, '').slice(0, 6)); setError(''); }}
                            className="w-full bg-gray-50 text-gray-900 placeholder-gray-400 font-medium py-2.5 px-4 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all focus:bg-white text-center tracking-widest text-lg"
                        />
                        <div className="relative">
                            <input
                                type={showPassword ? 'text' : 'password'}
                                placeholder="Password (min 8 characters)"
                                value={password}
                                onChange={(e) => { setPassword(e.target.value); setError(''); }}
                                className="w-full bg-gray-50 text-gray-900 placeholder-gray-400 font-medium py-2.5 px-4 pr-11 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all focus:bg-white"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword((p) => !p)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 rounded cursor-pointer"
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                            >
                                {showPassword ? (
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                                    </svg>
                                ) : (
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                    </svg>
                                )}
                            </button>
                        </div>
                        <div className="relative">
                            <input
                                type={showPassword ? 'text' : 'password'}
                                placeholder="Confirm password"
                                value={confirmPassword}
                                onChange={(e) => { setConfirmPassword(e.target.value); setError(''); }}
                                className="w-full bg-gray-50 text-gray-900 placeholder-gray-400 font-medium py-2.5 px-4 pr-11 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all focus:bg-white"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword((p) => !p)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 rounded cursor-pointer"
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                            >
                                {showPassword ? (
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                                    </svg>
                                ) : (
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                    </svg>
                                )}
                            </button>
                        </div>
                        <p className="text-xs text-gray-500">You agreed to the storage and processing of your data in the previous step.</p>
                        {error && <p className="text-sm text-red-600">{error}</p>}
                        <label className="flex items-center gap-2 cursor-pointer group">
                            <input
                                type="checkbox"
                                checked={rememberMe}
                                onChange={(e) => setRememberMe(e.target.checked)}
                                className="w-3.5 h-3.5 rounded border-gray-300 bg-white checked:bg-blue-600 checked:border-blue-600 text-blue-600 focus:ring-blue-600/50 cursor-pointer transition-all"
                            />
                            <span className="text-gray-600 group-hover:text-gray-900 text-xs font-medium transition-colors">Remember me</span>
                        </label>
                        <button
                            type="submit"
                            disabled={loading || !password || !confirmPassword}
                            className="w-full bg-brand-navy text-white font-bold text-base py-3 px-6 rounded-xl hover:bg-brand-navy-light focus:ring-4 focus:ring-brand-navy/30 transition-all cursor-pointer shadow-lg hover:shadow-xl disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                            {loading ? 'Creating account…' : 'Create account'}
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
}
