import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  Bell,
  Search,
  SlidersHorizontal,
  Trash2,
  Mail,
  Check,
  Ticket,
  MessageSquare,
  XCircle,
  ChevronRight,
  ArrowLeft,
  CheckCheck,
  EyeOff,
  Funnel,
  ListX
} from "lucide-react";
import api from "../../../utils/axiosConfig";
import DeletePopup from "./DeletePopup";
import ClearAllPopup from "./ClearAllPopup";
import ViewAllNotifications from "./ViewAllNotifications";
import { formatNotificationTime, formatNotificationReceivedTime } from "../../../utils/notificationTime";

const tabs = ["All", "Unread", "Assigned", "Updated", "Resolved", "Comments"];
const sortOptions = ["Latest", "Oldest", "Unread"];

const getNotificationType = (notification) => {
  const rawType = String(
    notification.type ?? notification.notification_type ?? notification.event_type ?? ""
  ).toLowerCase();
  const text = `${rawType} ${notification.title ?? ""} ${notification.message ?? ""}`.toLowerCase();

  if (text.includes("comment")) return "Comments";
  if (rawType.includes("assign")) return "Assigned";
  if (rawType.includes("resolv") || rawType.includes("complet")) return "Resolved";
  if (rawType.includes("updat") || rawType.includes("status")) return "Updated";
  return notification.type || notification.notification_type || notification.event_type || "Notification";
};

export default function NotificationsSection() {
  const [notifications, setNotifications] = useState([]);
  const notificationsRevision = useRef(0);
  const readingNotificationIds = useRef(new Set());
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState(null);
  const [selectedTab, setSelectedTab] = useState("All");
  const [selectedSort, setSelectedSort] = useState("Latest");
  const [search, setSearch] = useState("");
  const [confirmModal, setConfirmModal] = useState({
    open: false,
    type: "delete",
    targetId: null,
  });
  const [openSort, setOpenSort] = useState(false);
  const [isViewAll, setIsViewAll] = useState(false);
  const sortDropdownRef = useRef(null);

  useEffect(() => {
    if (!openSort || isViewAll) return;

    const handleOutsidePointerDown = (event) => {
      if (!sortDropdownRef.current?.contains(event.target)) {
        setOpenSort(false);
      }
    };

    document.addEventListener("pointerdown", handleOutsidePointerDown);
    return () => document.removeEventListener("pointerdown", handleOutsidePointerDown);
  }, [openSort, isViewAll]);

  // Fetch notifications from API
  useEffect(() => {
    fetchNotifications();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      fetchNotifications(false);
      setNotifications((current) =>
        current.map((notification) => ({
          ...notification,
          time_ago: formatNotificationTime(notification.created_at),
        }))
      );
    }, 30000);

    const refreshWhenVisible = () => {
      if (!document.hidden) fetchNotifications(false);
    };

    document.addEventListener("visibilitychange", refreshWhenVisible);
    window.addEventListener("focus", refreshWhenVisible);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      window.removeEventListener("focus", refreshWhenVisible);
    };
  }, []);

  const fetchNotifications = async (showLoading = true) => {
  try {
    if (showLoading) setLoading(true);
    const requestRevision = notificationsRevision.current;
    const response = await api.get("/notifications/");
    console.log("Raw API response:", response);
    console.log("Response data:", response.data);
    console.log("Is array?", Array.isArray(response.data));
    
    // Handle different response structures
    let notificationsData = [];
    
    if (Array.isArray(response.data)) {
      // Direct array response
      notificationsData = response.data;
    } else if (response.data && typeof response.data === 'object') {
      // Try to find an array in the response
      if (Array.isArray(response.data.results)) {
        notificationsData = response.data.results;
      } else if (Array.isArray(response.data.data)) {
        notificationsData = response.data.data;
      } else if (Array.isArray(response.data.notifications)) {
        notificationsData = response.data.notifications;
      } else if (Array.isArray(response.data.items)) {
        notificationsData = response.data.items;
      } else {
        // If it's a single object, wrap it in an array
        if (response.data.id || response.data.title || response.data.message) {
          notificationsData = [response.data];
        } else {
          // Log the structure to help debug
          console.warn("Unexpected response structure:", response.data);
          notificationsData = [];
        }
      }
    } else {
      notificationsData = [];
    }
    
    console.log("Processed notifications data:", notificationsData);

    if (requestRevision !== notificationsRevision.current) return;
    
    setNotifications(
      notificationsData.map((notification) => ({
        ...notification,
        type: getNotificationType(notification),
        time_ago: formatNotificationTime(notification.created_at),
      }))
    );
  } catch (error) {
    console.error("Error fetching notifications:", error);
    // Optionally show a user-friendly error message
  } finally {
    if (showLoading) setLoading(false);
  }
};

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const readCount = notifications.filter((n) => n.is_read).length;
  const withTicketCount = notifications.filter((n) => n.ticket).length;

  const filteredNotifications = useMemo(() => {
    let data = [...notifications];

    if (search.trim()) {
      data = data.filter(
        (n) =>
          n.title?.toLowerCase().includes(search.toLowerCase()) ||
          n.message?.toLowerCase().includes(search.toLowerCase()) ||
          n.type?.toLowerCase().includes(search.toLowerCase())
      );
    }

    if (selectedTab === "Unread") {
      data = data.filter((n) => !n.is_read);
    } else if (selectedTab !== "All") {
      data = data.filter((n) => n.type === selectedTab);
    }

    if (selectedSort === "Latest") {
      data.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    } else if (selectedSort === "Oldest") {
      data.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    } else if (selectedSort === "Unread") {
      data = data.filter((n) => !n.is_read);
      data.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    }

    return data;
  }, [notifications, selectedTab, selectedSort, search]);

  const activeNotification = notifications.find((n) => n.id === activeId);

  const getTabCount = (tab) => {
    if (tab === "All") return notifications.length;
    if (tab === "Unread") return notifications.filter((n) => !n.is_read).length;
    return notifications.filter((n) => n.type === tab).length;
  };

  const getIcon = (type) => {
    switch (type) {
      case "Assigned":
        return <Bell size={18} className="text-blue-600 dark:text-blue-400" />;
      case "Updated":
        return <Ticket size={18} className="text-orange-500 dark:text-orange-400" />;
      case "Resolved":
        return <Check size={18} className="text-green-600 dark:text-green-400" />;
      case "Comments":
        return <MessageSquare size={18} className="text-purple-600 dark:text-purple-400" />;
      default:
        return <Bell size={18} className="text-blue-600 dark:text-blue-400" />;
    }
  };

  const handleSelect = (id) => {
    setActiveId(id);
    const notification = notifications.find((item) => item.id === id);
    if (notification && !notification.is_read) {
      handleSingleRead(id);
    }
  };

  const handleMarkAsRead = async () => {
    if (!activeId) return;
    await handleSingleRead(activeId);
  };

  const handleMarkAsUnread = async (id) => {
    try {
      await api.put(`/notifications/${id}/unread`);
      notificationsRevision.current += 1;
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: false } : n))
      );
      window.dispatchEvent(new CustomEvent("notification_update", {
        detail: { notificationId: id, isRead: false, unreadDelta: 1 },
      }));
    } catch (error) {
      console.error("Error marking as unread:", error);
    }
  };

  const handleSingleRead = async (id) => {
    const notification = notifications.find((item) => item.id === id);
    if (!notification || notification.is_read || readingNotificationIds.current.has(id)) {
      return;
    }

    readingNotificationIds.current.add(id);
    try {
      await api.put(`/notifications/${id}/read`);
      notificationsRevision.current += 1;
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
      window.dispatchEvent(new CustomEvent("notification_update", {
        detail: { notificationId: id, isRead: true, unreadDelta: -1 },
      }));
    } catch (error) {
      console.error("Error marking as read:", error);
    } finally {
      readingNotificationIds.current.delete(id);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await api.put("/notifications/mark-all-read");
      notificationsRevision.current += 1;
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      window.dispatchEvent(new CustomEvent("notification_update", {
        detail: { unreadCount: 0, markAllRead: true },
      }));
    } catch (error) {
      console.error("Error marking all as read:", error);
    }
  };

  const handleOpenConfirm = (type, targetId = null) => {
    setConfirmModal({
      open: true,
      type,
      targetId,
    });
  };

  const handleDelete = async (id = activeId) => {
    if (!id) return;
    try {
      await api.delete(`/notifications/${id}`);
      notificationsRevision.current += 1;
      const deletedNotification = notifications.find((notification) => notification.id === id);
      const updated = notifications.filter((n) => n.id !== id);
      setNotifications(updated);
      window.dispatchEvent(new CustomEvent("notification_update", {
        detail: {
          notificationId: id,
          remove: true,
          unreadDelta: deletedNotification && !deletedNotification.is_read ? -1 : 0,
        },
      }));
      if (activeId === id) {
        setActiveId(updated[0]?.id || null);
      }
    } catch (error) {
      console.error("Error deleting notification:", error);
    }
  };

  const handleClearAll = async () => {
    try {
      await api.delete("/notifications/clear-all");
      notificationsRevision.current += 1;
      setNotifications([]);
      setActiveId(null);
      window.dispatchEvent(new CustomEvent("notification_update", {
        detail: { unreadCount: 0, clearAll: true },
      }));
    } catch (error) {
      console.error("Error clearing notifications:", error);
    }
  };

  const handleConfirmAction = () => {
    if (confirmModal.type === "clear") {
      handleClearAll();
    } else if (confirmModal.type === "delete") {
      handleDelete(confirmModal.targetId);
    }
    setConfirmModal({
      open: false,
      type: "delete",
      targetId: null,
    });
  };

  if (loading) {
    return (
      <div className="w-full min-h-screen bg-[#F7F8FA] dark:bg-[#101828] flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="w-full min-h-screen bg-[#F7F8FA] dark:bg-[#101828] p-3 sm:p-6">
      {isViewAll ? (
        <ViewAllNotifications
          filteredNotifications={filteredNotifications}
          handleMarkAllAsRead={handleMarkAllAsRead}
          handleOpenConfirm={handleOpenConfirm}
          openSort={openSort}
          setOpenSort={setOpenSort}
          sortOptions={sortOptions}
          setSelectedSort={setSelectedSort}
          handleSingleRead={handleSingleRead}
          handleMarkAsUnread={handleMarkAsUnread}
          setIsViewAll={setIsViewAll}
        />
      ) : (
        <>
          {/* HEADER */}
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-r from-blue-500 to-indigo-600 flex items-center justify-center shadow-md">
                <Bell className="text-white" size={22} />
              </div>
              <div>
                <h1 className="text-[32px] font-semibold text-[#0F172A] dark:text-white">
                  Notifications
                </h1>
                <p className="text-[#6B7280] dark:text-[#99A1AF] mt-1 text-sm">
                  Stay up to date with all ticket activities and team updates.
                </p>
              </div>
            </div>

            <button
              onClick={handleMarkAllAsRead}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-blue-400 bg-blue-600 px-3 py-2 text-xs font-medium text-white shadow-sm transition-colors hover:bg-blue-700"
            >
              <Check size={15} />
              Mark all as read
            </button>
          </div>

          {/* SUMMARY CARDS */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4 mb-8">
            <div className="bg-white dark:bg-[#111827] rounded-2xl sm:rounded-3xl p-3 sm:p-5 shadow-sm border border-gray-100 dark:border-slate-700 flex items-center gap-3 sm:gap-4">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-md">
                <Bell className="text-white" size={20} />
              </div>
              <div>
                <h2 className="text-3xl font-bold text-[#111827] dark:text-white">{notifications.length}</h2>
                <p className="text-gray-500 dark:text-slate-300 text-sm">Total</p>
              </div>
            </div>

            <div className="bg-white dark:bg-[#111827] rounded-2xl sm:rounded-3xl p-3 sm:p-5 shadow-sm border border-gray-100 dark:border-slate-700 flex items-center gap-3 sm:gap-4">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-pink-500 to-red-500 flex items-center justify-center shadow-md">
                <EyeOff className="text-white" size={20} />
              </div>
              <div>
                <h2 className="text-3xl font-bold text-[#111827] dark:text-white">{unreadCount}</h2>
                <p className="text-gray-500 dark:text-slate-300 text-sm">Unread</p>
              </div>
            </div>

            <div className="bg-white dark:bg-[#111827] rounded-2xl sm:rounded-3xl p-3 sm:p-5 shadow-sm border border-gray-100 dark:border-slate-700 flex items-center gap-3 sm:gap-4">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center shadow-md">
                <Check className="text-white" size={22} strokeWidth={3} />
              </div>
              <div>
                <h2 className="text-3xl font-bold text-[#111827] dark:text-white">{readCount}</h2>
                <p className="text-gray-500 dark:text-slate-300 text-sm">Read</p>
              </div>
            </div>

            <div className="bg-white dark:bg-[#111827] rounded-2xl sm:rounded-3xl p-3 sm:p-5 shadow-sm border border-gray-100 dark:border-slate-700 flex items-center gap-3 sm:gap-4">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-fuchsia-500 to-purple-600 flex items-center justify-center shadow-md">
                <Ticket className="text-white" size={20} />
              </div>
              <div>
                <h2 className="text-3xl font-bold text-[#111827] dark:text-white">{withTicketCount}</h2>
                <p className="text-gray-500 dark:text-slate-300 text-sm">With Ticket</p>
              </div>
            </div>
          </div>

          {/* SEARCH + FILTER */}
          <div className="bg-white dark:bg-[#111827] rounded-3xl p-5 shadow-sm border border-gray-100 dark:border-slate-700 mb-6">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div className="relative w-full lg:max-w-xl">
                <Search
                  size={18}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-slate-500"
                />
                <input
                  type="text"
                  placeholder="Search notifications..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full bg-[#F9FAFB] dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-2xl py-3 pl-11 pr-4 outline-none focus:ring-2 focus:ring-blue-500 dark:text-slate-300 dark:placeholder-slate-500"
                />
              </div>

              <div ref={sortDropdownRef} className="relative z-20 self-start">
                <button
                  onClick={() => setOpenSort(!openSort)}
                  className="w-11 h-11 flex items-center justify-center rounded-xl border border-gray-300 dark:border-white/80 bg-white dark:bg-[#1E293B] text-gray-700 dark:text-white hover:bg-gray-50 dark:hover:bg-[#334155] focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-white/70 transition"
                  aria-label="Filter and sort notifications"
                  aria-expanded={openSort}
                >
                  <Funnel size={18} className="text-gray-700 dark:text-white transition-all duration-300 hover:scale-110 hover:rotate-6 hover:text-blue-500 dark:hover:text-blue-300" />
                </button>

                {openSort && (
                  <div className="absolute left-0 top-full mt-2 w-40 sm:left-auto sm:right-0 bg-white dark:bg-[#0F172A] rounded-xl shadow-lg border border-gray-200 dark:border-white/40 z-50 overflow-hidden">
                    {sortOptions.map((opt) => (
                      <button
                        key={opt}
                        onClick={() => {
                          setSelectedSort(opt);
                          setOpenSort(false);
                        }}
                        className={`w-full text-left px-4 py-3 text-sm transition ${
                          selectedSort === opt
                            ? "bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400"
                            : "text-gray-700 dark:text-[#99A1AF] hover:bg-gray-50 dark:hover:bg-[#1E293B]"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* TABS */}
            <div className="flex flex-wrap gap-3 mt-5">
              {tabs.map((tab) => (
                <button
                  key={tab}
                  onClick={() => {
                    setSelectedTab(tab);
                    setActiveId(null);
                  }}
                  className={`px-4 py-2 rounded-full text-sm font-medium transition ${
                    selectedTab === tab
                      ? "bg-blue-600 text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                  }`}
                >
                  {tab}
                  <span
                    className={`ml-1 text-xs px-2 py-0.5 rounded-full ${
                      selectedTab === tab
                        ? "bg-white/20 text-white"
                        : "bg-white text-gray-500 dark:bg-[#E5E7EB] dark:text-[#4A5565]"
                    }`}
                  >
                    {getTabCount(tab)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* MAIN CONTENT - REST OF YOUR EXISTING JSX */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {/* LEFT LIST - Same as your existing code */}
            <div className="bg-white dark:bg-[#111827] rounded-3xl shadow-sm border border-gray-100 dark:border-slate-700 overflow-hidden">
              <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 dark:border-slate-700">
                <h2 className="font-semibold text-lg text-[#111827] dark:text-white">
                  {filteredNotifications.length} notifications
                </h2>
                <button
                  onClick={() => setIsViewAll(true)}
                  className="text-blue-600 dark:text-blue-400 text-sm font-medium hover:underline"
                >
                  View All
                </button>
              </div>

              <div>
                {filteredNotifications.length > 0 ? (
                  filteredNotifications.slice(0, 4).map((item) => (
                    <div
                      key={item.id}
                      onClick={() => handleSelect(item.id)}
                      className={`flex items-start gap-4 px-6 py-5 border-b border-gray-100 dark:border-slate-700 cursor-pointer transition ${
                        activeId === item.id
                          ? "bg-blue-50 border-l-4 border-l-blue-500 dark:bg-blue-900/20 dark:border-l-blue-400"
                          : "hover:bg-gray-50 dark:hover:bg-slate-800"
                      }`}
                    >
                      <div className="w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center bg-gray-100 dark:bg-gray-800">
                        {getIcon(item.type)}
                      </div>

                      <div className="min-w-0 flex-1">
                        <h3 className="font-semibold text-[#111827] dark:text-white text-base">
                          {item.title}
                        </h3>
                        <p className="text-sm text-gray-500 dark:text-slate-300 mt-1">
                          {item.message}
                        </p>
                        <div className="flex flex-wrap gap-2 mt-3">
                          <span className="text-xs px-3 py-1 rounded-full font-medium bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400 border border-blue-100 dark:border-blue-800/30">
                            {item.type}
                          </span>
                          {item.ticket && (
                            <span className="text-xs px-3 py-1 rounded-full bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300 font-medium border border-gray-200 dark:border-slate-700">
                              {item.ticket}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col items-end justify-between min-h-[70px]">
                        <div className="flex items-center gap-2 text-sm text-gray-400 dark:text-slate-400">
                          <span className="whitespace-nowrap">{item.time_ago}</span>
                          {item.is_read ? (
                            <span className="w-2 h-2 shrink-0" />
                          ) : (
                            <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                          )}
                        </div>
                        <ChevronRight size={18} className="text-gray-300 dark:text-slate-500 mt-3" />
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="py-16 text-center text-gray-400 dark:text-slate-400">
                    No notifications found
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT DETAIL PANEL */}
            <div className="bg-white dark:bg-[#111827] rounded-3xl shadow-sm border border-gray-100 dark:border-slate-700 min-h-[650px] flex items-center justify-center p-6">
              {activeNotification ? (
                <div className="w-full">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
                    <div>
                      <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-3">Notification Detail</h3>
                      <div className="flex flex-wrap gap-2">
                        <span className="text-xs px-3 py-1 rounded-full font-semibold bg-gray-100 dark:bg-gray-800">
                          {activeNotification.type}
                        </span>
                        <span className={`text-xs px-3 py-1 rounded-full font-semibold ${activeNotification.is_read ? "bg-green-100 text-green-600" : "bg-red-100 text-red-600"}`}>
                          {activeNotification.is_read ? "Read" : "Unread"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[30px] border border-blue-100/70 bg-blue-50/80 dark:border-blue-800/50 dark:bg-blue-900/15 p-6 mb-6">
                    <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4 bg-gray-100 dark:bg-gray-800">
                      {getIcon(activeNotification.type)}
                    </div>
                    <h2 className="text-2xl font-bold text-[#111827] dark:text-white mb-3">
                      {activeNotification.title}
                    </h2>
                    <p className="text-gray-600 dark:text-slate-300 leading-7">
                      {activeNotification.message}
                    </p>
                  </div>

                  <div className="grid gap-4 mb-6">
                    <div className="rounded-3xl bg-[#F9FAFB] dark:bg-slate-800 border border-gray-100 dark:border-slate-700 p-5">
                      <p className="text-xs uppercase tracking-[0.25em] text-gray-500 dark:text-slate-400 mb-3">
                        Received
                      </p>
                      <p className="text-sm text-[#111827] dark:text-white font-semibold">
                        {formatNotificationReceivedTime(activeNotification.created_at)}
                      </p>
                      <p className="text-sm text-gray-500 dark:text-slate-400 mt-2">
                        {activeNotification.time_ago}
                      </p>
                    </div>

                    {activeNotification.ticket && (
                      <div className="rounded-3xl border border-blue-100 dark:border-blue-800/50 bg-white dark:bg-[#111827] p-5">
                        <p className="text-xs uppercase tracking-[0.25em] text-blue-600 dark:text-blue-300 mb-3">
                          Related Ticket
                        </p>
                        <p className="text-base font-semibold text-[#111827] dark:text-white">
                          {activeNotification.ticket}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-3">
                    {!activeNotification.is_read ? (
                      <button
                        onClick={handleMarkAsRead}
                        className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-2xl flex items-center gap-2 font-medium"
                      >
                        <Mail size={18} />
                        Mark as Read
                      </button>
                    ) : (
                      <button
                        onClick={() => handleMarkAsUnread(activeNotification.id)}
                        className="bg-gray-200 dark:bg-slate-700 hover:bg-gray-300 dark:hover:bg-slate-600 text-[#111827] dark:text-white px-5 py-3 rounded-2xl flex items-center gap-2 font-medium"
                      >
                        <Mail size={18} />
                        Mark as Unread
                      </button>
                    )}

                    <button
                      onClick={() => handleOpenConfirm("delete", activeNotification?.id)}
                      className="bg-red-500 hover:bg-red-600 text-white px-5 py-3 rounded-2xl flex items-center gap-2 font-medium"
                    >
                      <Trash2 size={18} />
                      Delete
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-center px-6">
                  <div className="w-24 h-24 rounded-3xl bg-[#F1F5F9] dark:bg-[#1E293B] flex items-center justify-center mb-6 shadow-inner">
                    <Bell className="text-gray-300 dark:text-[#64748B]" size={40} strokeWidth={1.5} />
                  </div>
                  <h2 className="text-xl font-semibold text-[#475569] dark:text-white mb-2">
                    Select a notification
                  </h2>
                  <p className="text-sm text-[#94A3B8] dark:text-[#99A1AF] max-w-xs leading-6">
                    Click on any notification in the list to view its full details and take action.
                  </p>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* DELETE/CLEAR CONFIRMATION MODAL */}
      {confirmModal.open && confirmModal.type === "delete" && (
        <DeletePopup
          onClose={() =>
            setConfirmModal({
              open: false,
              type: "delete",
              targetId: null,
            })
          }
          onConfirm={handleConfirmAction}
        />
      )}

      {confirmModal.open && confirmModal.type === "clear" && (
        <ClearAllPopup
          onClose={() =>
            setConfirmModal({
              open: false,
              type: "delete",
              targetId: null,
            })
          }
          onConfirm={handleConfirmAction}
        />
      )}
    </div>
  );
}
