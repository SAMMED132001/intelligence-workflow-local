import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { useEffect, useState, useCallback, useRef } from "react";
import { Clock, Search, X, Ticket, CircleDot, LoaderCircle, CircleCheck, FolderKanban, Bell } from "lucide-react";
import api from "../../../utils/axiosConfig";
import { useToast } from "../../../components/Toast";

export default function Dashboard() {
  const navigate = useNavigate();
  const toast = useToast();
  const [dashboardData, setDashboardData] = useState({
    totalTickets: 0,
    activeTickets: 0,
    inProgressTickets: 0,
    completedTickets: 0,
    activeProducts: 0,
    unreadNotifications: 0,
    recentTickets: []
  });
  const [loading, setLoading] = useState(true);
  const [searchLoading, setSearchLoading] = useState(false);
  const isInitialLoadRef = useRef(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();
  const commonSearchQuery = (searchParams.get("search") || "").trim();
  const activeSearchQuery = commonSearchQuery || searchQuery.trim();
  const requestIdRef = useRef(0);
  const searchTimerRef = useRef(null);
  const resultsRef = useRef(null);
  const [loadMetrics, setLoadMetrics] = useState({ apiTime: 0, totalTime: 0, status: "N/A" });

  // Helper function to safely extract array from response
  const safelyExtractArray = (data, fallback = []) => {
    if (!data) return fallback;
    if (Array.isArray(data)) return data;
    if (data.data && Array.isArray(data.data)) return data.data;
    if (data.tickets && Array.isArray(data.tickets)) return data.tickets;
    if (data.results && Array.isArray(data.results)) return data.results;
    console.warn('Unexpected data format, expected array:', data);
    return fallback;
  };

  const calculateProgress = (ticket) => {
    if (!ticket) return 0;
    if (typeof ticket.progress === "number" && !isNaN(ticket.progress)) {
      return Math.min(100, Math.max(0, Math.round(ticket.progress)));
    }
    if (typeof ticket.progress === "string" && !isNaN(parseFloat(ticket.progress))) {
      return Math.min(100, Math.max(0, Math.round(parseFloat(ticket.progress))));
    }
    const status = String(ticket?.status || "").trim().toLowerCase().replace(/[\s_-]+/g, "");
    if (["completed", "resolved", "done", "closed"].includes(status)) return 100;
    if (["inprogress", "in_progress", "progress"].includes(status)) return 75;
    if (["active", "pending", "open", "new", "waiting"].includes(status)) return 0;
    return 0;
  };

  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  const initialToastShownRef = useRef(false);

  const fetchDashboardData = useCallback(async (searchTerm = "") => {
    const requestId = ++requestIdRef.current;
    const startTime = performance.now();
    // Show full-page spinner only on the very first load; use inline indicator for search
    if (isInitialLoadRef.current) {
      setLoading(true);
    } else {
      setSearchLoading(true);
    }
    setError(null);
    
    try {
      const searchParams = searchTerm.trim() ? { search: searchTerm.trim() } : {};

      const apiStart = performance.now();
      
      // TC_082: Run independent API calls in parallel using Promise.all
      const [ticketsRes, notifRes, recentRes] = await Promise.all([
        api.get("/tickets", { params: searchParams }),
        api.get("/notifications/unread-count").catch(err => {
          console.error('Error fetching notifications:', err);
          return { data: 0 };
        }),
        api.get("/tickets/recent", { params: searchParams }).catch(err => {
          console.error('Error fetching recent tickets:', err);
          return { data: [] };
        })
      ]);
      if (requestId !== requestIdRef.current) return;
      const apiEnd = performance.now();
      const apiTimeMs = Math.round(apiEnd - apiStart);

      const tickets = safelyExtractArray(ticketsRes.data);
      
      let unreadCount = 0;
      if (notifRes.data && typeof notifRes.data === 'object') {
        unreadCount = notifRes.data.unread_count || notifRes.data.count || notifRes.data.total || 0;
      } else if (typeof notifRes.data === 'number') {
        unreadCount = notifRes.data;
      }

      let filteredTickets = tickets;
      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        filteredTickets = tickets.filter(t => {
          const project = (t?.project || t?.product || t?.product_name || "General").toLowerCase();
          const product = (t?.product || t?.product_name || t?.project || "").toLowerCase();
          const title = (t?.issue_title || t?.title || "").toLowerCase();
          const desc = (t?.description || "").toLowerCase();
          const dept = (t?.department || t?.department_name || "").toLowerCase();
          const priority = (t?.priority ? String(t.priority) : "").toLowerCase();
          const status = (t?.status || "").toLowerCase();
          const id = String(t?.id || "");
          const createdBy = String(t?.created_by?.full_name || t?.created_by?.name || (typeof t?.created_by === "string" ? t.created_by : "")).toLowerCase();
          const assignedTo = String(t?.assigned_engineer?.full_name || t?.assigned_to?.full_name || (typeof t?.assigned_to === "string" ? t.assigned_to : "")).toLowerCase();

          return title.includes(q) || desc.includes(q) || project.includes(q) || product.includes(q) ||
                 dept.includes(q) || priority.includes(q) || status.includes(q) || id.includes(q) ||
                 createdBy.includes(q) || assignedTo.includes(q);
        });
      }

      const rawRecentTickets = safelyExtractArray(recentRes.data);
      const sourceTickets = searchTerm.trim() ? filteredTickets : (rawRecentTickets.length ? rawRecentTickets : filteredTickets);

      const recentTickets = sourceTickets.map((ticket, idx) => ({
        id: ticket?.id ?? `ticket-${idx}-${ticket?.issue_title || ticket?.title || ""}`,
        title: ticket?.issue_title || ticket?.title || "Untitled Ticket",
        project: [ticket?.department, ticket?.team_name || ticket?.project].filter(Boolean).join(" \u2022 ") || ticket?.product || ticket?.product_name || "General",
        date: ticket?.created_at || ticket?.createdAt
          ? new Date(ticket.created_at || ticket.createdAt).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          })
          : "Unknown",
        progress: calculateProgress(ticket),
        priority: ticket?.priority ? String(ticket.priority).toUpperCase() : "MEDIUM",
        status: ticket?.status || "Open",
      }));

      const totalTickets = tickets.length;
      const activeTickets = tickets.filter(t => t?.status && t.status !== "Completed" && t.status !== "Resolved").length;
      const inProgressTickets = tickets.filter(t => t?.status === "InProgress" || t?.status === "In Progress").length;
      const completedTickets = tickets.filter(t => t?.status === "Completed" || t?.status === "Resolved").length;

      const uniqueProjects = [...new Set(tickets.map(t => t?.project).filter(Boolean))];
      const activeProducts = uniqueProjects.length;

      const endTime = performance.now();
      const totalTimeMs = Math.round(endTime - startTime);
      const SLA_TARGET_MS = 2000;
      const passStatus = totalTimeMs <= SLA_TARGET_MS ? "PASSED" : "EXCEEDED";

      console.log(`[TC_082 User Dashboard Load] Parallel API Time: ${apiTimeMs}ms | Total Dashboard Load Time: ${totalTimeMs}ms | SLA Target: ${SLA_TARGET_MS}ms | Status: ${passStatus}`);

      setLoadMetrics({ apiTime: apiTimeMs, totalTime: totalTimeMs, status: passStatus });

      setDashboardData({
        totalTickets,
        activeTickets,
        inProgressTickets,
        completedTickets,
        activeProducts,
        unreadNotifications: unreadCount,
        recentTickets
      });

      // TC_001: Trigger initial Dashboard load success toast strictly ONCE after login
      const shouldShowToast = sessionStorage.getItem("show_dashboard_success_toast") === "true";

      if (shouldShowToast && !initialToastShownRef.current && !searchTerm.trim()) {
        initialToastShownRef.current = true;
        sessionStorage.setItem("dashboard_toast_shown", "true");
        sessionStorage.removeItem("show_dashboard_success_toast");
        toastRef.current.success(`Loaded ${totalTickets} tickets successfully`, {
          title: "Success",
          duration: 3000,
        });
      }

    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      console.error("Error fetching dashboard data:", err);
      setError("Failed to load dashboard data");
      toastRef.current.error("Failed to load dashboard data", {
        title: "Error",
        duration: 5000,
      });
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
        setSearchLoading(false);
        isInitialLoadRef.current = false;
      }
    }
  }, []);

  // Common search drives the results directly, never the inner input.
  useEffect(() => {
    if (commonSearchQuery) setSearchQuery("");
  }, [commonSearchQuery]);

  useEffect(() => {
    if (commonSearchQuery) {
      fetchDashboardData(activeSearchQuery);
    } else {
      searchTimerRef.current = setTimeout(() => fetchDashboardData(activeSearchQuery), 250);
    }
    return () => {
      clearTimeout(searchTimerRef.current);
      ++requestIdRef.current;
    };
  }, [activeSearchQuery, commonSearchQuery, fetchDashboardData]);

  useEffect(() => {
    if (commonSearchQuery && !loading) {
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [commonSearchQuery, loading]);

  const clearCommonSearch = () => {
    setSearchParams((params) => {
      params.delete("search");
      return params;
    }, { replace: true });
  };

  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
    if (commonSearchQuery) clearCommonSearch();
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    clearTimeout(searchTimerRef.current);
    fetchDashboardData(activeSearchQuery);
  };

  const handleClearSearch = () => {
    setSearchQuery("");
    clearCommonSearch();
  };

  const getPriorityBadgeStyle = (priority) => {
    const styles = {
      "CRITICAL": "bg-red-100 text-red-600 dark:bg-red-500/10 dark:text-red-300",
      "HIGH": "bg-yellow-100 text-yellow-600 dark:bg-yellow-500/10 dark:text-yellow-300",
      "MEDIUM": "bg-blue-100 text-blue-600 dark:bg-blue-500/10 dark:text-blue-300",
      "LOW": "bg-green-100 text-green-600 dark:bg-green-500/10 dark:text-green-300"
    };
    return styles[priority] || "bg-gray-100 text-gray-600 dark:bg-gray-500/10 dark:text-gray-300";
  };

  const getPriorityDotColor = (priority) => {
    const colors = {
      "CRITICAL": "bg-red-600",
      "HIGH": "bg-yellow-600",
      "MEDIUM": "bg-blue-600",
      "LOW": "bg-green-600"
    };
    return colors[priority] || "bg-gray-600";
  };

  const getStatusBadgeStyle = (status) => {
    const styles = {
      "Open": "bg-blue-100 text-blue-600 dark:bg-blue-500/10 dark:text-blue-300",
      "Pending": "bg-blue-100 text-blue-600 dark:bg-blue-500/10 dark:text-blue-300",
      "In Progress": "bg-yellow-100 text-yellow-600 dark:bg-yellow-500/10 dark:text-yellow-300",
      "Resolved": "bg-green-100 text-green-600 dark:bg-green-500/10 dark:text-green-300",
      "Completed": "bg-green-100 text-green-600 dark:bg-green-500/10 dark:text-green-300"
    };
    return styles[status] || "bg-gray-100 text-gray-600 dark:bg-gray-500/10 dark:text-gray-300";
  };

  const container = {
    hidden: {},
    show: {
      transition: {
        staggerChildren: 0.15,
      },
    },
  };

  const card = {
    hidden: { opacity: 0, y: 40 },
    show: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.5, ease: "easeOut" },
    },
  };

  // Full-page spinner only on the very first load — never during search
  if (loading && isInitialLoadRef.current) {
    return (
      <div className="w-full flex justify-center items-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-500 dark:text-gray-400">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="w-full px-2 sm:px-2 lg:px-2 xl:px-4 pb-4"
      style={{ fontFamily: "Inter, sans-serif" }}
    >
      {/* ── HEADER & SEARCH BAR ── */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="mb-6 w-full flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-[20px] sm:text-[26px] text-gray-900 dark:text-white font-semibold">
              Dashboard
            </h1>

            {/* Performance Benchmark Badge — visible on all sizes */}
            {loadMetrics.totalTime > 0 && (
              <div className="inline-flex items-center gap-2 rounded-xl bg-white dark:bg-[#101828] border border-gray-200 dark:border-slate-700 px-3 py-1 shadow-sm text-xs font-mono">
                <span className="text-gray-500 dark:text-slate-400">Load:</span>
                <span className="font-bold text-blue-600 dark:text-blue-400">{loadMetrics.totalTime}ms</span>
                <span className="text-gray-300 dark:text-slate-600">|</span>
                <span className={`font-semibold px-2 py-0.5 rounded ${loadMetrics.status === 'PASSED' ? 'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300'}`}>
                  SLA {loadMetrics.status}
                </span>
              </div>
            )}
          </div>
          <p className="text-[12px] sm:text-[14px] text-gray-500 dark:text-slate-300 mt-1">
            Welcome back! Here's an overview of your support system.
          </p>
        </div>

        {/* Search Bar — visible on all screen sizes */}
        <form onSubmit={handleSearchSubmit} className="relative flex items-center w-full sm:w-[320px] shrink-0">
          <input
            type="text"
            placeholder="Search tickets..."
            value={searchQuery}
            onChange={handleSearchChange}
            aria-label="Search dashboard tickets"
            className="w-full pl-10 pr-10 py-2.5 rounded-xl text-sm bg-white dark:bg-[#101828] text-gray-900 dark:text-white border border-gray-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 transition shadow-sm"
          />
          <button
            type="submit"
            className="absolute left-3 text-gray-400 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
            title="Search"
          >
            <Search size={18} />
          </button>
          {searchQuery && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="absolute right-3 text-gray-400 dark:text-slate-400 hover:text-gray-600 dark:hover:text-white transition-colors"
              title="Clear search"
            >
              <X size={18} />
            </button>
          )}
        </form>
      </motion.div>

      {/* ── STAT CARDS — unified responsive grid (mobile 2-col, tablet 3-col, desktop 4-col) ── */}
      <motion.div
        variants={container}
        initial="hidden"
        animate="show"
        className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4"
      >
        {[
          { icon: Ticket,       value: dashboardData.totalTickets,       label: "Total Tickets",       bg: "bg-blue-100 dark:bg-blue-500/10",   color: "text-blue-700 dark:text-blue-300",   trend: true },
          { icon: CircleDot,    value: dashboardData.activeTickets,      label: "Active Tickets",      bg: "bg-blue-100 dark:bg-blue-500/10",   color: "text-blue-700 dark:text-blue-300" },
          { icon: LoaderCircle, value: dashboardData.inProgressTickets,  label: "In Progress",         bg: "bg-yellow-100 dark:bg-yellow-500/10", color: "text-yellow-700 dark:text-yellow-300" },
          { icon: CircleCheck,  value: dashboardData.completedTickets,   label: "Completed",           bg: "bg-green-100 dark:bg-green-500/10", color: "text-green-700 dark:text-green-300" },
          { icon: FolderKanban, value: dashboardData.activeProducts,     label: "Active Projects",     bg: "bg-purple-100 dark:bg-purple-500/10", color: "text-purple-700 dark:text-purple-300" },
          { icon: Bell,         value: dashboardData.unreadNotifications, label: "Unread Notifications", bg: "bg-indigo-100 dark:bg-indigo-500/10", color: "text-indigo-700 dark:text-indigo-300" },
        ].map((item) => (
          <motion.div
            key={item.label}
            variants={card}
            whileHover={{ y: -3 }}
            className="relative flex flex-col justify-between rounded-[14px] sm:rounded-[16px] border border-gray-200 dark:border-slate-700 bg-white dark:bg-[#101828] p-3 sm:p-5 h-[116px] sm:h-[140px] transition-shadow duration-300 hover:shadow-xl dark:hover:shadow-slate-700"
          >
            {/* Icon */}
            <motion.div
              whileHover={{ rotate: 10, scale: 1.1 }}
              className={`flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-lg sm:rounded-xl ${item.bg}`}
            >
              <item.icon className={`h-4 w-4 sm:h-5 sm:w-5 shrink-0 ${item.color}`} aria-hidden="true" />
            </motion.div>

            {/* Trend arrow on Total Tickets card */}
            {item.trend && (
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.4 }}
                className="absolute top-3 right-3 sm:top-5 sm:right-5"
              >
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                  <path d="M15.5925 4.9613L9.56814 10.9857L6.02437 7.44194L1.41748 12.0488" stroke="#00C950" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M11.3398 4.9613H15.5924V9.21382" stroke="#00C950" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </motion.div>
            )}

            {/* Value + Label */}
            <div className="min-w-0">
              <p className="text-[20px] sm:text-[22px] font-bold leading-tight text-gray-900 dark:text-white">
                {item.value}
              </p>
              <p className="truncate text-[11px] sm:text-[13px] text-gray-500 dark:text-slate-300 mt-0.5">
                {item.label}
              </p>
            </div>
          </motion.div>
        ))}
      </motion.div>

      {/* ── RECENT TICKETS ── */}
      <div
        ref={resultsRef}
        role="region"
        aria-label="Ticket search results"
        aria-live="polite"
        className="mt-6 w-full overflow-hidden bg-white dark:bg-[#101828] border border-gray-200 dark:border-slate-700 rounded-[16px] shadow-sm"
      >
        {/* Section header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between px-4 sm:px-6 py-4 sm:py-5 border-b border-gray-200 dark:border-slate-700 gap-2 sm:gap-3">
          <div>
            <h2 className="text-[16px] sm:text-[18px] font-semibold text-gray-900 dark:text-white flex items-center gap-2">
              {activeSearchQuery ? `Search Results (${dashboardData.recentTickets.length})` : "Recent Tickets"}
              {searchLoading && (
                <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" aria-label="Searching..." />
              )}
            </h2>
            <p className="text-[12px] sm:text-[13px] text-gray-500 dark:text-slate-300 mt-0.5">
              {activeSearchQuery ? `Showing tickets matching "${activeSearchQuery}"` : "Latest support requests"}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeSearchQuery && (
              <button type="button" onClick={handleClearSearch} className="text-blue-600 dark:text-blue-400 text-sm hover:underline">
                Clear results
              </button>
            )}
            <button
              onClick={() => navigate("/all-tickets")}
              className="text-blue-600 dark:text-blue-400 text-[13px] sm:text-[14px] font-medium hover:underline"
            >
              View All
            </button>
          </div>
        </div>

        {/* Ticket rows */}
        <div className="px-3 sm:px-6 pt-4 pb-5 flex flex-col gap-3 sm:gap-4">
          {error ? (
            <div className="text-center py-8 text-red-500 dark:text-red-400">{error}</div>
          ) : dashboardData.recentTickets.length > 0 ? (
            dashboardData.recentTickets.map((item, i) => (
              <div
                key={item.id || i}
                className="w-full min-w-0 border border-gray-200 dark:border-slate-700 rounded-[14px] px-3 sm:px-5 py-3 sm:py-4 flex flex-col gap-3 bg-white dark:bg-[#0f172a] transition-shadow duration-300 hover:shadow-md"
              >
                {/* Title + badges row */}
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-[13px] sm:text-[14px] font-semibold text-gray-900 dark:text-white leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-[11px] sm:text-[12px] text-gray-500 dark:text-slate-400 mt-0.5 truncate">
                      {item.project}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap shrink-0">
                    <span className={`flex items-center gap-1.5 px-2.5 py-1 text-[10px] sm:text-[11px] rounded-full font-medium ${getPriorityBadgeStyle(item.priority)}`}>
                      <span className={`w-[5px] h-[5px] sm:w-[6px] sm:h-[6px] rounded-full ${getPriorityDotColor(item.priority)}`} />
                      {item.priority}
                    </span>
                    <span className={`flex items-center px-2.5 py-1 text-[10px] sm:text-[11px] rounded-full font-medium ${getStatusBadgeStyle(item.status)}`}>
                      {item.status}
                    </span>
                  </div>
                </div>

                {/* Date + progress bar row */}
                <div className="w-full flex items-center gap-2 sm:gap-4 min-w-0">
                  <div className="flex items-center gap-1 text-[11px] sm:text-[12px] text-gray-500 dark:text-slate-400 shrink-0">
                    <Clock size={13} />
                    <span>{item.date}</span>
                  </div>
                  <div className="flex-1 min-w-0 h-[7px] sm:h-[8px] bg-gray-200 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-600 transition-all duration-500 ease-out"
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                  <span className="text-[11px] sm:text-[12px] font-semibold text-gray-700 dark:text-slate-200 shrink-0">
                    {item.progress}%
                  </span>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-8 text-gray-500 dark:text-gray-400">
              {activeSearchQuery ? `No tickets match "${activeSearchQuery}"` : "No tickets found"}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
