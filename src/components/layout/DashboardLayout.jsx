import { Outlet, useNavigate } from "react-router";
import AppSidebar, { SIDEBAR_WIDTH_CLASS } from "./AppSidebar";
import { useAppAuth } from "../../context/AuthContext";

export default function DashboardLayout() {
  const { isComplete } = useAppAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#F8F9FB] font-sans flex text-gray-900">
      <AppSidebar />
      <div
        className={`flex-1 ${SIDEBAR_WIDTH_CLASS} flex flex-col min-h-screen bg-white shadow-[-5px_0_15px_-5px_rgba(0,0,0,0.03)] overflow-x-hidden pb-16 md:pb-0`}
      >
        {isComplete === false && (
          <div className="bg-brand-navy/5 border-b border-brand-navy/10 px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <svg className="w-5 h-5 text-brand-navy shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              <p className="text-sm text-gray-700 truncate">
                <span className="font-semibold text-brand-navy">Complete your profile</span>
                <span className="hidden sm:inline"> — add your education, skills, and experience to unlock all features.</span>
              </p>
            </div>
            <button
              onClick={() => navigate('/onboarding')}
              className="shrink-0 px-4 py-1.5 text-xs font-bold text-white bg-brand-navy rounded-lg hover:bg-brand-navy-light transition cursor-pointer"
            >
              Complete now
            </button>
          </div>
        )}
        <Outlet />
      </div>
    </div>
  );
}
