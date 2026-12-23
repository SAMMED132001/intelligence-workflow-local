import {
  LayoutDashboard,
  Ticket,
  Plus,
  Bell,
  Settings,
  LogOut,
  Clock4,
   ChartNoAxesColumn,
  UserCheck,
} from "lucide-react";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate, useLocation } from "react-router-dom";
import { createPortal } from "react-dom";
import api from "../utils/axiosConfig";
import { t } from "../utils/translate";

export default function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();

  const [showLogout, setShowLogout] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const notificationUpdateRevision = useRef(0);

  // Fetch unread notification count
  const fetchUnreadCount = async () => {
    try {
      const requestRevision = notificationUpdateRevision.current;
      const response = await api.get("/notifications/unread-count");
      if (requestRevision !== notificationUpdateRevision.current) return;
      setUnreadCount(response.data.unread_count || 0);
    } catch {
      // silently ignore
    }
  };

  useEffect(() => {
    fetchUnreadCount();

    // Poll every 30 seconds
    const intervalId = setInterval(fetchUnreadCount, 30000);

    // Immediately refresh when a new ticket is submitted
    window.addEventListener("ticketSubmitted", fetchUnreadCount);
    const handleNotificationUpdate = (event) => {
      const detail = event.detail || {};
      notificationUpdateRevision.current += 1;

      if (detail.refreshNotifications) {
        fetchUnreadCount();
      } else if (Number.isFinite(detail.unreadCount)) {
        setUnreadCount(detail.unreadCount);
      } else if (Number.isFinite(detail.unreadDelta)) {
        setUnreadCount((current) => Math.max(0, current + detail.unreadDelta));
      }
    };
    window.addEventListener("notification_update", handleNotificationUpdate);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener("ticketSubmitted", fetchUnreadCount);
      window.removeEventListener("notification_update", handleNotificationUpdate);
    };
  }, []);

  const handleLogout = async () => {
    if (isLoggingOut) return;

    setIsLoggingOut(true);

    try {
      if ("BroadcastChannel" in window) {
        const bc = new BroadcastChannel("iwf_user_auth_channel");
        bc.postMessage({ type: "LOGOUT" });
        bc.close();
      }
      localStorage.setItem("iwf_user_logout_event", Date.now().toString());

      await api.post("/auth/logout", {});
    } catch (error) {
      // Local logout must still complete if the session is already expired or
      // the API is temporarily unavailable.
      console.error("Logout request failed:", error);
    } finally {
      // Targeted cleanup: remove user session data only, preserving Remember Me preferences
      localStorage.removeItem("user");
      localStorage.removeItem("rememberedUsername");
      localStorage.removeItem("userStatus");
      localStorage.removeItem("userPreferencesOwner");
      localStorage.removeItem("iwf_user_last_activity");
      localStorage.removeItem("iwf_user_logout_event");
      localStorage.removeItem("iwf_user_access_token");
      localStorage.removeItem("iwf_user_refresh_token");
      sessionStorage.clear();
      setShowLogout(false);
      setIsLoggingOut(false);
      navigate("/login", { replace: true });
    }
  };

  /* =============================== */
  /* MAIN MENU */
  /* =============================== */

  const menuItems = [
  {
    title: "Dashboard",
    path: "/dashboard",
    icon: <LayoutDashboard size={24} strokeWidth={2.2} className="shrink-0" aria-hidden="true" />,
  },
  {
    title: "My Tickets",
    path: "/my-tickets",
    icon: <Ticket size={24} strokeWidth={2.2} className="shrink-0" aria-hidden="true" />,
  },
  {
    title: "New Ticket",
    path: "/new-ticket",
    icon: <Plus size={24} strokeWidth={2.2} className="shrink-0" aria-hidden="true" />,
  },
  {
    title: "Notifications",
    path: "/notifications",
    icon: <Bell size={24} strokeWidth={2.2} className="shrink-0" aria-hidden="true" />,
  },
  {
    title: "Settings",
    path: "/settings",
    icon: <Settings size={24} strokeWidth={2.2} className="shrink-0" aria-hidden="true" />,
  },
];

  /* =============================== */
  /* WORKSPACE MENU */
  /* =============================== */

  const workspaceItems = [
    {
      title: "Assigned to Me",
      path: "/assigned",
      icon: <UserCheck size={28} strokeWidth={2.2} className="shrink-0" aria-hidden="true" />,
    },
    {
      title: "SLA Dashboard",
      path: "/sla",
      icon: <Clock4 size={28} strokeWidth={2.2} className="shrink-0" aria-hidden="true" />,
    },
    {
      title: "Reports",
      path: "/reports",
      icon: <ChartNoAxesColumn size={28} strokeWidth={2.2} className="shrink-0" aria-hidden="true" />,
    },
  ];

  return (
  
    <div
  className="
    min-h-screen

    pl-0
    md:pl-[240px]
    lg:pl-[250px]
    xl:pl-[260px]

    transition-all
    duration-300
  "
> 
 

      {/* ================================================= */}
      {/* SIDEBAR */}
      {/* ================================================= */}

      <motion.div
  initial={{ x: -50, opacity: 0 }}
  animate={{ x: 0, opacity: 1 }}
  transition={{ duration: 0.35 }}
 className="fixed left-0 top-[81px] bottom-0 w-[240px] lg:w-[260px] bg-white dark:bg-[#101828] border-r border-gray-200 dark:border-transparent flex flex-col justify-between" style={{ fontFamily: "Inter" }}>
        
        {/* ============================================= */}
        {/* TOP */}
        {/* ============================================= */}

        <div className="flex flex-col flex-1">
          
          {/* MENU ITEMS */}
         <div className="pt-3 px-3 flex flex-col gap-1">
  {menuItems.map((item, index) => {
    const isActive = location.pathname === item.path;

    return (
      <motion.button
        key={index}
        whileHover={{
          x: 4,
          scale: 1.02,
        }}
        whileTap={{
          scale: 0.97,
        }}
        transition={{
          type: "spring",
          stiffness: 300,
        }}
        onClick={() => navigate(item.path)}
        className={`
          w-full
h-[42px]
lg:h-[44px]
          rounded-[14px]
          flex
          items-center
          gap-3
          pl-4
          transition-all
          duration-300

          ${
            isActive
              ? "text-white"
              : "text-[#4B5563] dark:text-[#A0A0A0] hover:bg-[#F3F4F6] dark:hover:bg-white/5"
          }
        `}
        style={
          isActive
            ? {
                background:
                  "linear-gradient(90deg, #2B7FFF 0%, #4F39F6 100%)",

                boxShadow:
                  "0px 10px 20px rgba(43,127,255,0.18)",
              }
            : {}
        }
      >
        {/* ICON */}
        <motion.div
          whileHover={{
            rotate: -8,
          }}
          className="w-6 h-6 flex items-center justify-start relative"
        >
          {item.icon}
        </motion.div>

        {/* TEXT + BADGE */}
        <span className="text-[13px] font-[500] leading-[10px] whitespace-nowrap flex-1 text-left">
          {t(item.title.toLowerCase().replace(/ /g, "_"))}
        </span>

        {/* Notification badge — only on Notifications item */}
        {item.title === "Notifications" && unreadCount > 0 && (
          <span className="mr-2 min-w-[18px] h-[18px] bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center px-1">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </motion.button>
    );
  })}
</div>
          {/* ============================================= */}
          {/* DIVIDER */}
          {/* ============================================= */}

          <div className="border-t border-[#E5E7EB] mt-3 mx-2"></div>

         {/* ============================================= */}
{/* WORKSPACE */}
{/* ============================================= */}

<div className="mt-5 px-2">
  <h2
    className="
      text-[12px] 2xl:text-[15px]
      font-[700]
      tracking-[2px]
      text-[#9CA3AF] dark:text-[#A0A0A0]
      mb-3
    "
  >
    {t("workspace")}
  </h2>

  <div className="flex flex-col gap-3">
    {workspaceItems.map((item, index) => {
      const isActive = location.pathname === item.path;

      return (
        <motion.button
          key={index}
          whileHover={{
            x: 4,
            scale: 1.02,
          }}
          whileTap={{
            scale: 0.97,
          }}
          transition={{
            type: "spring",
            stiffness: 300,
          }}
          onClick={() => navigate(item.path)}
         className={`
  w-full
h-[44px]


  rounded-[14px]

  flex
  items-center

  gap-3
  pl-[16px]
  pr-2

  transition-all
  duration-300

  ${
    isActive
      ? "text-white"
      : "text-[#4B5563] dark:text-[#A0A0A0] hover:bg-[#F3F4F6] dark:hover:bg-white/5"
  }

          `}
          style={
            isActive
              ? {
                  background:
                    "linear-gradient(90deg, #2B7FFF 0%, #4F39F6 100%)",
                  boxShadow:
                    "0px 10px 20px rgba(43,127,255,0.18)",
                }
              : {}
          }
        >
          {/* ICON */}
          <motion.div
            animate={
              item.title === "Assigned to Me"
                ? {
                    y: [0, -2, 0],
                  }
                : {}
            }
            transition={{
              repeat: Infinity,
              duration: 2,
            }}
            className="w-6 h-6 flex items-center justify-center"
          >
            {item.icon}
          </motion.div>

          {/* TEXT */}
          <span className="text-[13px] lg:text-[13px] font-[500] leading-[20px] truncate">
            {t(item.title.toLowerCase().replace(/ /g, "_"))}
          </span>
        </motion.button>
      );
    })}
  </div>
</div>

</div>

{/* ============================================= */}
{/* DIVIDER */}
{/* ============================================= */}

<div className="border-t border-[#E5E7EB] dark:border-white/10 mt-2 mx-1"></div>

{/* ============================================= */}
{/* LOGOUT */}
{/* ============================================= */}

<div className="px-3 pt-1 pb-1 flex justify-center">
  <motion.button
    whileHover={{
      x: 4,
      scale: 1.01,
    }}
    whileTap={{
      scale: 0.97,
    }}
    onClick={() => setShowLogout(true)}
    className="
      w-full
      h-[44px]

      rounded-[14px]

      flex
      items-center

      gap-3
      pl-4

      text-[#EF4444]
      dark:text-[#F87171]

      hover:bg-[#F3F4F6]
      dark:hover:bg-white/5


      transition-all
      duration-300
    "
  >
    <motion.div
      whileHover={{
        rotate: -12,
      }}
      className="w-6 h-6 flex items-center justify-center shrink-0"
    >
      <LogOut size={22} strokeWidth={2.2} className="shrink-0" aria-hidden="true" />
    </motion.div>

    <span className="text-[13px] font-[500] leading-[20px] whitespace-nowrap">
      {t("logout")}
    </span>
  </motion.button>
</div>

</motion.div>

     {/* ================================================= */}
{/* LOGOUT MODAL */}
{/* ================================================= */}

{typeof document !== "undefined" && createPortal(
  <AnimatePresence>
    {showLogout && (
      <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
        
        {/* BACKDROP */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => !isLoggingOut && setShowLogout(false)}
          className="fixed inset-0 bg-black/60 backdrop-blur-md z-[99999]"
        />

        {/* MODAL */}
        <motion.div
          initial={{
            opacity: 0,
            scale: 0.9,
            y: 30,
          }}
          animate={{
            opacity: 1,
            scale: 1,
            y: 0,
          }}
          exit={{
            opacity: 0,
            scale: 0.9,
            y: 30,
          }}
          transition={{
            duration: 0.25,
          }}
          className="
            relative
            z-[100000]
            w-[calc(100%-2rem)]
            max-w-[500px]

            bg-white
            dark:bg-[#111827]

            border
            border-[#E5E7EB]
            dark:border-white/10

            rounded-[28px]
            p-6 sm:p-8

            shadow-2xl
          "
        >
          
          {/* ICON */}
          <div
            className="
              w-16 h-16
              rounded-full

              bg-red-100
              dark:bg-red-500/15

              flex items-center justify-center
              mx-auto
            "
          >
            {isLoggingOut ? (
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500"></div>
            ) : (
              <LogOut className="w-8 h-8 text-red-500 dark:text-red-400" />
            )}
          </div>

          {/* TITLE */}
          <h2
            className="
              text-[24px]
              font-bold
              text-center

              text-[#111827]
              dark:text-white

              mt-5
            "
          >
            {isLoggingOut ? "Logging out..." : "Confirm Logout"}
          </h2>

          {/* SUBTEXT */}
          <p
            className="
              text-center

              text-[#6B7280]
              dark:text-[#9CA3AF]

              text-[14px]
              mt-3
              leading-7
            "
          >
            {isLoggingOut
              ? "Please wait while we log you out..."
              : "Logging out will end your current session. Are you sure you want to logout?"}
          </p>

          {/* BUTTONS */}
          <div className="flex flex-col-reverse sm:flex-row gap-3 sm:gap-4 mt-6 sm:mt-8">
            
            {/* CANCEL */}
            <button
              onClick={() => setShowLogout(false)}
              disabled={isLoggingOut}
              className="
                flex-1
                h-[54px]

                rounded-2xl

                bg-[#F3F4F6]
                dark:bg-white/5

                text-[#111827]
                dark:text-white

                font-semibold

                hover:bg-[#E5E7EB]
                dark:hover:bg-white/10

                transition-all
              "
            >
              Cancel
            </button>

            {/* LOGOUT */}
            <button
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="
                flex-1
                h-[54px]

                rounded-2xl

                bg-red-500
                hover:bg-red-600

                text-white
                font-semibold

                transition-all
                flex items-center justify-center gap-2
              "
            >
              {isLoggingOut ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                  Logging out...
                </>
              ) : (
                "Logout"
              )}
            </button>
          </div>
        </motion.div>
      </div>
    )}
  </AnimatePresence>,
  document.body
)}
      {/* RESPONSIVE FIX - Added below existing code. Do not modify existing code. */}
      <style>{`
        /* Sidebar container scrolling & height responsiveness to prevent Logout clipping */
        div[class*="fixed"][class*="left-0"][class*="top-[81px]"] {
          overflow-y: auto !important;
          padding-bottom: 28px !important;
          -ms-overflow-style: none !important;
          scrollbar-width: none !important;
        }

        div[class*="fixed"][class*="left-0"][class*="top-[81px]"]::-webkit-scrollbar {
          display: none !important;
        }

        @media (max-height: 850px) {
          div[class*="fixed"][class*="left-0"][class*="top-[81px]"] div[class*="mt-5"] {
            margin-top: 8px !important;
          }
          div[class*="fixed"][class*="left-0"][class*="top-[81px]"] div[class*="mb-3"] {
            margin-bottom: 4px !important;
          }
          div[class*="fixed"][class*="left-0"][class*="top-[81px]"] div[class*="gap-3"] {
            gap: 4px !important;
          }
        }

        /* Logout Modal Responsive Overrides */
        @media (max-width: 640px) {
          div[class*="w-[500px]"] {
            width: calc(100% - 32px) !important;
            max-w: 440px !important;
            padding: 20px 16px !important;
            border-radius: 20px !important;
          }
          div[class*="w-[500px]"] > div[class*="w-16"] {
            width: 48px !important;
            height: 48px !important;
          }
          div[class*="w-[500px]"] > div[class*="w-16"] svg {
            width: 24px !important;
            height: 24px !important;
          }
          div[class*="w-[500px]"] h2 {
            font-size: 18px !important;
            margin-top: 12px !important;
          }
          div[class*="w-[500px]"] p {
            font-size: 13px !important;
            margin-top: 8px !important;
            line-height: 1.4 !important;
          }
          div[class*="w-[500px]"] div[class*="mt-8"] {
            margin-top: 20px !important;
            flex-direction: column-reverse !important;
            gap: 10px !important;
          }
          div[class*="w-[500px]"] div[class*="mt-8"] button {
            width: 100% !important;
            height: 46px !important;
            font-size: 15px !important;
          }
        }
      `}</style>
    </div>
  );
}
