import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import { Bell, LayoutDashboard, Plus, Settings, Ticket } from "lucide-react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";

import { startPreferenceSync } from "../utils/axiosConfig";

export default function MainLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const contentRef = useRef(null);
  const mobileNavItems = [
    { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
    { label: "My Tickets", path: "/my-tickets", icon: Ticket },
    { label: "New Ticket", path: "/new-ticket", icon: Plus },
    { label: "Notifications", path: "/notifications", icon: Bell },
    { label: "Settings", path: "/settings", icon: Settings },
  ];
  //  Load from localStorage
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem("theme") === "dark";
  });

  const [preferencesVersion, setPreferencesVersion] = useState(0);
  useEffect(() => {
    const onPreferences = (event) => {
      setDarkMode(event.detail.theme === "dark");
      setPreferencesVersion(version => version + 1);
    };
    window.addEventListener("preferencesChanged", onPreferences);
    const stop = startPreferenceSync();
    return () => {
      stop();
      window.removeEventListener("preferencesChanged", onPreferences);
    };
  }, []);

  


  const toggleTheme = () => {
    setDarkMode((prev) => !prev);
  };

  //  Scroll reset
  useEffect(() => {
    if (contentRef.current) {
      contentRef.current.scrollTop = 0;
    }
  }, [location.pathname]);

  //  Apply theme + persist
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  }, [darkMode]);

  return (
    <div className="flex h-screen bg-[#f5f7fb] dark:bg-[#101828] overflow-hidden max-lg:h-[100dvh]">

      {/* SIDEBAR */}
      <div className="hidden lg:block lg:w-[260px] shrink-0">
        <Sidebar />
      </div>

      {/* RIGHT */}
      <div className="flex-1 min-w-0 flex flex-col">

        {/* TOPBAR */}
        <div className="h-[64px] sm:h-[81px] shrink-0">
          <Topbar darkMode={darkMode} toggleTheme={toggleTheme} />
        </div>

        {/* CONTENT */}
        <div
  ref={contentRef}
  className="app-page-content flex-1 min-w-0 overflow-y-auto overflow-x-hidden bg-[#f5f7fb] dark:bg-[#101828] transition-colors duration-300 hide-scrollbar smooth-scroll border-l border-gray-200 dark:border-[#1e293b] pt-4 px-3 pb-[calc(4rem+env(safe-area-inset-bottom))] sm:pt-6 sm:px-5 lg:pb-0 lg:px-[34.02px]"
>
          <Outlet context={{ darkMode, toggleTheme, preferencesVersion }} />
        </div>

      </div>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)] dark:border-slate-700 dark:bg-[#101828] lg:hidden"
      >
        <div className="grid h-16 grid-cols-5">
          {mobileNavItems.map((item) => {
            const { label, path } = item;
            const isActive =
              location.pathname === path ||
              (path === "/my-tickets" && location.pathname.startsWith("/ticket/"));

            return (
              <button
                key={path}
                type="button"
                onClick={() => navigate(path)}
                aria-label={label}
                aria-current={isActive ? "page" : undefined}
                className={`flex min-w-0 flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
                  isActive
                    ? "text-blue-600 dark:text-blue-400"
                    : "text-gray-400 dark:text-slate-400"
                }`}
              >
                {path === "/new-ticket" ? (
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-white shadow-md shadow-blue-600/20">
                    <item.icon size={20} strokeWidth={2} aria-hidden="true" />
                  </span>
                ) : (
                  <item.icon size={20} strokeWidth={2} aria-hidden="true" />
                )}
                <span className="max-w-full truncate">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
