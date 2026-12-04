import { Outlet } from 'react-router';
import { useAppAuth } from '../../context/AuthContext';

export default function ProtectedRoute() {
    const { user, isLoaded, login } = useAppAuth();

    if (!isLoaded) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="w-8 h-8 border-4 border-brand-navy/30 border-t-brand-navy rounded-full animate-spin"></div>
            </div>
        );
    }

    if (!user) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50/80">
                <div className="max-w-md w-full mx-4 p-8 bg-white rounded-2xl border border-gray-200 shadow-sm text-center">
                    <div className="w-14 h-14 bg-brand-navy/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
                        <svg className="w-7 h-7 text-brand-navy" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                    </div>
                    <h2 className="text-xl font-semibold text-gray-900 mb-2">Sign in to continue</h2>
                    <p className="text-sm text-gray-500 mb-6">
                        You need an account to access this page. It takes less than 2 minutes.
                    </p>
                    <button
                        onClick={() => login()}
                        className="w-full px-6 py-3 bg-brand-navy text-white font-medium rounded-lg hover:bg-brand-navy-light transition-colors cursor-pointer"
                    >
                        Sign in
                    </button>
                </div>
            </div>
        );
    }

    return <Outlet />;
}
