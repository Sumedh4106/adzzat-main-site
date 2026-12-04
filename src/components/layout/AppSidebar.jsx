import { useState, useRef, useEffect } from "react";
import { useNavigate, useLocation } from "react-router";
import { useAppAuth } from "../../context/AuthContext";
import {
  Squares2X2Icon as HomeOutline,
  MagnifyingGlassIcon as ExploreOutline,
  UserIcon as ProfileOutline,
  UsersIcon as ReferOutline,
  BellIcon as NotificationsOutline,
  ChatBubbleLeftRightIcon as CommunityOutline,
  BuildingOffice2Icon as CompaniesOutline,
  BugAntIcon,
} from "@heroicons/react/24/outline";
import {
  Squares2X2Icon as HomeSolid,
  MagnifyingGlassIcon as ExploreSolid,
  UserIcon as ProfileSolid,
  UsersIcon as ReferSolid,
  BellIcon as NotificationsSolid,
  ChatBubbleLeftRightIcon as CommunitySolid,
  BuildingOffice2Icon as CompaniesSolid,
} from "@heroicons/react/24/solid";

const ICON_CLASS = "w-5 h-5 shrink-0";

// External bug bounty platform (ARP) — opens in a new tab
const BUG_BOUNTY_URL = "https://arp.adzzat.com/";

const NAV_ITEMS = [
  { id: "home", label: "Dashboard", outline: HomeOutline, solid: HomeSolid, path: "/home" },
  { id: "explore", label: "Explore", outline: ExploreOutline, solid: ExploreSolid, path: "/explore" },
  // Companies directory (RL environment + training-data startups).
  { id: "companies", label: "Companies", outline: CompaniesOutline, solid: CompaniesSolid, path: "/companies" },
  // Community sits between Explore and Profile — it's a content
  // surface (peer with Explore) more than a personal one. The active
  // matcher uses startsWith so /community/c/:slug, /community/t/:id,
  // /community/new, and /community/whatsapp all light up the same row.
  { id: "community", label: "Community", outline: CommunityOutline, solid: CommunitySolid, path: "/community" },
  { id: "profile", label: "Profile", outline: ProfileOutline, solid: ProfileSolid, path: "/profile" },
  { id: "refer", label: "Referrals", outline: ReferOutline, solid: ReferSolid, path: "/refer" },
];

export default function AppSidebar({ unreadCount = 0 }) {
  const { user, logout } = useAppAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Match exact path for top-level items, and prefix-match for
  // section roots (Community has child routes like /community/t/:id,
  // /community/c/:slug). Without the prefix match, the rail goes
  // dark the moment a user opens a thread, which would be confusing.
  const isActive = (item) => {
    if (location.pathname === item.path) return true;
    if (item.id === "community") return location.pathname.startsWith("/community");
    return false;
  };
  const isNotificationsActive = location.pathname === "/notifications";

  return (
    <>
      {/* Desktop sidebar — fixed icon rail with stacked labels (platform revamp) */}
      <aside className="hidden md:flex flex-col fixed h-full z-20 w-[88px] bg-white border-r border-line">
        {/* Logo */}
        <div
          className="flex items-center justify-center p-4 pt-5 cursor-pointer shrink-0"
          onClick={() => navigate("/")}
        >
          <img
            src="/adzzat-logo.png"
            alt="Adzzat"
            className="w-8 h-8 object-contain"
            onError={(e) => {
              e.target.onerror = null;
              e.target.src = "/adzzat-logo-full.png";
              e.target.className = "h-6 object-contain";
            }}
          />
        </div>

        {/* Nav items */}
        <nav className="flex-1 mt-3 px-2 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item);
            const Icon = active ? item.solid : item.outline;
            return (
              <button
                key={item.id}
                data-tour={`nav-${item.id}`}
                onClick={() => navigate(item.path)}
                aria-current={active ? "page" : undefined}
                className={`w-full flex flex-col items-center gap-1.5 px-1 py-2.5 rounded-xl font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-brand-navy text-white shadow-soft"
                    : "text-text-2 hover:bg-canvas-2 hover:text-ink"
                }`}
              >
                <Icon className={ICON_CLASS} />
                <span className="text-[10px] font-semibold leading-tight">{item.label}</span>
              </button>
            );
          })}

          {/* Bug Bounty — external link to the ARP platform, highlighted so it pops against the regular nav */}
          <a
            href={BUG_BOUNTY_URL}
            target="_blank"
            rel="noopener noreferrer"
            data-tour="nav-bugbounty"
            className="relative w-full flex flex-col items-center gap-1.5 px-1 py-2.5 rounded-xl font-medium transition-colors cursor-pointer bg-gradient-to-b from-amber-50 to-orange-50 text-amber-700 border border-amber-200 hover:from-amber-100 hover:to-orange-100 hover:text-amber-800"
          >
            <span className="absolute -top-1.5 right-1 bg-amber-500 text-white text-[8px] font-bold rounded-full px-1.5 py-0.5 leading-none border-2 border-white">
              NEW
            </span>
            <BugAntIcon className={ICON_CLASS} />
            <span className="text-[10px] font-semibold leading-tight">Bug Bounty</span>
          </a>

          {/* Notifications */}
          <button
            onClick={() => navigate("/notifications")}
            className={`w-full flex flex-col items-center gap-1.5 px-1 py-2.5 rounded-xl font-medium transition-colors cursor-pointer ${
              isNotificationsActive
                ? "bg-brand-navy text-white shadow-soft"
                : "text-text-2 hover:bg-canvas-2 hover:text-ink"
            }`}
          >
            <div className="relative">
              {isNotificationsActive ? (
                <NotificationsSolid className={ICON_CLASS} />
              ) : (
                <NotificationsOutline className={ICON_CLASS} />
              )}
              {unreadCount > 0 && !isNotificationsActive && (
                <span className="absolute -top-1 -right-1.5 min-w-[16px] h-4 flex items-center justify-center bg-match text-white text-[9px] font-bold rounded-full px-1 border-2 border-white">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </div>
            <span className="text-[10px] font-semibold leading-tight">Alerts</span>
          </button>
        </nav>

        {/* Profile avatar at bottom — opens an account menu */}
        {user && (
          <div className="px-2 pb-4 pt-2 border-t border-line mt-auto shrink-0" ref={dropdownRef}>
            <div className="relative">
              <button
                onClick={() => setDropdownOpen(!dropdownOpen)}
                aria-haspopup="true"
                aria-expanded={dropdownOpen}
                className={`w-full flex flex-col items-center gap-1.5 px-1 py-2.5 rounded-xl transition-colors cursor-pointer ${dropdownOpen ? "bg-canvas-2" : "hover:bg-canvas-2"}`}
                title={user.name || "Account"}
              >
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-navy to-ink text-white font-display font-bold flex items-center justify-center text-sm overflow-hidden">
                  {user.picture ? (
                    <img src={user.picture} alt="Profile" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    user.name ? user.name.charAt(0).toUpperCase() : "U"
                  )}
                </div>
                <span className="text-[10px] font-semibold leading-tight text-text-2 truncate max-w-full">
                  {user.name?.split(" ")[0] || "Account"}
                </span>
              </button>

              {dropdownOpen && (
                <div className="absolute bottom-0 left-full ml-2 w-56 bg-white rounded-2xl shadow-pop border border-line py-1.5 z-50">
                  <div className="flex items-center gap-3 px-3 pt-2 pb-3 border-b border-line mb-1.5">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-brand-navy to-ink text-white font-display font-bold flex items-center justify-center text-sm overflow-hidden shrink-0">
                      {user.picture ? (
                        <img src={user.picture} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        user.name ? user.name.charAt(0).toUpperCase() : "U"
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-ink truncate">{user.name}</p>
                      <p className="text-xs text-text-3 truncate">{user.email}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => { setDropdownOpen(false); navigate("/profile"); }}
                    className="w-full text-left px-3 py-2 mx-0 text-sm font-semibold text-gray-700 hover:bg-canvas-2 hover:text-ink flex items-center gap-3 cursor-pointer transition rounded-lg"
                  >
                    <ProfileOutline className="w-[18px] h-[18px] text-text-3" />
                    View profile
                  </button>
                  <button
                    onClick={() => { setDropdownOpen(false); navigate("/settings"); }}
                    className="w-full text-left px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-canvas-2 hover:text-ink flex items-center gap-3 cursor-pointer transition rounded-lg"
                  >
                    <svg className="w-[18px] h-[18px] text-text-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                    Settings
                  </button>
                  <div className="h-px bg-line my-1.5 mx-2" />
                  <button
                    onClick={() => { setDropdownOpen(false); logout(); }}
                    className="w-full text-left px-3 py-2 text-sm font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-3 cursor-pointer transition rounded-lg"
                  >
                    <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
                    Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </aside>

      {/* Mobile bottom bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-20 bg-white border-t border-gray-200 flex items-center justify-between px-1.5 py-2 safe-area-pb">
        {NAV_ITEMS.map((item) => {
          const active = isActive(item);
          const Icon = active ? item.solid : item.outline;
          return (
            <button
              key={item.id}
              data-tour={`nav-${item.id}-mobile`}
              onClick={() => navigate(item.path)}
              className={`flex flex-auto flex-col items-center gap-0.5 px-0.5 py-1.5 rounded-lg transition cursor-pointer ${
                active ? "text-brand-navy" : "text-gray-800"
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
        <a
          href={BUG_BOUNTY_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-auto flex-col items-center gap-0.5 px-0.5 py-1.5 rounded-lg transition cursor-pointer relative text-amber-600"
        >
          <div className="relative">
            <BugAntIcon className="w-5 h-5" />
            <span className="absolute -top-1 -right-1 w-2 h-2 bg-amber-500 rounded-full" />
          </div>
          <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">Bounty</span>
        </a>
        <button
          onClick={() => navigate("/notifications")}
          className={`flex flex-auto flex-col items-center gap-0.5 px-0.5 py-1.5 rounded-lg transition cursor-pointer relative ${
            isNotificationsActive ? "text-brand-navy" : "text-gray-800"
          }`}
        >
          <div className="w-5 h-5 relative">
            {isNotificationsActive ? (
              <NotificationsSolid className="w-5 h-5" />
            ) : (
              <NotificationsOutline className="w-5 h-5" />
            )}
            {unreadCount > 0 && !isNotificationsActive && (
              <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full" />
            )}
          </div>
          <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">Alerts</span>
        </button>
      </nav>
    </>
  );
}

/** Fixed margin for content area matching sidebar width */
export const SIDEBAR_WIDTH_CLASS = "md:ml-[88px]";
