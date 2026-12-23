import {
  LayoutDashboard,
  Users,
  Shield,
  Ticket,
  UserCheck,
  Workflow,
  Zap,
  Brain,
  Activity,
  Bell,
  Settings,
  LogOut,
  ChevronRight,
  ChevronDown,
  FolderKanban,
  Network,
  Building2
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useState, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import api from "../../utils/axiosConfig";

import roleImg from "../../assets/dashboard/roles.png";
import Swal from "sweetalert2";

const menuData = [
  {
    title: "Overview",
    desc: "System dashboard",
    path: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    title: "Department Management",
    desc: "Manage departments & priorities",
    path: "/departments",
    icon: Building2,
  },
  {
    title: "Project Management",
    desc: "Manage projects & timelines",
    path: "/projects",
    icon: FolderKanban,
  },
  {
    title: "User Management",
    desc: "Manage users & roles",
    path: "/users",
    icon: Users,
  },
  {
    title: "Role Permissions",
    desc: "Manage roles & permissions",
    path: "/role",
    img: roleImg,
  },
  {
    title: "Ticket Management",
    desc: "Assign & track tickets",
    path: "/ticket",
    icon: Ticket,
  },
  {
    title: "Team Management",
    desc: "Teams, leaders & members",
    path: "/team",
    icon: UserCheck,
  },
  {
    title: "Workflows",
    desc: "Automation workflows",
    path: "/work",
    icon: Workflow,
  },
  {
    title: "Orchestration",
    desc: "Execution engine",
    path: "/orchestration",
    icon: Zap,
  },
  {
    title: "AI Insights",
    desc: "ML analytics",
    path: "/ai",
    icon: Brain,
  },
  {
    title: "Monitoring & Analytics",
    desc: "System metrics & Performance",
    path: "/M&A",
    icon: Activity,
  },
  {
    title: "Notifications",
    desc: "Alert management",
    icon: Bell,
    path: "/notification",
  },
];

export default function Sidebar({ collapsed, setCollapsed }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [visibleModules, setVisibleModules] = useState(null);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [canScrollDown, setCanScrollDown] = useState(false);
  const scrollRef = useRef(null);

  const checkScroll = () => {
    const container = scrollRef.current;
    if (container) {
      setCanScrollDown(container.scrollHeight - container.scrollTop - container.clientHeight > 8);
    }
  };

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    const observer = new ResizeObserver(checkScroll);
    observer.observe(container);
    Array.from(container.children).forEach((child) => observer.observe(child));
    const frame = requestAnimationFrame(checkScroll);
    window.addEventListener("resize", checkScroll);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", checkScroll);
    };
  }, [visibleModules, collapsed]);

  useEffect(() => {
    const loadPermissions = async () => {
      try {
        const response = await api.get("/admin/auth/my-permissions");
        const permissions = {};
        response.data.forEach((item) => {
          permissions[item.module_name] = item;
        });
        setVisibleModules(permissions);
      } catch (error) {

        setVisibleModules(new Set());
      }
    };
    loadPermissions();
  }, []);

  useEffect(() => {
    let refreshing = false;
    const loadUnreadNotificationCount = async () => {
      if (document.hidden || refreshing) return;
      refreshing = true;
      try {
        const response = await api.get("/admin/notifications/stats");
        setUnreadNotificationCount(Number(response.data?.unread) || 0);
      } catch (error) {

        setUnreadNotificationCount(0);
      } finally {
        refreshing = false;
      }
    };
    loadUnreadNotificationCount();
    const interval = setInterval(loadUnreadNotificationCount, 30000);
    window.addEventListener("focus", loadUnreadNotificationCount);
    window.addEventListener("notification_update", loadUnreadNotificationCount);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", loadUnreadNotificationCount);
      window.removeEventListener("notification_update", loadUnreadNotificationCount);
    };
  }, []);

  const visibleItems = menuData.filter(
    (item) => visibleModules?.[item.title]?.can_view
  );


  const handleNavigation = async (path) => {
    if (!path || path === location.pathname) return;

    if (window.__rolePermissionsDirty) {
      const result = await Swal.fire({
        title: "Unsaved Changes",
        text: "Changes are not saved. Are you sure you want to leave this page?",
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Leave",
        cancelButtonText: "Stay",
        reverseButtons: true,
      });

      if (!result.isConfirmed) return;
    }

    navigate(path);
  };
  return (
    <div
      className={`fixed top-[72px] bottom-0 left-0 z-40 flex flex-col transition-all duration-300 ease-out
        ${collapsed
          ? "w-[60px] sm:w-[70px] md:w-[80px] lg:w-[88px]"
          : "w-[220px] sm:w-[240px] md:w-[260px] lg:w-[280px]"
        }
        bg-white dark:bg-[#0B1120] border-r border-slate-200 dark:border-[#1E293B]
        shadow-sm dark:shadow-none overflow-hidden`}
    >
      <div className="flex flex-col h-full min-h-0 py-1 relative">

        {/* ========== MENU ITEMS ========== */}
        <div
          ref={scrollRef}
          onScroll={checkScroll}
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden
            px-1.5 sm:px-2 md:px-2.5
            flex flex-col justify-evenly
            admin-sidebar-scrollbar"
        >
          {visibleItems.map((item, i) => {
            const Icon = item.icon || null;
            const isActive = location.pathname === item.path;
            const badge =
              item.path === "/notification" ? unreadNotificationCount : item.badge;

            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -30 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.35, delay: i * 0.04, ease: "easeOut" }}
                whileHover={{ scale: 1.02, y: -1 }}
                whileTap={{ scale: 0.98 }}
                tabIndex={0}
                role="button"
                onClick={() => handleNavigation(item.path)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && item.path) {
                    e.preventDefault();
                    handleNavigation(item.path);
                  }
                }}
                title={collapsed ? item.title : undefined}
                className={`group relative flex items-center shrink-0 rounded-xl cursor-pointer transition-all duration-300
                  ${collapsed ? "gap-0.5 px-0.5 justify-center" : "gap-2.5 px-2.5"}
                  ${isActive
                    ? "bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-[0_8px_25px_rgba(59,130,246,0.30)]"
                    : "text-slate-800 dark:text-slate-100 hover:bg-gradient-to-r hover:from-blue-500 hover:to-indigo-600 hover:text-white hover:shadow-[0_12px_45px_rgba(59,130,246,0.25)]"
                  }`}
                style={{ minHeight: "38px", height: "clamp(36px, 5.5vh, 52px)" }}
              >
                {/* ICON BOX */}
                <motion.div
                  whileHover={{ rotate: 4, scale: 1.08 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={(e) => { e.stopPropagation(); setCollapsed(!collapsed); }}
                  className={`flex items-center justify-center rounded-xl transition-all duration-300 shrink-0
                    ${isActive
                      ? "bg-blue-400/30 text-white"
                      : "bg-purple-100 text-[#1E88E5] dark:bg-[#1F2937] dark:text-[#1E88E5] group-hover:bg-blue-400/30 group-hover:text-white"
                    }`}
                  style={{ width: "clamp(28px, 3.8vh, 34px)", height: "clamp(28px, 3.8vh, 34px)" }}
                >
                  {item.img ? (
                    <img
                      src={item.img}
                      alt={item.title}
                      className={`w-[20px] h-[20px] object-contain transition-all duration-300
                        ${isActive ? "brightness-0 invert" : "group-hover:brightness-0 group-hover:invert"}`}
                    />
                  ) : (
                    <Icon size={16} strokeWidth={2} />
                  )}
                </motion.div>

                {/* LABEL */}
                <AnimatePresence mode="wait">
                  {!collapsed && (
                    <motion.div
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -10 }}
                      transition={{ duration: 0.2 }}
                      className="flex-1 leading-tight overflow-hidden min-w-0"
                    >
                      <p className={`text-[12px] sm:text-[13px] md:text-[13.5px] font-[500] truncate
                        ${isActive ? "text-white" : "text-black dark:text-white group-hover:text-white"}`}>
                        {item.title}
                      </p>
                      <p className={`text-[10px] sm:text-[11px] font-medium mt-0.5 truncate
                        ${isActive ? "text-white/80" : "text-gray-400 dark:text-gray-400 group-hover:text-white/80"}`}>
                        {item.desc}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* CHEVRON */}
                {(collapsed || isActive) && (
                  <ChevronRight size={12} strokeWidth={2.5} aria-hidden="true"
                    className="ml-auto shrink-0 text-current" />
                )}

                {/* BADGE */}
                {badge > 0 && !collapsed && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 400, damping: 10 }}
                    className="ml-auto flex items-center justify-center w-[16px] h-[16px] text-[9px] bg-red-500 text-white rounded-full shrink-0"
                  >
                    {badge > 9 ? "9+" : badge}
                  </motion.span>
                )}
              </motion.div>
            );
          })}
        </div>

        {/* ========== SCROLL HINT ========== */}
        {canScrollDown && (
          <div className="absolute bottom-[60px] left-0 right-0 pointer-events-none flex flex-col items-center justify-end">
            <div className="h-10 w-full bg-gradient-to-t from-white/90 dark:from-[#0B1120]/90 to-transparent" />
            <motion.button
              type="button"
              aria-label="Scroll to more modules"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: [0, 4, 0] }}
              transition={{ repeat: Infinity, duration: 1.5 }}
              className="absolute bottom-2 flex items-center gap-1 bg-blue-600/90 text-white text-[10px] font-medium px-2 py-0.5 rounded-full shadow-md backdrop-blur-sm pointer-events-auto cursor-pointer"
              onClick={() => scrollRef.current?.scrollBy({ top: 120, behavior: "smooth" })}
            >
              <ChevronDown size={12} />
              {!collapsed && <span>More modules below</span>}
            </motion.button>
          </div>
        )}

        {/* ========== BOTTOM: ADMIN SETTINGS ========== */}
        <div className="flex flex-col px-1.5 sm:px-2 md:px-2.5 pt-1.5 pb-1.5 border-t border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#0B1120] shrink-0 z-10">
          <motion.div
            whileHover={{ scale: 1.02, y: -1 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => handleNavigation("/settings")}
            title={collapsed ? "Admin Settings" : undefined}
            className={`group relative flex items-center rounded-xl cursor-pointer transition-all duration-300
              ${collapsed ? "gap-0.5 px-0.5 justify-center" : "gap-2.5 px-2.5"}
              ${location.pathname === "/settings"
                ? "bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-[0_8px_25px_rgba(59,130,246,0.30)]"
                : "text-slate-800 dark:text-slate-100 hover:bg-gradient-to-r hover:from-blue-500 hover:to-indigo-600 hover:text-white hover:shadow-[0_12px_45px_rgba(59,130,246,0.25)]"
              }`}
            style={{ minHeight: "38px", height: "clamp(36px, 5.5vh, 52px)" }}
          >
            <div
              className={`flex items-center justify-center rounded-xl shrink-0 transition-all duration-300
                ${location.pathname === "/settings"
                  ? "bg-blue-400/30 text-white"
                  : "bg-purple-100 text-[#1E88E5] dark:bg-[#1F2937] dark:text-[#1E88E5] group-hover:bg-blue-400/30 group-hover:text-white"
                }`}
              style={{ width: "clamp(28px, 3.8vh, 34px)", height: "clamp(28px, 3.8vh, 34px)" }}
            >
              <Settings size={16} />
            </div>

            {!collapsed && (
              <div className="flex-1 leading-tight overflow-hidden min-w-0">
                <p className={`text-[13px] font-[500] truncate
                  ${location.pathname === "/settings" ? "text-white" : "text-slate-800 dark:text-white group-hover:text-white"}`}>
                  Admin Settings
                </p>
                <p className={`text-[11px] truncate
                  ${location.pathname === "/settings" ? "text-white/80" : "text-slate-400 dark:text-gray-400 group-hover:text-white/80"}`}>
                  System config
                </p>
              </div>
            )}

            {(collapsed || location.pathname === "/settings") && (
              <ChevronRight size={12} strokeWidth={2.5} aria-hidden="true" className="ml-auto shrink-0 text-current" />
            )}
          </motion.div>
        </div>
      </div>

      {/* Hide scrollbar on all browsers */}
      <style>{`
        .admin-sidebar-scrollbar {
          scrollbar-width: none;
          -ms-overflow-style: none;
        }
        .admin-sidebar-scrollbar::-webkit-scrollbar {
          width: 0;
          display: none;
        }
      `}</style>
    </div>
  );
}
