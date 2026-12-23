import { motion } from "framer-motion";
import {
  Bell,
  Mail,
  Info,
  Files,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Users,
  Workflow,
  Cpu,
  Clock,
  ArrowRight,
  CircleAlert,
  CircleCheck,
  Network,
  Search,
} from "lucide-react";
import { useRef, useState, useEffect } from "react";
import api from "../../utils/axiosConfig";
import toast from "../../components/toast";
import { NotificationTicketDetails } from "./TicketManagement";

export default function NotificationsPage() {
  const [loading, setLoading] = useState(true);
  const [selectedNotificationId, setSelectedNotificationId] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    unread: 0,
    warning: 0,
    success: 0,
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState("All");
  const [selectedItems, setSelectedItems] = useState([]);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [sortOrder, setSortOrder] = useState("newest");
  const PAGE_SIZE = 10;

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, activeFilter, sortOrder]);

  const scrollRef = useRef(null);
  const scrollTrackRef = useRef(null);
  const dragRef = useRef(null);
  const [thumbTop, setThumbTop] = useState(0);
  const [thumbHeight, setThumbHeight] = useState(80);
  const currentUser = JSON.parse(localStorage.getItem("user") || "null");

  // Fetch notifications on mount
  useEffect(() => {
    fetchNotifications();
    fetchStats();
  }, []);

  // Keep relative labels current while the notification page stays open.
  useEffect(() => {
    const interval = setInterval(() => {
      setNotifications(current => current.map(notification => ({
        ...notification,
        time: formatTimeAgo(notification.createdAt),
      })));
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  // Fetch notifications
  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const response = await api.get("/admin/notifications");
      const data = response.data || [];
      
      // Format notifications
      const formatted = data.map((notif) => ({
        id: notif.id,
        title: notif.title || "Notification",
        desc: notif.message || "",
        time: formatTimeAgo(notif.created_at),
        createdAt: notif.created_at,
        unread: !notif.is_read || false,
        type: notif.type || "info",
        icon: getIconForType(notif.type),
        category: notif.category || "general",
        bg: notif.is_read ? "bg-white dark:bg-[#0F172A]" : getBgForType(notif.type),
        link: getLinkForCategory(notif.category),
        tags: notif.tags || [],
      }));
      
      setNotifications(formatted);
    } catch (error) {
      console.error("Error fetching notifications:", error);
      toast.error("Error", "Failed to load notifications");
    } finally {
      setLoading(false);
    }
  };

  // Fetch stats
  const fetchStats = async () => {
    try {
      const response = await api.get("/admin/notifications/stats");
      setStats(response.data);
    } catch (error) {
      console.error("Error fetching stats:", error);
    }
  };

  // Get icon based on type
  const getIconForType = (type) => {
    const iconMap = {
      info: Info,
      warning: AlertTriangle,
      success: CheckCircle,
      error: XCircle,
      critical: CircleAlert,
    };
    return iconMap[type] || Info;
  };

  // Get background color based on type
  const getBgForType = (type) => {
    const bgMap = {
      info: "bg-[#EAF2FF] dark:bg-[#1E293B]",
      warning: "bg-[#FFF6E6] dark:bg-[#1E293B]",
      success: "bg-[#E6F7F0] dark:bg-[#1E293B]",
      error: "bg-[#FFE8E8] dark:bg-[#1E293B]",
      critical: "bg-[#FFE8E8] dark:bg-[#1E293B]",
    };
    return bgMap[type] || "bg-white dark:bg-[#0F172A]";
  };

  // Get link based on category
  const getLinkForCategory = (category) => {
    const linkMap = {
      workflow: "Execution History",
      sla: "SLA Tracking",
      api: "API Integrations",
      user: "User Management",
      system: "System Analytics",
      ticket: "Ticket Management",
    };
    return linkMap[category] || "View Details";
  };

  // Get tags for notification
  const getTagsForNotification = (notif) => {
    const tags = [];
    
    // Type tag
    const typeMap = {
      info: { label: "Info", type: "info" },
      warning: { label: "Warning", type: "warning" },
      success: { label: "Success", type: "success" },
      error: { label: "Error", type: "error" },
      critical: { label: "Critical", type: "error" },
    };
    if (typeMap[notif.type]) {
      tags.push(typeMap[notif.type]);
    }
    
    // Category tag
    const categoryMap = {
      workflow: { label: "Workflow", type: "workflow", icon: Workflow },
      sla: { label: "SLA", type: "sla", icon: Clock },
      api: { label: "API", type: "api", icon: Network },
      user: { label: "User", type: "user", icon: Users },
      system: { label: "System", type: "system", icon: Cpu },
      ticket: { label: "Ticket", type: "ticket", icon: Files },
    };
    if (categoryMap[notif.category]) {
      tags.push(categoryMap[notif.category]);
    }
    
    return tags;
  };

  // Format time ago
  const formatTimeAgo = (dateString) => {
    if (!dateString) return "Just now";
    try {
      let timestamp = String(dateString).trim();
      if (!timestamp.includes("T")) {
        timestamp = timestamp.replace(" ", "T");
      }
      if (!/(?:Z|[+-]\d{2}:?\d{2})$/i.test(timestamp)) {
        timestamp += "Z";
      }
      const date = new Date(timestamp);
      if (Number.isNaN(date.getTime())) return "Just now";
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();

      // If created within last 60s or negative due to timezone skew/clock difference, show "Just now"
      if (diffMs <= 60000 || diffMs < 0) return "Just now";

      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffMins < 1) return "Just now";
      if (diffMins < 60) return `${diffMins} min ago`;
      if (diffHours < 24) return `${diffHours} hour${diffHours === 1 ? "" : "s"} ago`;
      if (diffDays < 7) return `${diffDays} day${diffDays === 1 ? "" : "s"} ago`;
      return date.toLocaleDateString();
    } catch (e) {
      return "Just now";
    }
  };

  // Select the notification for the detail panel and mark it as read when needed.
  const handleNotificationRowClick = async (n) => {
    setSelectedNotificationId(n.id);
    if (n.unread) {
      await markAsRead(n.id);
    }
  };

  // Mark notification as read
  const markAsRead = async (notificationId, e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    try {
      await api.put(`/admin/notifications/${notificationId}/read`);
      window.dispatchEvent(new CustomEvent("notification_update"));
      setNotifications(prev =>
        prev.map(n =>
          n.id === notificationId ? { ...n, unread: false, bg: "bg-white dark:bg-[#0F172A]" } : n
        )
      );
      // Update stats
      setStats(prev => ({
        ...prev,
        unread: Math.max(0, prev.unread - 1),
      }));
    } catch (error) {
      console.error("Error marking notification as read:", error);
    }
  };

  // Mark all as read
  const markAllAsRead = async (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setIsUpdating(true);
    try {
      await api.put("/admin/notifications/read-all");
      window.dispatchEvent(new CustomEvent("notification_update"));
      setNotifications(prev =>
        prev.map(n => ({ ...n, unread: false, bg: "bg-white dark:bg-[#0F172A]" }))
      );
      setStats(prev => ({ ...prev, unread: 0 }));
      toast.success("Success", "All notifications marked as read");
    } catch (error) {
      console.error("Error marking all as read:", error);
      toast.error("Error", "Failed to mark all as read");
    } finally {
      setIsUpdating(false);
    }
  };

  // Delete notification
  const deleteNotification = async (notificationId) => {
    try {
      await api.delete(`/admin/notifications/${notificationId}`);
      window.dispatchEvent(new CustomEvent("notification_update"));
      setNotifications(prev => prev.filter(n => n.id !== notificationId));
      setSelectedNotificationId((current) => current === notificationId ? null : current);
      // Update stats
      fetchStats();
      toast.success("Success", "Notification deleted");
    } catch (error) {
      console.error("Error deleting notification:", error);
      toast.error("Error", "Failed to delete notification");
    }
  };

  // Clear read notifications
  const clearReadNotifications = async () => {
    try {
      await api.delete("/admin/notifications/clear-read");
      window.dispatchEvent(new CustomEvent("notification_update"));
      setNotifications(prev => prev.filter(n => n.unread));
      setSelectedNotificationId((current) => {
        const selected = notifications.find((notification) => notification.id === current);
        return selected && !selected.unread ? null : current;
      });
      // Update stats
      fetchStats();
      toast.success("Success", "Read notifications cleared");
    } catch (error) {
      console.error("Error clearing read notifications:", error);
      toast.error("Error", "Failed to clear read notifications");
    }
  };

  // Handle scroll
  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;

    const arrowSize = 16;
    const padding = 12;
    const totalOffset = arrowSize * 2 + padding;
    const trackHeight = el.clientHeight - totalOffset;
    const maxScroll = el.scrollHeight - el.clientHeight;
    const scrollRatio = maxScroll > 0 ? el.scrollTop / maxScroll : 0;
    const thumbH = Math.max((el.clientHeight / el.scrollHeight) * trackHeight, 40);
    let top = scrollRatio * (trackHeight - thumbH);
    top = Math.max(0, Math.min(top, trackHeight - thumbH));

    setThumbHeight(thumbH);
    setThumbTop(top);
  };

  const setScrollFromPointer = (clientY, dragOffset) => {
    const el = scrollRef.current;
    const track = scrollTrackRef.current;
    if (!el || !track) return;

    const trackHeight = track.clientHeight - 12;
    const maxThumbTop = Math.max(0, trackHeight - thumbHeight);
    const trackRect = track.getBoundingClientRect();
    const top = Math.max(
      0,
      Math.min(clientY - trackRect.top - 6 - dragOffset, maxThumbTop)
    );
    const maxScroll = el.scrollHeight - el.clientHeight;

    el.scrollTop = maxThumbTop > 0 ? (top / maxThumbTop) * maxScroll : 0;
  };

  const handleScrollbarPointerDown = (event) => {
    if (event.button !== 0) return;
    setScrollFromPointer(event.clientY, thumbHeight / 2);
  };

  const handleThumbPointerDown = (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();

    const thumbRect = event.currentTarget.getBoundingClientRect();
    dragRef.current = {
      pointerId: event.pointerId,
      offset: event.clientY - thumbRect.top,
    };
    scrollTrackRef.current?.setPointerCapture(event.pointerId);
  };

  const handleScrollbarPointerMove = (event) => {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    setScrollFromPointer(event.clientY, dragRef.current.offset);
  };

  const handleScrollbarPointerUp = (event) => {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (scrollTrackRef.current?.hasPointerCapture(event.pointerId)) {
      scrollTrackRef.current.releasePointerCapture(event.pointerId);
    }
  };

  const handleScrollbarWheel = (event) => {
    const el = scrollRef.current;
    if (!el) return;
    event.preventDefault();
    el.scrollBy({ top: event.deltaY, behavior: "auto" });
  };

  const scrollStep = 80;
  const scrollUp = () => scrollRef.current?.scrollBy({ top: -scrollStep, behavior: "smooth" });
  const scrollDown = () => scrollRef.current?.scrollBy({ top: scrollStep, behavior: "smooth" });

  // Filter notifications
  const filteredNotifications = notifications.filter((n) => {
  const matchesSearch =
    n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    n.desc.toLowerCase().includes(searchQuery.toLowerCase());

  const matchesFilter =
    activeFilter === "All" ||
    (activeFilter === "Unread" && n.unread) ||
    (Array.isArray(n.tags) &&
      n.tags.some(
        tag => tag.label.toLowerCase() === activeFilter.toLowerCase()
      ));

  return matchesSearch && matchesFilter;
}).sort((a, b) => {
  const dateA = new Date(a.createdAt).getTime();
  const dateB = new Date(b.createdAt).getTime();
  return sortOrder === "newest" ? dateB - dateA : dateA - dateB;
});

  const totalPages = Math.ceil(filteredNotifications.length / PAGE_SIZE) || 1;
  const safeCurrentPage = Math.min(currentPage, totalPages);
  
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const startIndex = (safeCurrentPage - 1) * PAGE_SIZE;
  const endIndex = Math.min(startIndex + PAGE_SIZE, filteredNotifications.length);
  const paginatedNotifications = filteredNotifications.slice(startIndex, endIndex);

  const readCount = notifications.filter((n) => !n.unread).length;
  const selectedNotification = notifications.find((n) => n.id === selectedNotificationId);
  const selectedTitle = (selectedNotification?.title || "").toLowerCase();
  const selectedDesc = (selectedNotification?.desc || "").toLowerCase();
  const selectedIsTicket = Boolean(selectedNotification) && (
    selectedNotification.category?.toLowerCase() === "ticket" ||
    selectedNotification.type?.toLowerCase() === "ticket" ||
    selectedTitle.includes("ticket") ||
    selectedDesc.includes("ticket")
  );
  const selectedTicketIdText = selectedIsTicket
    ? `${selectedNotification.title || ""}\n${selectedNotification.desc || ""}`.match(/#(\d+)\b/)?.[1]
    : null;
  const selectedTicketId = Number(selectedTicketIdText);

  // Stats cards
  const cards = [
    { title: "Total", value: stats.total, icon: <Files className="text-blue-600" />, bg: "bg-blue-100" },
    { title: "Unread", value: stats.unread, icon: <Mail className="text-orange-500" />, bg: "bg-orange-100" },
    { title: "Warning", value: stats.warning, icon: <CircleAlert className="text-red-500" />, bg: "bg-red-100" },
    { title: "Success", value: stats.success, icon: <CircleCheck className="text-green-500" />, bg: "bg-green-100" },
  ];

  if (loading) {
    return (
      <div className="w-full flex justify-center items-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-500 dark:text-gray-400">Loading notifications...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <style>
        {`
          .hide-scrollbar::-webkit-scrollbar { display: none; }
          .hide-scrollbar { scrollbar-width: none; }
        `}
      </style>

      <div className="min-h-screen w-full overflow-x-hidden space-y-6 px-2 sm:px-2 lg:px-2 xl:px-2 pb-8 pt-4 bg-[#F8FAFC] dark:bg-[#0F172A] transition-all duration-300">
        {/* HEADER */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6"
        >
          <h1 className="text-2xl xl:text-3xl font-semibold flex items-center gap-2 dark:text-white">
            <Bell className="text-blue-600 dark:text-blue-400" />
            Notifications
          </h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">
            Get real-time updates on all important activities
          </p>
        </motion.div>

        {/* CARDS */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5 mb-6">
          {cards.map((card, i) => (
            <motion.div
              key={i}
              whileHover={{ scale: 1.03 }}
              className="bg-white dark:bg-[#0F172A] border dark:border-gray-700 rounded-2xl p-5 shadow-sm flex justify-between items-center"
            >
              <div>
                <p className="text-2xl font-bold dark:text-white">{card.value}</p>
                <p className="text-gray-500 dark:text-gray-400 text-sm">{card.title}</p>
              </div>
              <div className={`w-12 h-12 flex items-center justify-center rounded-xl ${card.bg}`}>
                {card.icon}
              </div>
            </motion.div>
          ))}
        </div>

        {/* MAIN CONTAINER */}
        <div className="bg-white dark:bg-[#0F172A] border dark:border-gray-700 rounded-2xl shadow-sm overflow-hidden">
          {/* SEARCH + FILTER */}
          <div className="flex flex-wrap gap-3 items-center p-4 border-b dark:border-gray-700">
            <div className="flex-1 min-w-[200px] relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search notifications..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border dark:border-gray-600 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-[#1E293B] text-gray-900 dark:text-gray-100"
              />
            </div>

            {["All", "Unread", "Workflow", "SLA", "API", "User", "System", "Ticket"].map(
              (btn) => (
                <button
                  key={btn}
                  onClick={() => setActiveFilter(btn)}
                  className={`px-4 py-1.5 rounded-full text-sm transition ${
                    activeFilter === btn
                      ? "bg-blue-600 text-white"
                      : "bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 dark:text-gray-300"
                  }`}
                >
                  {btn}
                </button>
              )
            )}
            
            <div className="ml-auto flex items-center">
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="px-3 py-1.5 border dark:border-gray-600 rounded-full outline-none text-sm bg-white dark:bg-[#1E293B] text-gray-700 dark:text-gray-300 cursor-pointer focus:ring-2 focus:ring-blue-500"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
              </select>
            </div>
          </div>

          {/* SELECT BAR */}
          <div className="flex items-center gap-2 px-4 py-2 border-b dark:border-gray-700 text-sm">
            <input
              type="checkbox"
              onChange={(e) => {
                if (e.target.checked) {
                  setSelectedItems(filteredNotifications.map(n => n.id));
                } else {
                  setSelectedItems([]);
                }
              }}
              className="w-4 h-4 rounded border-gray-300 dark:border-gray-600 dark:bg-[#1E293B] cursor-pointer"
            />
            <span className="text-gray-500 dark:text-gray-400">
              Select all {filteredNotifications.length}
            </span>
            {selectedItems.length > 0 && (
              <button
                onClick={() => setShowDeleteConfirm(true)}
                className="ml-auto text-red-500 font-medium hover:underline"
              >
                Delete Selected ({selectedItems.length})
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 p-4">
            <div className="min-w-0">
          {/* NOTIFICATIONS LIST */}
          <div className="relative overflow-hidden">
            <div
              ref={scrollRef}
              onScroll={handleScroll}
              className="max-h-[500px] overflow-y-auto scroll-smooth hide-scrollbar"
            >
              {paginatedNotifications.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  <Bell className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                  <p>No notifications found</p>
                </div>
              ) : (
                paginatedNotifications.map((n) => {
                  const Icon = n.icon;
                  return (
                    <div
                      key={n.id}
                      onClick={() => handleNotificationRowClick(n)}
                      className={`flex items-start gap-4 px-4 py-4 border-b dark:border-gray-700 cursor-pointer transition-all duration-200 ${
                        selectedNotificationId === n.id
                          ? "bg-blue-50/80 dark:bg-blue-900/40 border-l-4 border-l-blue-600 dark:border-l-blue-400 font-medium"
                          : n.unread
                          ? "bg-blue-50/30 dark:bg-slate-800/30"
                          : "bg-white dark:bg-[#0F172A]"
                      } hover:bg-blue-50/50 dark:hover:bg-slate-800/50`}
                    >
                      {/* LEFT SIDE */}
                      <div className="flex items-start gap-2 pt-1">
                        {n.unread && (
                          <div className="w-2 h-2 bg-blue-600 rounded-full mt-[8px]" />
                        )}
                        <input
                          type="checkbox"
                          checked={selectedItems.includes(n.id)}
                          onChange={() => {
                            setSelectedItems(prev =>
                              prev.includes(n.id)
                                ? prev.filter(id => id !== n.id)
                                : [...prev, n.id]
                            );
                          }}
                          className="w-4 h-4 rounded border-gray-300 cursor-pointer"
                        />
                      </div>

                      {/* ICON */}
                      <div
                        className={`w-10 h-10 flex items-center justify-center rounded-full border ${
                          n.type === "info"
                            ? "border-blue-200 bg-blue-50"
                            : n.type === "warning"
                            ? "border-yellow-200 bg-yellow-50"
                            : n.type === "success"
                            ? "border-green-200 bg-green-50"
                            : "border-red-200 bg-red-50"
                        }`}
                      >
                        <Icon
                          className={`w-5 h-5 ${
                            n.type === "info"
                              ? "text-blue-600"
                              : n.type === "warning"
                              ? "text-yellow-600"
                              : n.type === "success"
                              ? "text-green-600"
                              : "text-red-600"
                          }`}
                        />
                      </div>

                      {/* CONTENT */}
                      <div className="flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-medium dark:text-white">{n.title}</p>

                          {n.tags.map((tag, idx) => {
                            const TagIcon = tag.icon;
                            return (
                              <span
                                key={idx}
                                className={`flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-md ${
                                  tag.type === "info"
                                    ? "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400"
                                    : tag.type === "warning"
                                    ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400"
                                    : tag.type === "success"
                                    ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                                    : tag.type === "error"
                                    ? "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400"
                                    : tag.type === "workflow"
                                    ? "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400"
                                    : tag.type === "api"
                                    ? "bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400"
                                    : tag.type === "user"
                                    ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                                    : tag.type === "system"
                                    ? "bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-300"
                                    : "bg-gray-100 text-gray-600 dark:bg-[#0F172A] dark:text-gray-400"
                                }`}
                              >
                                {TagIcon && <TagIcon className="w-3 h-3" />}
                                {tag.label}
                              </span>
                            );
                          })}
                        </div>

                        <p className="text-sm text-gray-500 dark:text-gray-400">{n.desc}</p>

                        <div className="flex items-center gap-4 text-[13px] text-gray-400 mt-1.5">
                          <span className="flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5" />
                            {n.time}
                          </span>

                          {n.unread && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                markAsRead(n.id);
                              }}
                              className="text-blue-600 text-xs hover:underline"
                            >
                              Mark as read
                            </button>
                          )}

                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteNotification(n.id);
                            }}
                            className="text-red-500 text-xs hover:underline"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* CUSTOM SCROLLBAR */}
            {notifications.length > 0 && (
              <div
                className="absolute right-2 top-0 bottom-0 w-[17px] flex flex-col items-center"
                onWheel={handleScrollbarWheel}
              >
                <div className="w-full h-full bg-[#6b7280] rounded-[30px] flex flex-col items-center py-0">
                  <button
                    onClick={scrollUp}
                    className="text-white text-[10px] h-[16px] flex items-center justify-center"
                  >
                    ▲
                  </button>
                  <div
                    ref={scrollTrackRef}
                    onPointerDown={handleScrollbarPointerDown}
                    onPointerMove={handleScrollbarPointerMove}
                    onPointerUp={handleScrollbarPointerUp}
                    onPointerCancel={handleScrollbarPointerUp}
                    className="flex-1 w-full relative flex items-center justify-center px-[4px] py-[6px]"
                  >
                    <div
                      onPointerDown={handleThumbPointerDown}
                      className="absolute w-[6px] bg-blue-500 rounded-[30px] transition-all duration-75"
                      style={{
                        height: `${thumbHeight}px`,
                        top: `${thumbTop + 6}px`,
                        touchAction: "none",
                        cursor: "ns-resize",
                      }}
                    />
                  </div>
                  <button
                    onClick={scrollDown}
                    className="text-white text-[10px] h-[16px] flex items-center justify-center"
                  >
                    ▼
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-between items-center px-4 py-3 border-t dark:border-gray-700 text-sm">
            <div className="flex items-center gap-4">
              <p className="text-gray-400 dark:text-gray-500">
                {filteredNotifications.length > 0
                  ? `Showing ${startIndex + 1}–${endIndex} of ${filteredNotifications.length} notifications`
                  : `Showing 0 notifications`}
              </p>
              {totalPages > 1 && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={safeCurrentPage === 1}
                    className={`px-2 py-1 rounded text-xs font-medium transition ${
                      safeCurrentPage === 1
                        ? "text-gray-300 dark:text-gray-600 cursor-not-allowed"
                        : "text-blue-600 bg-blue-50 dark:bg-blue-900/30 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/50"
                    }`}
                  >
                    Previous
                  </button>
                  <span className="text-gray-500 dark:text-gray-400 text-xs">
                    Page {safeCurrentPage} of {totalPages}
                  </span>
                  <button
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    disabled={safeCurrentPage === totalPages}
                    className={`px-2 py-1 rounded text-xs font-medium transition ${
                      safeCurrentPage === totalPages
                        ? "text-gray-300 dark:text-gray-600 cursor-not-allowed"
                        : "text-blue-600 bg-blue-50 dark:bg-blue-900/30 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/50"
                    }`}
                  >
                    Next
                  </button>
                </div>
              )}
            </div>

            <div className="flex gap-4 font-medium">
              <button
                onClick={markAllAsRead}
                disabled={isUpdating || stats.unread === 0}
                className={`transition-colors ${
                  stats.unread === 0
                    ? "text-gray-400 cursor-not-allowed"
                    : "text-blue-600 hover:text-blue-700"
                }`}
              >
                {isUpdating ? "Updating..." : "Mark all read"}
              </button>

              <button
                onClick={clearReadNotifications}
                className={`transition-colors ${
                  readCount === 0
                    ? "text-gray-400 cursor-not-allowed"
                    : "text-red-500 hover:text-red-600"
                }`}
                disabled={readCount === 0}
              >
                Clear read ({readCount})
              </button>
            </div>
          </div>
            </div>

            <section className="min-w-0 min-h-[500px] rounded-2xl border border-gray-100 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-[#111827]">
              {selectedNotification ? (
                <div className="space-y-5">
                  <div>
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                        {selectedIsTicket ? "Ticket Notification" : "Notification Detail"}
                      </span>
                      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        selectedNotification.unread
                          ? "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-300"
                          : "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-300"
                      }`}>
                        {selectedNotification.unread ? "Unread" : "Read"}
                      </span>
                    </div>
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                      {selectedNotification.title}
                    </h2>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-600 dark:text-gray-300">
                      {selectedNotification.desc}
                    </p>
                    <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
                      Received: {selectedNotification.createdAt
                        ? new Date(selectedNotification.createdAt).toLocaleString()
                        : selectedNotification.time}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3 border-b border-gray-100 pb-4 dark:border-gray-700">
                    {selectedNotification.unread && (
                      <button
                        onClick={() => markAsRead(selectedNotification.id)}
                        className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                      >
                        Mark as Read
                      </button>
                    )}
                    <button
                      onClick={() => deleteNotification(selectedNotification.id)}
                      className="rounded-lg bg-red-500 px-4 py-2 text-sm font-medium text-white hover:bg-red-600"
                    >
                      Delete
                    </button>
                  </div>

                  {selectedIsTicket && (
                    Number.isSafeInteger(selectedTicketId) && selectedTicketId > 0 ? (
                      <NotificationTicketDetails
                        key={`${selectedNotification.id}-${selectedTicketId}`}
                        ticketId={selectedTicketId}
                        currentUser={currentUser}
                      />
                    ) : (
                      <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-900/20 dark:text-amber-300">
                        Ticket details could not be opened because this notification does not contain a valid ticket ID.
                      </p>
                    )
                  )}
                </div>
              ) : (
                <div className="flex min-h-[450px] flex-col items-center justify-center text-center">
                  <Bell className="mb-4 text-gray-300 dark:text-gray-600" size={40} />
                  <h2 className="text-lg font-semibold text-gray-700 dark:text-white">
                    Select a notification
                  </h2>
                  <p className="mt-2 max-w-xs text-sm text-gray-500 dark:text-gray-400">
                    Choose a notification from the list to view its details.
                  </p>
                </div>
              )}
            </section>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/30 dark:bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <motion.div
            className="bg-white dark:bg-[#0F172A] rounded-2xl p-6 w-full max-w-sm shadow-xl relative border border-gray-200 dark:border-gray-700"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
          >
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Confirm Deletion</h3>
            <p className="text-gray-500 dark:text-gray-300 text-sm mb-6">
              Are you sure you want to delete all notifications?
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  selectedItems.forEach(id => deleteNotification(id));
                  setSelectedItems([]);
                  setShowDeleteConfirm(false);
                }}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700"
              >
                Confirm
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </>
  );
}
