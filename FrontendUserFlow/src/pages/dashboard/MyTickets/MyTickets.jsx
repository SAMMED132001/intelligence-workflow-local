import React, { useState, useEffect, useRef } from "react";
import { UserRound, Search, PlusCircle, Box, Clock, MessageCircle, Paperclip, X, Ticket, CircleDot, LoaderCircle, CircleCheck } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import api from "../../../utils/axiosConfig";
import { useToast } from "../../../components/Toast"; // ✅ Use your custom toast

import profileone from "../../../assets/dashboard/profileone.png";
import profiletwo from "../../../assets/dashboard/profiletwo.png";

// FIXED: Use lowercase to match backend
const tagColors = {
  high: "bg-yellow-50 text-amber-800 border border-yellow-300 dark:bg-yellow-500/20 dark:text-yellow-300 dark:border-yellow-500/30",
  critical: "bg-red-50 text-red-600 border border-red-300 dark:bg-red-500/20 dark:text-red-300 dark:border-red-500/30",
  medium: "bg-blue-50 text-blue-600 border border-blue-300 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/30",
  low: "bg-green-50 text-green-600 border border-green-300 dark:bg-green-500/20 dark:text-green-300 dark:border-green-500/30",
};

const tagDots = {
  high: "bg-yellow-500",
  critical: "bg-red-500",
  medium: "bg-blue-500",
  low: "bg-green-500",
};

const statusColors = {
  Open: "bg-blue-100 text-blue-600 border border-blue-200 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/30 dark:shadow-[0_0_10px_rgba(59,130,246,0.2)]",
  "In Progress": "bg-yellow-100 text-amber-800 border border-yellow-200 dark:bg-yellow-500/20 dark:text-yellow-300 dark:border-yellow-500/30 dark:shadow-[0_0_10px_rgba(234,179,8,0.2)]",
  Resolved: "bg-green-100 text-green-600 border border-green-200 dark:bg-green-500/20 dark:text-green-300 dark:border-green-500/30 dark:shadow-[0_0_10px_rgba(34,197,94,0.2)]",
};

// Helper function to calculate progress from status
const getProgressFromStatus = (status, explicitProgress) => {
  if (typeof explicitProgress === "number" && !isNaN(explicitProgress)) {
    return Math.min(100, Math.max(0, Math.round(explicitProgress)));
  }
  const s = String(status || "").trim().toLowerCase();

  // ✅ Detailed status mapping
  const statusMap = {
    'open': 0,
    'new': 0,
    'pending': 5,
    'in progress': 25,
    'inprogress': 25,
    'in_progress': 25,
    'progress': 25,
    'assigned': 15,
    'review': 30,
    'in review': 30,
    'in_review': 30,
    'development': 50,
    'dev': 50,
    'testing': 60,
    'test': 60,
    'qa': 65,
    'resolved': 80,
    'ready for release': 85,
    'ready_for_release': 85,
    'deployed': 90,
    'completed': 100,
    'done': 100,
    'closed': 100,
  };

  // Exact match
  if (statusMap[s] !== undefined) {
    return statusMap[s];
  }

  // Partial match
  for (const [key, value] of Object.entries(statusMap)) {
    if (s.includes(key)) {
      return value;
    }
  }

  return 0;
};


// Format date
const formatDate = (dateString) => {
  if (!dateString) return "Recently";

  try {
    let normalizedDate = dateString;

    // Treat timezone-less ISO timestamps as UTC.
    // Use this only if your backend stores naive timestamps in UTC.
    if (
      typeof normalizedDate === "string" &&
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(normalizedDate) &&
      !/(Z|[+-]\d{2}:\d{2})$/i.test(normalizedDate)
    ) {
      normalizedDate += "Z";
    }

    const date = new Date(normalizedDate);
    const now = new Date();

    if (isNaN(date.getTime())) return "Recently";

    const diffMs = now.getTime() - date.getTime();

    if (diffMs < 0) return "Just now";

    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) {
      return `${diffMins} min${diffMins !== 1 ? "s" : ""} ago`;
    }
    if (diffHours < 24) {
      return `${diffHours} hour${diffHours !== 1 ? "s" : ""} ago`;
    }
    if (diffDays < 7) {
      return `${diffDays} day${diffDays !== 1 ? "s" : ""} ago`;
    }

    return date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    });
  } catch {
    return "Recently";
  }
};

const getInitials = (user) => {
  const fullName =
    user?.full_name?.trim() || user?.email?.trim() || "Unknown User";
  const parts = fullName.split(/\s+/);
  return parts.length > 1
    ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
    : fullName.slice(0, 2).toUpperCase();
};

function TicketAvatar({ user, baseUrl }) {
  const [failed, setFailed] = useState(false);
  const pic = typeof user?.profile_picture === "string" ? user.profile_picture.trim() : "";
  const showImage = pic && pic !== "null" && pic !== "undefined" && !failed;


  useEffect(() => setFailed(false), [pic]);

  const src = /^(https?:)?\/\//.test(pic)
    ? pic
    : `${baseUrl}/profilepic_uploads/${pic}`;

  return (
    <div className="relative w-9 h-9 shrink-0">
      {showImage ? (
        <img
          src={src}
          className="w-9 h-9 rounded-full object-cover"
          alt=""
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="w-9 h-9 rounded-full bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 flex items-center justify-center font-semibold text-xs">
          {getInitials(user)}
        </div>
      )}
    </div>
  );
}

export default function MyTickets() {
  const navigate = useNavigate();
  const toast = useToast(); // ✅ Use your custom toast hook
  const [ticketsData, setTicketsData] = useState([]);
  const [search, setSearch] = useState("");
  const [active, setActive] = useState("All");
  const [commentsCount, setCommentsCount] = useState({});
  const [loading, setLoading] = useState(true);

  // Delete confirmation state
  const [deleteModal, setDeleteModal] = useState({
    isOpen: false,
    ticketId: null,
    ticketTitle: ""
  });
  const [isDeleting, setIsDeleting] = useState(false);
  const deleteModalRef = useRef(null);
  const deleteTriggerRef = useRef(null);

  // ✅ Toast control - only show once
  const toastShown = useRef(false);

  const filters = ["All", "Active", "In Progress", "Completed"];

  // Fetch comments count for a ticket
  const fetchCommentsCount = async (ticketId) => {
    // Skip if ticketId is undefined, null, or not a number
    if (!ticketId || isNaN(ticketId)) {
      console.warn("Skipping comments fetch for invalid ticket ID:", ticketId);
      return 0;
    }

    try {
      const response = await api.get(`/tickets/${ticketId}/comments/count`);
      return response.data.comments_count || 0;
    } catch (error) {
      // Only log error if it's not a 404 or 422
      if (error.response?.status !== 404 && error.response?.status !== 422) {
        console.error(`Error fetching comments count for ticket ${ticketId}:`, error);
      }
      return 0;
    }
  };

  const fetchTickets = async () => {
    setLoading(true);
    try {
      const response = await api.get("/tickets");
      const tickets = response.data;

      // ✅ Remove duplicates based on ID
      const seen = new Set();
      const uniqueTickets = tickets.filter(ticket => {
        const isDuplicate = seen.has(ticket.id);
        seen.add(ticket.id);
        return !isDuplicate;
      });

      // Ensure tickets have valid IDs before fetching comments
      const validTickets = uniqueTickets.filter(t => t.id && !isNaN(t.id));

      // Fetch comments count for each valid ticket
      const counts = {};
      for (const ticket of validTickets) {
        counts[ticket.id] = await fetchCommentsCount(ticket.id);
      }
      setCommentsCount(counts);

      setTicketsData(uniqueTickets);

      // Ticket data loaded silently without popping toast on route navigation
    } catch (error) {
      console.error("Error fetching tickets:", error);
      if (toast && typeof toast.error === 'function') {
        toast.error("Failed to fetch tickets ❌", {
          title: "Error",
          duration: 5000,
        });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTickets();

    // ✅ Only show toast once
    if (!toastShown.current) {
      toastShown.current = true;
      // Optional: Show welcome message only once
      // toast.success("Tickets loaded successfully");
    }
  }, []);

  // Open delete confirmation modal
  const openDeleteModal = (e, ticketId, ticketTitle) => {
    e.stopPropagation();

    deleteTriggerRef.current = e.currentTarget;

    setDeleteModal({
      isOpen: true,
      ticketId,
      ticketTitle,
    });
  };

  // Close delete confirmation modal
  const closeDeleteModal = () => {
    setDeleteModal({
      isOpen: false,
      ticketId: null,
      ticketTitle: ""
    });
  };
  useEffect(() => {
    if (!deleteModal.isOpen) return;

    const modal = deleteModalRef.current;
    if (!modal) return;

    // Focus the first control when the popup opens
    const getFocusableElements = () =>
      Array.from(
        modal.querySelectorAll(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => element.getClientRects().length > 0);

    getFocusableElements()[0]?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setDeleteModal({
          isOpen: false,
          ticketId: null,
          ticketTitle: "",
        });
        return;
      }

      if (event.key !== "Tab") return;

      const focusableElements = getFocusableElements();

      if (!focusableElements.length) {
        event.preventDefault();
        modal.focus();
        return;
      }

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];

      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (
        !event.shiftKey &&
        document.activeElement === lastElement
      ) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [deleteModal.isOpen]);
  // Handle delete confirmation
  const handleConfirmDelete = async () => {
    const { ticketId, ticketTitle } = deleteModal;
    if (!ticketId) return;

    // ✅ OPTIMISTIC UPDATE - Remove immediately from UI
    const deletedTicket = ticketsData.find(t => t.id === ticketId);
    setTicketsData(prev => prev.filter(t => t.id !== ticketId));
    closeDeleteModal();

    setIsDeleting(true);

    try {
      await api.delete(`/tickets/${ticketId}`);

      // Update notification count without page refresh
      window.dispatchEvent(
        new CustomEvent("notification_update", {
          detail: { refreshNotifications: true },
        })
      );

      if (toast && typeof toast.success === "function") {
        toast.success(`Ticket "${ticketTitle}" deleted successfully`, {
          title: "Success",
          duration: 3000,
        });
      }
    } catch (error) {
      console.error(error);

      if (deletedTicket) {
        setTicketsData((prev) =>
          [...prev, deletedTicket].sort((a, b) => a.id - b.id)
        );
      }

      if (toast && typeof toast.error === "function") {
        toast.error(
          error.response?.data?.detail || "Failed to delete ticket ❌",
          {
            title: "Error",
            duration: 5000,
          }
        );
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const formattedStatus = {
    // Backend raw values → display labels
    Pending: "Open",
    InProgress: "In Progress",
    Completed: "Resolved",
    // Pass-through: backend already sends display-ready labels
    Open: "Open",
    "In Progress": "In Progress",
    Resolved: "Resolved",
  };

  const getPriorityFromBackend = (priority) => {
    // Backend returns priority as is (high, medium, low, critical)
    return priority?.toLowerCase() || "medium";
  };

  /* ================= FILTER ================= */
  const filteredTickets = ticketsData.filter((t) => {
    let matchesFilter = active === "All";
    if (active === "Active") matchesFilter = formattedStatus[t.status] === "Open";
    else if (active === "In Progress") matchesFilter = formattedStatus[t.status] === "In Progress";
    else if (active === "Completed") matchesFilter = formattedStatus[t.status] === "Resolved";

    // ✅ Universal Search - Search across multiple fields
    const searchLower = search.toLowerCase().trim();
    const matchesSearch =
      t.issue_title?.toLowerCase().includes(searchLower) ||
      t.id?.toString().includes(searchLower) ||
      t.description?.toLowerCase().includes(searchLower) ||
      t.product?.toLowerCase().includes(searchLower) ||
      t.created_by?.full_name?.toLowerCase().includes(searchLower) ||
      t.assigned_engineer?.full_name?.toLowerCase().includes(searchLower);

    return matchesFilter && matchesSearch;
  });


  /* ================= STATS ================= */
  const total = ticketsData.length;
  const open = ticketsData.filter((t) => formattedStatus[t.status] === "Open").length;
  const progress = ticketsData.filter((t) => formattedStatus[t.status] === "In Progress").length;
  const completed = ticketsData.filter((t) => formattedStatus[t.status] === "Resolved").length;

  const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

  /*======= dark mode =========*/
  useEffect(() => {
    const theme = localStorage.getItem("theme");
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, []);

  return (
    <div className="w-full min-h-screen bg-[#f5f7fb] dark:bg-[#101828] px-0 sm:px-0 lg:px-0 xl:px-0 2xl:px-0 py-0 font-inter">
      {/* HEADER */}
      <h1 className="text-[30px] font-semibold text-gray-900 dark:text-white tracking-[-0.3px]">My Tickets</h1>
      <p className="text-[14px] mt-1 mb-8 font-medium leading-relaxed dark:text-white text-gray-500 dark:text-gray-400">
        Welcome back! Here's what's happening with your tickets.
      </p>

      {/* ================= STATS ================= */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-6 lg:grid-cols-4 mb-6">
        {[
          { icon: Ticket, title: "Total", value: total, label: "All Tickets" },
          { icon: CircleDot, title: "Active", value: open, label: "Open Tickets" },
          { icon: LoaderCircle, title: "Progress", value: progress, label: "In Progress" },
          { icon: CircleCheck, title: "Done", value: completed, label: "Completed" },
        ].map((item, i) => (
          <div key={i} className="bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700 p-3 sm:p-5 rounded-[16px] shadow-sm hover:shadow-md transition">
            {/* Responsive: Reduced padding on mobile stat cards */}
            <div className="flex justify-between items-start mb-3">
              <div
                className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center
                  ${i === 0 && "bg-blue-100"}
                  ${i === 1 && "bg-indigo-100"}
                  ${i === 2 && "bg-orange-100"}
                  ${i === 3 && "bg-green-100"}
                `}
              >
                <item.icon className="w-5 h-5 shrink-0 text-blue-700 dark:text-blue-300" aria-hidden="true" />
              </div>
              <span className="text-[12px] text-gray-400 font-medium">{item.title}</span>
            </div>
            <h2 className="text-[26px] font-semibold text-gray-900 dark:text-white leading-none">{item.value}</h2>
            <p className="text-[12px] text-gray-400 mt-1 font-medium">{item.label}</p>
          </div>
        ))}
      </div>

      {/* ================= SEARCH + FILTER ================= */}
      <div className="flex flex-col lg:flex-row justify-between items-center gap-3 mb-6 bg-white dark:bg-[#111827] border dark:border-gray-700 p-4 rounded-xl">
        <div className="flex items-center w-full lg:w-[45%] bg-gray-50 dark:bg-[#1F2937] text-black dark:text-white px-3 py-2 rounded-lg">
          <Search size={16} className="text-gray-400 mr-2" />
          <input
            placeholder="Search tickets..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent w-full outline-none text-sm"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          {filters.map((f) => (
            <button
              key={f}
              onClick={() => setActive(f)}
              className={`px-4 py-1.5 text-[12px] rounded-full ${active === f ? "bg-blue-600 text-white" : "text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700"
                }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* ================= LOADING / EMPTY / TICKETS ================= */}
      {loading ? (
        // ✅ LAZY LOADER - Shows while data is loading
        <div className="flex flex-col items-center justify-center py-20 col-span-full">
          <div className="relative">
            <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="h-8 w-8 rounded-full bg-blue-100 animate-pulse"></div>
            </div>
          </div>
          <p className="mt-4 text-gray-500 dark:text-gray-400 font-medium">
            Loading your tickets...
          </p>
          <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
            Please wait
          </p>
        </div>
      ) : filteredTickets.length === 0 ? (
        // ✅ EMPTY STATE - No tickets found
        <div className="flex flex-col items-center justify-center mt-24 text-center col-span-full">
          <Box size={50} className="text-gray-400 mb-4" />
          <h2 className="text-lg font-semibold text-gray-700">No ticket has been raised yet</h2>
          <button
            onClick={() => navigate("/new-ticket")}
            className="mt-4 bg-gradient-to-r from-blue-500 to-indigo-500 text-white px-6 py-3 rounded-xl flex items-center gap-2"
          >
            <PlusCircle size={18} />
            Create New Tickets
          </button>
        </div>
      ) : (
        // ✅ TICKETS GRID - Shows tickets
        <div className="grid gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-3">
          {filteredTickets.map((t, i) => {
            const ticketId = t.id || i + 1;
            const priority = getPriorityFromBackend(t.priority);
            const progress = getProgressFromStatus(t.status, t.progress);
            const createdDate = formatDate(t.created_at);
            const commentCount = commentsCount[ticketId] || 0;
            const hasAttachment = t.has_attachment || t.screenshot;

            return (
              <motion.div
                key={ticketId}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                whileHover={{ scale: 1.02 }}
                onClick={() => navigate(`/ticket/${ticketId}`, { state: t })}
                className="rounded-[16px] bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden cursor-pointer"
              >
                {/* TOP */}
                <div className="p-5">
                  <div className="flex justify-between items-center mb-2">
                    <span className={`flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-full ${tagColors[priority]}`}>
                      <span className={`w-2 h-2 rounded-full ${tagDots[priority]}`}></span>
                      {priority?.toUpperCase() || "MEDIUM"}
                    </span>
                    <span className={`text-[11px] font-medium px-2 py-1 rounded-full ${statusColors[formattedStatus[t.status]]}`}>
                      {formattedStatus[t.status]}
                    </span>
                  </div>

                  {/* TITLE */}
                  <h3 className="text-[15px] font-semibold text-gray-900 dark:text-white leading-snug">
                    {t.issue_title}
                  </h3>

                  {/* PRODUCT NAME */}
                  <p className="text-[12px] text-gray-400 dark:text-gray-400 mt-1">
                    {[t.department, t.team_name || t.project].filter(Boolean).join(" \u2022 ") || t.product || ""}
                  </p>

                  {/* META */}
                  <div className="flex items-center gap-3 text-[12px] text-gray-500 dark:text-gray-400 mt-2">
                    <div className="flex items-center gap-1">
                      <Clock size={14} /> {createdDate}
                    </div>
                    <div className="flex items-center gap-1">
                      <MessageCircle size={14} /> {commentCount}
                    </div>
                    <div className="flex items-center gap-1">
                      <Paperclip size={14} />
                      {Array.isArray(t.attachments)
                        ? t.attachments.length
                        : hasAttachment
                          ? 1
                          : 0}
                    </div>
                  </div>
                </div>

                {/* DIVIDER */}
                <div className="border-t border-gray-100 dark:border-gray-700"></div>

                {/* ASSIGNED */}
                <div className="p-5">
                  <p className="text-[12px] text-gray-400 mb-2 font-medium">Assigned to</p>
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-3">
                      {/* Profile picture or initials fallback */}
                      <TicketAvatar
                        user={t.created_by}
                        baseUrl={API_BASE_URL}
                      />

                      {/* Name — unchanged */}
                      <div>
                        <p className="text-[13px] font-semibold text-gray-800 dark:text-gray-200">
                          {t.assigned_engineer?.full_name || "Unassigned"}
                        </p>
                        <p className="text-[11px] text-gray-400">
                          
                         created by {t.created_by?.full_name || t.created_by?.email || "Unknown User"}
                        </p>
                      </div>
                    </div>

                    {/* Delete Button - Opens Modal */}
                    <div className="flex items-center gap-3">
                      <div className={`w-2 h-2 rounded-full ${formattedStatus[t.status] === "Resolved" ? "bg-green-500" :
                        formattedStatus[t.status] === "In Progress" ? "bg-yellow-500" : "bg-blue-500"
                        }`}></div>
                      {(() => {
                        let loggedInUser = null;
                        try { loggedInUser = JSON.parse(localStorage.getItem("user") || "null"); } catch { }
                        return Number(t.created_by?.id ?? t.user_id) === Number(loggedInUser?.id) ? (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate("/new-ticket", { state: { editTicket: t } });
                            }}
                            className="text-blue-600 text-xs font-semibold hover:text-blue-800 transition-colors"
                          >
                            Edit
                          </button>
                        ) : null;
                      })()}
                      <button
                        onClick={(e) => openDeleteModal(e, t.id, t.issue_title)}
                        className="text-red-500 text-xs font-semibold hover:text-red-700 transition-colors"
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  {/* PROGRESS */}
                  <div className="mt-4">
                    <div className="flex justify-between text-[11px] text-gray-500 mb-1">
                      <span className="font-medium">Progress</span>
                      <span className="font-semibold text-gray-700 dark:text-gray-300">{progress}%</span>
                    </div>
                    <div className="w-full h-[6px] bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                      <motion.div
                        initial={false}
                        animate={{ width: `${progress}%` }}
                        transition={{ duration: 0.3, ease: "easeOut" }}
                        className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full"
                      />
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* ================= DELETE CONFIRMATION MODAL ================= */}
      <AnimatePresence>
        {deleteModal.isOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeDeleteModal}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50"
            />

            {/* Modal */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="fixed inset-0 flex items-center justify-center z-50 pointer-events-none"
            >
              <div
                ref={deleteModalRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="delete-ticket-title"
                tabIndex={-1}
                className="bg-white dark:bg-[#1F2937] rounded-2xl p-6 max-w-md w-full mx-4 shadow-2xl pointer-events-auto focus:outline-none"
              >
                {/* Header */}
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-500/20 flex items-center justify-center">
                      <svg className="w-6 h-6 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                      </svg>
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Delete Ticket</h3>
                      <p className="text-sm text-gray-500 dark:text-gray-400">This action cannot be undone</p>
                    </div>
                  </div>
                  <button
                    onClick={closeDeleteModal}
                    className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                  >
                    <X size={20} />
                  </button>
                </div>

                {/* Content */}
                <div className="mb-6">
                  <p className="text-gray-600 dark:text-gray-300">
                    Are you sure you want to delete ticket <span className="font-semibold text-gray-900 dark:text-white">"{deleteModal.ticketTitle}"</span>?
                  </p>
                  <p className="text-sm text-red-500 dark:text-red-400 mt-2">
                    ⚠️ This will permanently remove the ticket and all associated data.
                  </p>
                </div>

                {/* Actions */}
                <div className="flex flex-col sm:flex-row gap-3 justify-end">
                  <button
                    onClick={closeDeleteModal}
                    className="px-5 py-2.5 rounded-xl border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors font-medium"
                    disabled={isDeleting}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleConfirmDelete}
                    disabled={isDeleting}
                    className="px-5 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white font-medium transition-colors shadow-lg shadow-red-500/30 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isDeleting ? (
                      <>
                        <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        Deleting...
                      </>
                    ) : (
                      <>
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                        Delete
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
