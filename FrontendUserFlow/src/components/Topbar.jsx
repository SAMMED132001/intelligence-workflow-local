// import {
//   Search,
//   Bell,
//   Sun,
//   Moon,
//   User,
//   LogOut,
//   CircleCheck,
//   ChevronLeft,
//   ExternalLink,
//   Mail,
//   CheckCheck,
//   BellRing,
// } from "lucide-react";
// import { useState, useEffect, useRef } from "react";
// import logo from "../assets/dashboard/Logo.png";
// // Removed: default profile image replaced with User icon
// // import defaultProfileImg from "../assets/dashboard/profile.jpg";
// import alertIcon from "../assets/dashboard/pending.png";
// import messageIcon from "../assets/dashboard/notification.png";
// import successIcon from "../assets/dashboard/completed.png";
// import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
// import api from "../utils/axiosConfig";
import { useTranslation, localizedHeaderName, localizedHeaderStatus } from "../utils/translate";
// import { motion, AnimatePresence } from "framer-motion";
// import { useToast } from "../components/Toast";

// export default function Topbar({ darkMode, toggleTheme }) {
//   const [open, setOpen] = useState(false);
//   const [profileOpen, setProfileOpen] = useState(false);
//   const [statusOpen, setStatusOpen] = useState(false);
//   const [status, setStatus] = useState("Available");
//   const [showLogout, setShowLogout] = useState(false);
//   const [user, setUser] = useState(null);
//   // Changed: Default to null so User icon shows when no profile picture is uploaded
//   const [profileImage, setProfileImage] = useState(null);
//   const [searchQuery, setSearchQuery] = useState("");
//   const [notifications, setNotifications] = useState([]);
//   const [unreadCount, setUnreadCount] = useState(0);
//   const [loading, setLoading] = useState(false);
//   const [isLoggingOut, setIsLoggingOut] = useState(false);
//   const [activeTab, setActiveTab] = useState("unread"); // "unread" or "read"

//   const searchInputRef = useRef(null);
//   const navigate = useNavigate();
//   const location = useLocation();
//   const popupRef = useRef(null);
//   const profileRef = useRef(null);
//   const toast = useToast();

//   const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

//   const getStatusStyles = (status) => {
//     switch (status) {
//       case "Available":
//         return { text: "text-green-500", dot: "bg-green-500" };
//       case "Offline":
//         return { text: "text-red-500", dot: "bg-red-500" };
//       case "Do not disturb":
//         return { text: "text-gray-500", dot: "bg-gray-500" };
//       case "Be right back":
//         return { text: "text-yellow-500", dot: "bg-yellow-500" };
//       default:
//         return { text: "text-green-500", dot: "bg-green-500" };
//     }
//   };

//   const statusStyle = getStatusStyles(status);

//   const clearSearchInput = () => {
//     if (searchInputRef.current) {
//       searchInputRef.current.value = "";
//       setSearchQuery("");
//     }
//   };

//   useEffect(() => {
//     function handleClickOutside(e) {
//       if (
//         popupRef.current &&
//         !popupRef.current.contains(e.target) &&
//         profileRef.current &&
//         !profileRef.current.contains(e.target)
//       ) {
//         setOpen(false);
//         setProfileOpen(false);
//         setStatusOpen(false);
//       }
//     }
//     document.addEventListener("mousedown", handleClickOutside);
//     return () => document.removeEventListener("mousedown", handleClickOutside);
//   }, []);

//   useEffect(() => {
//     const savedStatus = localStorage.getItem("userStatus");
//     if (savedStatus) setStatus(savedStatus);
//   }, []);

//   // Keep transient topbar menus from surviving navigation (TC_UP_28).
//   useEffect(() => {
//     setStatusOpen(false);
//     setProfileOpen(false);
//   }, [location.pathname]);

//   useEffect(() => {
//     fetchUserData();
//     fetchNotifications();
//     fetchUnreadCount();
//   }, []);

//   useEffect(() => {
//     clearSearchInput();

//     const timer1 = setTimeout(clearSearchInput, 50);
//     const timer2 = setTimeout(clearSearchInput, 100);
//     const timer3 = setTimeout(clearSearchInput, 200);
//     const timer4 = setTimeout(clearSearchInput, 500);

//     const handleVisibilityChange = () => {
//       if (!document.hidden) {
//         clearSearchInput();
//       }
//     };

//     document.addEventListener("visibilitychange", handleVisibilityChange);
//     window.addEventListener("load", clearSearchInput);

//     const observer = new MutationObserver(() => {
//       if (
//         searchInputRef.current &&
//         searchInputRef.current.value !== searchQuery
//       ) {
//         if (
//           searchInputRef.current.value.includes("@") ||
//           (searchInputRef.current.value && !searchQuery)
//         ) {
//           clearSearchInput();
//         }
//       }
//     });

//     if (searchInputRef.current) {
//       observer.observe(searchInputRef.current, {
//         attributes: true,
//         attributeFilter: ["value"],
//       });
//     }

//     return () => {
//       clearTimeout(timer1);
//       clearTimeout(timer2);
//       clearTimeout(timer3);
//       clearTimeout(timer4);
//       document.removeEventListener("visibilitychange", handleVisibilityChange);
//       window.removeEventListener("load", clearSearchInput);
//       observer.disconnect();
//     };
//   }, []);

//   const fetchUserData = async () => {
//     try {
//       const storedUser = localStorage.getItem("user");
//       if (storedUser) {
//         const userData = JSON.parse(storedUser);
//         setUser(userData);

//         if (userData.id) {
//           const response = await api.get(`/users/${userData.id}`);
//           if (response.data.profile_picture) {
//             // Check if profile_picture already has the path
//             let imageUrl;
//             if (
//               response.data.profile_picture.startsWith("profilepic_uploads/")
//             ) {
//               // If it already has the path, use it directly
//               imageUrl = `${API_BASE_URL}/${response.data.profile_picture}`;
//             } else {
//               // If it's just the filename, add the path
//               imageUrl = `${API_BASE_URL}/profilepic_uploads/${response.data.profile_picture}`;
//             }
//             setProfileImage(imageUrl);
//           }
//         }
//       }
//     } catch (error) {
//       console.error("Error fetching user data:", error);
//     }
//   };

//   const fetchNotifications = async () => {
//     try {
//       setLoading(true);
//       const response = await api.get("/notifications/");
//       console.log("Notifications received:", response.data);

//       const formattedNotifications = response.data.map((notif) => {
//         let title = "Notification";
//         if (notif.message) {
//           if (notif.message.includes("ticket")) {
//             title = "Ticket Update";
//           } else if (notif.message.includes("Welcome")) {
//             title = "Welcome";
//           } else {
//             title = notif.message.substring(0, 30);
//           }
//         }

//         return {
//           id: notif.id,
//           title: title,
//           desc: notif.message || "New notification",
//           time: formatTimeAgo(notif.created_at),
//           unread: !notif.is_read,
//           icon: messageIcon,
//         };
//       });

//       setNotifications(formattedNotifications);
//       setUnreadCount(formattedNotifications.filter((n) => n.unread).length);
//       console.log("Formatted notifications:", formattedNotifications);
//     } catch (error) {
//       console.error("Notification fetch error:", error);
//     } finally {
//       setLoading(false);
//     }
//   };

//   const fetchUnreadCount = async () => {
//     try {
//       const response = await api.get("/notifications/unread-count");
//       setUnreadCount(response.data.unread_count);
//     } catch (error) {
//       console.log("Unread count fetch error:", error);
//     }
//   };

//   const formatTimeAgo = (dateString) => {
//     if (!dateString) return "Recently";
//     const date = new Date(dateString);
//     const now = new Date();
//     const diffMs = now - date;
//     const diffMins = Math.floor(diffMs / 60000);
//     const diffHours = Math.floor(diffMs / 3600000);
//     const diffDays = Math.floor(diffMs / 86400000);

//     if (diffMins < 1) return "Just now";
//     if (diffMins < 60) return `${diffMins} min ago`;
//     if (diffHours < 24) return `${diffHours} hour ago`;
//     return `${diffDays} day ago`;
//   };

//   const handleNotificationClick = async (notification) => {
//     console.log("Notification clicked:", notification);

//     try {
//       await api.put(`/notifications/${notification.id}/read`);
//       const updatedNotifications = notifications.map((notif) =>
//         notif.id === notification.id ? { ...notif, unread: false } : notif,
//       );
//       setNotifications(updatedNotifications);
//       setUnreadCount((prev) => Math.max(0, prev - 1));
//     } catch (error) {
//       console.error("Error marking notification as read:", error);
//     }

//     setOpen(false);
//     navigate("/notifications");
//   };

//   const handleMarkAllRead = async () => {
//     console.log("Marking all as read");

//     try {
//       await api.put("/notifications/mark-all-read");
//       const updatedNotifications = notifications.map((notif) => ({
//         ...notif,
//         unread: false,
//       }));
//       setNotifications(updatedNotifications);
//       setUnreadCount(0);

//       toast.success("All notifications marked as read", {
//         title: "Success",
//         duration: 3000,
//       });
//     } catch (error) {
//       console.error("Error marking all as read:", error);
//       toast.error("Failed to mark all as read", {
//         title: "Error",
//         duration: 3000,
//       });
//     }
//   };

//   const handleViewAll = () => {
//     console.log("Viewing all notifications");
//     setOpen(false);
//     navigate("/notifications");
//   };

//   // Updated logout function with proper API call and toast notifications
//   const handleLogout = async () => {
//     setIsLoggingOut(true);

//     try {
//       console.log("🚪 Logging out user...");

//       const response = await api.post(
//         "/auth/logout",
//         {},
//         {
//           withCredentials: true,
//         },
//       );

//       console.log("✅ Logout response:", response.data);

//       localStorage.removeItem("user");
//       localStorage.removeItem("rememberEmail");
//       localStorage.removeItem("rememberedUsername");
//       localStorage.removeItem("userStatus");
//       localStorage.removeItem("iwf_user_access_token");
//       localStorage.removeItem("iwf_user_refresh_token");

//       sessionStorage.clear();

//       toast.success("Logged out successfully! 👋", {
//         title: "See you soon!",
//         duration: 3000,
//       });

//       setShowLogout(false);

//       setTimeout(() => {
//         navigate("/login", { replace: true });
//       }, 500);
//     } catch (error) {
//       console.error("❌ Logout error:", error);

//       localStorage.clear();
//       sessionStorage.clear();

//       toast.error(
//         error.response?.data?.detail ||
//           "Logout failed. Redirecting to login...",
//         {
//           title: "Error",
//           duration: 4000,
//           action: true,
//           actionLabel: "Retry",
//           onActionClick: () => {
//             handleLogout();
//           },
//         },
//       );

//       setTimeout(() => {
//         navigate("/login", { replace: true });
//       }, 1000);
//     } finally {
//       setIsLoggingOut(false);
//     }
//   };

//   const dropdownAnimation = {
//     hidden: { opacity: 0, y: -10, scale: 0.95 },
//     visible: {
//       opacity: 1,
//       y: 0,
//       scale: 1,
//       transition: { duration: 0.25, ease: "easeOut" },
//     },
//     exit: {
//       opacity: 0,
//       y: -10,
//       scale: 0.95,
//       transition: { duration: 0.2, ease: "easeIn" },
//     },
//   };

//   // Get filtered notifications based on active tab
//   const getFilteredNotifications = () => {
//     if (activeTab === "unread") {
//       return notifications.filter((n) => n.unread);
//     } else {
//       return notifications.filter((n) => !n.unread);
//     }
//   };

//   const filteredNotifications = getFilteredNotifications();

//   return (
//     // Responsive: Adjusted topbar height and padding for mobile
//     <div
//       className={`fixed top-0 left-0 right-0 h-[64px] sm:h-[81px] px-3 sm:px-6 flex justify-between items-center z-10 transition-colors duration-300
// rounded-b-[30px]
//         ${
//           darkMode
//             ? "bg-[#101828] border-b border-[#1E293B] text-white"
//             : "bg-white border-b border-gray-200 text-black"
//         }`}
//       style={{ fontFamily: "Inter" }}
//     >
//       {/* Responsive: Removed fixed width and added flex-shrink-0 for logo container */}
//       <div className="flex items-center gap-[12px] flex-shrink-0 h-[44px]">
//         <img
//           src={logo}
//           className="w-[36px] h-[36px] object-contain rounded-[12px]"
//           alt="logo"
//         />
//         <div className="flex flex-col justify-center leading-none">
//           <p
//             className={`text-[18px] font-semibold ${darkMode ? "text-white" : "text-blue-600"}`}
//           >
//             Support Hub
//           </p>
//           {/* Responsive: Hidden 'Team Ticketing' text on mobile screens */}
//           <p
//             className={`hidden sm:block text-[12px] mt-2 ${darkMode ? "text-slate-400" : "text-gray-600"}`}
//           >
//             Team Ticketing
//           </p>
//         </div>
//       </div>

//       {/* Responsive: Adjusted gap between right side controls for mobile */}
//       <div className="flex items-center gap-2 sm:gap-4">
//         {/* Responsive: Hidden search bar on mobile, adjusted widths for tablet and desktop */}
//         <div
//           className={`relative hidden md:flex w-[200px] lg:w-[320px] h-[42px] rounded-[12px] ${darkMode ? "bg-slate-900" : "bg-[#F5F7FB]"}`}
//         >
//           <Search
//             className={`absolute left-3 top-[11px] w-5 h-5 ${darkMode ? "text-slate-500" : "text-gray-400"}`}
//           />
//           <input
//             ref={searchInputRef}
//             type="search"
//             placeholder="Search"
//             value={searchQuery}
//             onChange={(e) => setSearchQuery(e.target.value)}
//             autoComplete="off"
//             autoCorrect="off"
//             autoCapitalize="off"
//             spellCheck="false"
//             name="search_term"
//             id="search_input"
//             data-form-type="other"
//             data-lpignore="true"
//             data-1p-ignore="true"
//             className={`w-full h-full pl-10 pr-3 rounded-[12px] bg-transparent outline-none text-[14px] ${
//               darkMode
//                 ? "text-slate-100 placeholder:text-slate-500 border border-gray-600"
//                 : "text-slate-900 placeholder:text-gray-400 border border-gray-400"
//             }`}
//             onFocus={(e) => {
//               if (
//                 e.target.value &&
//                 (e.target.value.includes("@") ||
//                   e.target.value.includes(".com"))
//               ) {
//                 e.target.value = "";
//                 setSearchQuery("");
//               }
//             }}
//           />
//         </div>

//         <button onClick={toggleTheme}>
//           {darkMode ? (
//             <Sun className="text-[#FFB900] drop-shadow-[0_0_6px_rgba(255,185,0,0.6)]" />
//           ) : (
//             <Moon className="text-gray-600" />
//           )}
//         </button>

//         {/* NOTIFICATION BELL - WITH TABS (from second version) */}
//         <div className="relative" ref={popupRef}>
//           <motion.button
//             whileTap={{ scale: 0.9 }}
//             whileHover={{ scale: 1.05 }}
//             onClick={() => {
//               setOpen(!open);
//               setProfileOpen(false);
//               setStatusOpen(false);
//               if (!open) {
//                 fetchNotifications();
//                 fetchUnreadCount();
//                 setActiveTab("unread");
//               }
//             }}
//             className={`w-[40px] h-[40px] rounded-[12px] flex justify-center items-center relative transition ${
//               darkMode
//                 ? "bg-slate-900 hover:bg-slate-800"
//                 : "bg-[#F5F7FB] hover:bg-gray-100"
//             }`}
//           >
//             <BellRing size={18} className={`shrink-0 ${darkMode ? "text-slate-200" : "text-gray-600"}`} aria-hidden="true" />
//             {unreadCount > 0 && (
//               <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] bg-red-500 text-white text-[9px] rounded-full flex items-center justify-center font-bold px-1">
//                 {unreadCount > 9 ? "9+" : unreadCount}
//               </span>
//             )}
//           </motion.button>

//           <AnimatePresence>
//             {open && (
//               <motion.div
//                 variants={dropdownAnimation}
//                 initial="hidden"
//                 animate="visible"
//                 exit="exit"
//                 // Responsive: Adjusted notification dropdown width to fit mobile screens
//                 className={`absolute right-0 mt-2 w-[calc(100vw-1.5rem)] sm:w-[320px] rounded-xl shadow-lg border overflow-hidden z-50 ${
//                   darkMode
//                     ? "bg-[#0F172A] border-slate-700"
//                     : "bg-white border-gray-100"
//                 }`}
//               >
//                 {/* Header with Tabs */}
//                 <div
//                   className={`border-b ${darkMode ? "border-slate-700" : "border-gray-100"}`}
//                 >
//                   <div className="flex items-center justify-between px-4 pt-3">
//                     <h3
//                       className={`text-[13px] font-semibold ${darkMode ? "text-white" : "text-gray-800"}`}
//                     >
//                       Notifications
//                     </h3>
//                     <div className="flex items-center gap-1">
//                       <span
//                         className={`text-[10px] ${darkMode ? "text-slate-400" : "text-gray-400"}`}
//                       >
//                         {unreadCount} unread
//                       </span>
//                     </div>
//                   </div>

//                   {/* Tabs */}
//                   <div className="flex px-4 pt-2 pb-0 gap-1">
//                     <button
//                       onClick={() => setActiveTab("unread")}
//                       className={`flex-1 py-2 text-[11px] font-medium rounded-t-lg transition relative ${
//                         activeTab === "unread"
//                           ? darkMode
//                             ? "text-blue-400"
//                             : "text-blue-600"
//                           : darkMode
//                             ? "text-slate-400 hover:text-slate-300"
//                             : "text-gray-500 hover:text-gray-700"
//                       }`}
//                     >
//                       Unread
//                       {unreadCount > 0 && (
//                         <span
//                           className={`ml-1 px-1.5 py-0.5 text-[9px] rounded-full ${
//                             activeTab === "unread"
//                               ? "bg-blue-500 text-white"
//                               : darkMode
//                                 ? "bg-slate-700 text-slate-300"
//                                 : "bg-gray-200 text-gray-600"
//                           }`}
//                         >
//                           {unreadCount}
//                         </span>
//                       )}
//                       {activeTab === "unread" && (
//                         <motion.div
//                           layoutId="activeTab"
//                           className={`absolute bottom-0 left-0 right-0 h-[2px] ${
//                             darkMode ? "bg-blue-400" : "bg-blue-600"
//                           }`}
//                         />
//                       )}
//                     </button>
//                     <button
//                       onClick={() => setActiveTab("read")}
//                       className={`flex-1 py-2 text-[11px] font-medium rounded-t-lg transition relative ${
//                         activeTab === "read"
//                           ? darkMode
//                             ? "text-blue-400"
//                             : "text-blue-600"
//                           : darkMode
//                             ? "text-slate-400 hover:text-slate-300"
//                             : "text-gray-500 hover:text-gray-700"
//                       }`}
//                     >
//                       Read
//                       {notifications.filter((n) => !n.unread).length > 0 && (
//                         <span
//                           className={`ml-1 px-1.5 py-0.5 text-[9px] rounded-full ${
//                             activeTab === "read"
//                               ? "bg-blue-500 text-white"
//                               : darkMode
//                                 ? "bg-slate-700 text-slate-300"
//                                 : "bg-gray-200 text-gray-600"
//                           }`}
//                         >
//                           {notifications.filter((n) => !n.unread).length}
//                         </span>
//                       )}
//                       {activeTab === "read" && (
//                         <motion.div
//                           layoutId="activeTab"
//                           className={`absolute bottom-0 left-0 right-0 h-[2px] ${
//                             darkMode ? "bg-blue-400" : "bg-blue-600"
//                           }`}
//                         />
//                       )}
//                     </button>
//                   </div>
//                 </div>

//                 {/* Mark all read button - only show on unread tab */}
//                 {activeTab === "unread" && unreadCount > 0 && (
//                   <div
//                     className={`px-4 py-1.5 border-b ${darkMode ? "border-slate-700" : "border-gray-100"}`}
//                   >
//                     <button
//                       onClick={handleMarkAllRead}
//                       className={`text-[10px] font-medium transition ${
//                         darkMode
//                           ? "text-blue-400 hover:text-blue-300"
//                           : "text-blue-600 hover:text-blue-700"
//                       }`}
//                     >
//                       Mark all as read
//                     </button>
//                   </div>
//                 )}

//                 {/* Notifications List */}
//                 <div
//                   className="max-h-[300px] overflow-y-auto"
//                   style={{
//                     scrollbarWidth: "none",
//                     msOverflowStyle: "none",
//                   }}
//                 >
//                   <style>{`
//                     .max-h-\\[300px\\]::-webkit-scrollbar {
//                       display: none;
//                     }
//                   `}</style>

//                   {loading ? (
//                     <div className="flex justify-center py-6">
//                       <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-500"></div>
//                     </div>
//                   ) : filteredNotifications.length === 0 ? (
//                     <div className="text-center py-8">
//                       <BellRing
//                         size={24}
//                         className={`mx-auto mb-2 ${darkMode ? "text-slate-600" : "text-gray-300"}`}
//                       />
//                       <p
//                         className={`text-[11px] ${darkMode ? "text-slate-400" : "text-gray-500"}`}
//                       >
//                         {activeTab === "unread"
//                           ? "No unread notifications"
//                           : "No read notifications"}
//                       </p>
//                     </div>
//                   ) : (
//                     filteredNotifications.slice(0, 5).map((n, i) => (
//                       <motion.div
//                         key={n.id || i}
//                         initial={{ opacity: 0, y: 3 }}
//                         animate={{ opacity: 1, y: 0 }}
//                         transition={{ delay: i * 0.02 }}
//                         onClick={() => {
//                           if (n.unread) {
//                             handleNotificationClick(n);
//                           } else {
//                             setOpen(false);
//                             navigate("/notifications");
//                           }
//                         }}
//                         className={`px-4 py-2.5 border-b cursor-pointer transition ${
//                           n.unread
//                             ? darkMode
//                               ? "bg-slate-800/30 hover:bg-slate-800/50"
//                               : "bg-blue-50/30 hover:bg-blue-50"
//                             : darkMode
//                               ? "hover:bg-slate-800/30"
//                               : "hover:bg-gray-50"
//                         } ${darkMode ? "border-slate-700" : "border-gray-100"}`}
//                       >
//                         <div className="flex gap-2.5">
//                           <div
//                             className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${
//                               n.unread
//                                 ? darkMode
//                                   ? "bg-blue-500/20"
//                                   : "bg-blue-100"
//                                 : darkMode
//                                   ? "bg-slate-800"
//                                   : "bg-gray-100"
//                             }`}
//                           >
//                             <Mail
//                               size={12}
//                               className={
//                                 n.unread
//                                   ? "text-blue-500"
//                                   : darkMode
//                                     ? "text-slate-500"
//                                     : "text-gray-400"
//                               }
//                             />
//                           </div>
//                           <div className="flex-1 min-w-0">
//                             <div className="flex items-center justify-between gap-1">
//                               <p
//                                 className={`text-[11px] font-medium truncate ${
//                                   n.unread
//                                     ? darkMode
//                                       ? "text-white"
//                                       : "text-gray-900"
//                                     : darkMode
//                                       ? "text-slate-400"
//                                       : "text-gray-500"
//                                 }`}
//                               >
//                                 {n.title}
//                               </p>
//                               {n.unread && (
//                                 <span className="w-1.5 h-1.5 rounded-full bg-blue-500 flex-shrink-0"></span>
//                               )}
//                               {!n.unread && (
//                                 <span className="text-[8px] text-gray-400 flex-shrink-0">
//                                   ✓ Read
//                                 </span>
//                               )}
//                             </div>
//                             <p
//                               className={`text-[10px] mt-0.5 line-clamp-2 ${
//                                 darkMode ? "text-slate-400" : "text-gray-500"
//                               }`}
//                             >
//                               {n.desc}
//                             </p>
//                             <p
//                               className={`text-[9px] mt-0.5 ${darkMode ? "text-slate-500" : "text-gray-400"}`}
//                             >
//                               {n.time}
//                             </p>
//                           </div>
//                         </div>
//                       </motion.div>
//                     ))
//                   )}
//                 </div>

//                 {/* Footer */}
//                 {notifications.length > 0 && (
//                   <div
//                     className={`px-4 py-2 border-t text-center ${darkMode ? "border-slate-700" : "border-gray-100"}`}
//                   >
//                     <button
//                       onClick={handleViewAll}
//                       className={`text-[10px] font-medium ${darkMode ? "text-blue-400" : "text-blue-600"} hover:underline`}
//                     >
//                       View all notifications
//                     </button>
//                   </div>
//                 )}
//               </motion.div>
//             )}
//           </AnimatePresence>
//         </div>

//         {/* Profile Section */}
//         <div className="relative" ref={profileRef}>
//           <motion.div
//             whileTap={{ scale: 0.96 }}
//             whileHover={{ scale: 1.02 }}
//             onClick={() => {
//               setProfileOpen((wasOpen) => {
//                 if (wasOpen) setStatusOpen(false);
//                 return !wasOpen;
//               });
//               setOpen(false);
//             }}
//             className="flex items-center gap-2 cursor-pointer"
//           >
//             {/* Changed: Show User icon when no profile image, show uploaded image when available */}
//             {profileImage ? (
//               <img
//                 src={profileImage}
//                 className="w-[30px] h-[30px] rounded-full object-cover"
//                 alt="profile"
//               />
//             ) : (
//               <div className="w-[30px] h-[30px] rounded-full bg-gray-200 dark:bg-slate-700 flex items-center justify-center">
//                 <User size={18} className="text-gray-500 dark:text-slate-400" />
//               </div>
//             )}
//             {/* Responsive: Hidden profile text and status on mobile screens */}
//             <div className="hidden md:block">
//               <p
//                 className={`text-[14px] font-medium ${darkMode ? "text-white" : "text-slate-900"}`}
//               >
//                 {user?.full_name || "User"}
//               </p>
//               <div
//                 className={`flex items-center gap-1 text-[12px] ${statusStyle.text}`}
//               >
//                 <span
//                   className={`w-2 h-2 ${statusStyle.dot} rounded-full`}
//                 ></span>
//                 {status === "Available" ? "Online" : status}
//               </div>
//             </div>
//           </motion.div>

//           {/* Profile Dropdown */}
//           <AnimatePresence>
//             {profileOpen && (
//               <motion.div
//                 variants={dropdownAnimation}
//                 initial="hidden"
//                 animate="visible"
//                 exit="exit"
//                 className={`absolute right-0 mt-3 w-[280px] rounded-[16px] border shadow-xl z-50 overflow-visible ${
//                   darkMode
//                     ? "bg-[#111827] border-slate-700"
//                     : "bg-white border-gray-200"
//                 }`}
//               >
//                 <div
//                   className={`flex items-center gap-3 p-4 border-b ${
//                     darkMode ? "border-slate-700" : "border-gray-200"
//                   }`}
//                 >
//                   {/* Changed: Show User icon when no profile image, show uploaded image when available */}
//                   {profileImage ? (
//                     <img
//                       src={profileImage}
//                       className="w-[44px] h-[44px] rounded-full object-cover shrink-0"
//                       alt="profile"
//                     />
//                   ) : (
//                     <div className="w-[44px] h-[44px] rounded-full bg-gray-200 dark:bg-slate-700 flex items-center justify-center shrink-0">
//                       <User
//                         size={24}
//                         className="text-gray-500 dark:text-slate-400"
//                       />
//                     </div>
//                   )}
//                   <div className="min-w-0 flex-1">
//                     <p
//                       className={`text-[15px] font-semibold break-words [overflow-wrap:anywhere] leading-tight ${
//                         darkMode ? "text-white" : "text-slate-900"
//                       }`}
//                       title={user?.full_name || "User"}
//                     >
//                       {localizedHeaderName(user?.full_name)}
//                     </p>
//                     <p
//                       className={`text-[12px] truncate ${
//                         darkMode ? "text-blue-400" : "text-gray-500"
//                       }`}
//                       title={user?.email || "No Email"}
//                     >
//                       {user?.email || "No Email"}
//                     </p>
//                     <div
//                       className={`flex items-center gap-2 text-[12px] mt-1 ${statusStyle.text}`}
//                     >
//                       <span
//                         className={`w-2 h-2 rounded-full ${statusStyle.dot}`}
//                       ></span>
//                       {localizedHeaderStatus(status === "Available" ? "Online" : status)}
//                     </div>
//                   </div>
//                 </div>
//                 <div className="py-2">
//                   <div className="relative">
//                     <div
//                       onClick={() => setStatusOpen(!statusOpen)}
//                       className={`flex justify-between items-center px-4 py-3 cursor-pointer transition ${
//                         darkMode ? "hover:bg-slate-800" : "hover:bg-gray-50"
//                       }`}
//                     >
//                       <div className="flex items-center gap-3">
//                       {status === "Available" ? (
//                         <CircleCheck size={20} className="text-green-500" />
//                       ) : (
//                         <span
//                           className={`w-2 h-2 rounded-full ${statusStyle.dot}`}
//                         />
//                       )}
//                       <span
//                         className={`text-[15px] font-medium ${
//                           status === "Available"
//                             ? "text-green-500"
//                             : statusStyle.text
//                         }`}
//                       >
//                         {status}
//                       </span>
//                       </div>
//                       <ChevronLeft
//                         size={18}
//                         className={darkMode ? "text-slate-400" : "text-gray-400"}
//                       />
//                     </div>

//                     {statusOpen && (
//                       <div
//                         className={`absolute right-full top-0 mr-2 w-[180px] rounded-[12px] shadow-xl border p-2 z-[60] ${
//                           darkMode
//                             ? "bg-[#111827] border-slate-700"
//                             : "bg-white border-gray-200"
//                         }`}
//                       >
//                         {[
//                           { name: "Available", color: "bg-green-500" },
//                           { name: "Offline", color: "bg-red-500" },
//                           { name: "Do not disturb", color: "bg-gray-500" },
//                           { name: "Be right back", color: "bg-yellow-500" },
//                         ].map((item, i) => (
//                           <div
//                             key={i}
//                             onClick={() => {
//                               setStatus(item.name);
//                               localStorage.setItem("userStatus", item.name);
//                               window.dispatchEvent(new Event("storage"));
//                               setStatusOpen(false);
//                               setProfileOpen(false);
//                             }}
//                             className={`flex items-center gap-2 px-2 py-2 rounded cursor-pointer text-[12px] transition ${
//                               darkMode
//                                 ? "text-white hover:bg-slate-700"
//                                 : "text-slate-900 hover:bg-gray-100"
//                             }`}
//                           >
//                             <span className={`w-2 h-2 ${item.color} rounded-full`} />
//                             <span>{item.name}</span>
//                           </div>
//                         ))}
//                       </div>
//                     )}
//                   </div>
//                   <div
//                     onClick={() => {
//                       setStatusOpen(false);
//                       setProfileOpen(false);
//                       navigate("/profile");
//                     }}
//                     className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition ${
//                       darkMode ? "hover:bg-slate-800" : "hover:bg-gray-50"
//                     }`}
//                   >
//                     <User
//                       size={18}
//                       className={darkMode ? "text-white" : "text-slate-900"}
//                     />
//                     <span
//                       className={`text-[14px] ${
//                         darkMode ? "text-white" : "text-slate-900"
//                       }`}
//                     >
//                       View Profile
//                     </span>
//                   </div>
//                   <div
//                     onClick={() => {
//                       setStatusOpen(false);
//                       setShowLogout(true);
//                       setProfileOpen(false);
//                     }}
//                     className={`flex items-center gap-3 px-4 py-3 cursor-pointer font-medium transition ${
//                       darkMode
//                         ? "text-red-400 hover:bg-red-900/20"
//                         : "text-red-500 hover:bg-red-50"
//                     }`}
//                   >
//                     <LogOut size={18} />
//                     <span className="text-[14px]">Logout</span>
//                   </div>
//                 </div>
//               </motion.div>
//             )}
//           </AnimatePresence>

//         </div>
//       </div>

//       {/* Updated Logout Modal with loading state */}
//       <AnimatePresence>
//         {showLogout && (
//           <div className="fixed inset-0 z-50 flex items-center justify-center">
//             <motion.div
//               initial={{ opacity: 0 }}
//               animate={{ opacity: 1 }}
//               exit={{ opacity: 0 }}
//               onClick={() => !isLoggingOut && setShowLogout(false)}
//               className="absolute inset-0 bg-black/50 backdrop-blur-md"
//             />
//             <motion.div
//               initial={{
//                 opacity: 0,
//                 scale: 0.9,
//                 y: 30,
//               }}
//               animate={{
//                 opacity: 1,
//                 scale: 1,
//                 y: 0,
//               }}
//               exit={{
//                 opacity: 0,
//                 scale: 0.9,
//                 y: 30,
//               }}
//               transition={{
//                 duration: 0.25,
//               }}
//               // Responsive: Adjusted modal width and padding for mobile
//               className="relative w-[calc(100%-2rem)] max-w-[500px] bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-white/10 rounded-[28px] p-5 sm:p-8 shadow-2xl"
//             >
//               <div className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-500/15 flex items-center justify-center mx-auto">
//                 {isLoggingOut ? (
//                   <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500"></div>
//                 ) : (
//                   <LogOut className="w-8 h-8 text-red-500 dark:text-red-400" />
//                 )}
//               </div>
//               <h2 className="text-[24px] font-bold text-center text-[#111827] dark:text-white mt-5">
//                 {isLoggingOut ? "Logging out..." : "Confirm Logout"}
//               </h2>
//               <p className="text-center text-[#6B7280] dark:text-[#9CA3AF] text-[14px] mt-3 leading-7">
//                 {isLoggingOut
//                   ? "Please wait while we log you out..."
//                   : "Logging out will end your current session. Are you sure you want to logout?"}
//               </p>
//               {/* Responsive: Adjusted modal buttons layout for mobile */}
//               <div className="flex flex-col-reverse sm:flex-row gap-3 sm:gap-4 mt-6 sm:mt-8">
//                 <button
//                   onClick={() => setShowLogout(false)}
//                   disabled={isLoggingOut}
//                   className={`flex-1 h-[54px] rounded-2xl bg-[#F3F4F6] dark:bg-white/5 text-[#111827] dark:text-white font-semibold transition-all ${
//                     isLoggingOut
//                       ? "opacity-50 cursor-not-allowed"
//                       : "hover:bg-[#E5E7EB] dark:hover:bg-white/10"
//                   }`}
//                 >
//                   Cancel
//                 </button>
//                 <button
//                   onClick={handleLogout}
//                   disabled={isLoggingOut}
//                   className={`flex-1 h-[54px] rounded-2xl bg-red-500 hover:bg-red-600 text-white font-semibold transition-all ${
//                     isLoggingOut ? "opacity-50 cursor-not-allowed" : ""
//                   } flex items-center justify-center gap-2`}
//                 >
//                   {isLoggingOut ? (
//                     <>
//                       <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
//                       Logging out...
//                     </>
//                   ) : (
//                     "Logout"
//                   )}
//                 </button>
//               </div>
//             </motion.div>
//           </div>
//         )}
//       </AnimatePresence>
//     </div>
//   );
// }

import {
  Search,
  Bell,
  Sun,
  Moon,
  User,
  LogOut,
  CircleCheck,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Mail,
  CheckCheck,
  BellRing,
  X,
  Ticket,
  Package,
  Layers,
  UserCheck,
  Clock4,
  ChartNoAxesColumn,
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import logo from "../assets/dashboard/Logo.png";
// Removed: default profile image replaced with User icon
// import defaultProfileImg from "../assets/dashboard/profile.jpg";
import alertIcon from "../assets/dashboard/pending.png";
import messageIcon from "../assets/dashboard/notification.png";
import successIcon from "../assets/dashboard/completed.png";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useToast } from "../components/Toast";
import api from "../utils/axiosConfig";

function ModuleImageIcon({ src, alt = "", className = "", fallback }) {
  const [failedSrc, setFailedSrc] = useState(null);
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden [&>svg]:h-full [&>svg]:w-full ${className}`}
      role={alt ? "img" : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
    >
      {src && failedSrc !== src ? (
        <img
          src={src}
          alt=""
          className="h-full w-full object-contain"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        fallback
      )}
    </span>
  );
}

// ========== GET INITIALS FROM FULL NAME ==========
function getInitials(fullName) {
  if (!fullName || !fullName.trim()) return "?";
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].charAt(0).toUpperCase();
  }
  return (
    parts[0].charAt(0).toUpperCase() +
    parts[parts.length - 1].charAt(0).toUpperCase()
  );
}

export default function Topbar({ darkMode, toggleTheme }) {
  useTranslation();
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [status, setStatus] = useState("Available");
  const [showLogout, setShowLogout] = useState(false);
  const [user, setUser] = useState(null);
  // Changed: Default to null so User icon shows when no profile picture is uploaded
  const [profileImage, setProfileImage] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const notificationUpdateRevision = useRef(0);
  const readingNotificationIds = useRef(new Set());
  const [loading, setLoading] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [activeTab, setActiveTab] = useState("unread"); // "unread" or "read"

  const searchInputRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();
  const [, setTopbarSearchParams] = useSearchParams();
  const popupRef = useRef(null);
  const profileRef = useRef(null);
  const toast = useToast();

  // Helper: navigate to dashboard search without remounting when already on /dashboard
  const goToDashboardSearch = (query) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    if (location.pathname === '/dashboard') {
      setTopbarSearchParams({ search: trimmed }, { replace: false });
    } else {
      navigate(`/dashboard?search=${encodeURIComponent(trimmed)}`);
    }
  };

  const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

  const getStatusStyles = (status) => {
    switch (status) {
      case "Available":
        return { text: "text-green-500", dot: "bg-green-500" };
      case "Offline":
        return { text: "text-red-500", dot: "bg-red-500" };
      case "Do not disturb":
        return { text: "text-gray-500", dot: "bg-gray-500" };
      case "Be right back":
        return { text: "text-yellow-500", dot: "bg-yellow-500" };
      default:
        return { text: "text-green-500", dot: "bg-green-500" };
    }
  };

  const statusStyle = getStatusStyles(status);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchResults, setSearchResults] = useState({ tickets: [], products: [] });
  const [searchLoading, setSearchLoading] = useState(false);
  const searchContainerRef = useRef(null);

  const clearSearchInput = () => {
    if (searchInputRef.current) {
      searchInputRef.current.value = "";
    }
    setSearchQuery("");
    setSearchOpen(false);
  };

  useEffect(() => {
    function handleClickOutside(e) {
      if (
        popupRef.current &&
        !popupRef.current.contains(e.target) &&
        profileRef.current &&
        !profileRef.current.contains(e.target) &&
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target)
      ) {
        setOpen(false);
        setProfileOpen(false);
        setStatusOpen(false);
        setSearchOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchOpen(false);
      setSearchResults({ tickets: [], products: [] });
      return;
    }

    setSearchOpen(true);
    setSearchLoading(true);

    const timer = setTimeout(async () => {
      try {
        const response = await api.get("/tickets", { params: { search: searchQuery.trim() } }).catch(() => ({ data: [] }));
        const rawData = response.data?.data || response.data?.tickets || response.data || [];
        const ticketsList = Array.isArray(rawData) ? rawData : [];

        const q = searchQuery.trim().toLowerCase();

        const matchedTickets = ticketsList.filter((t) => {
          const title = (t?.issue_title || t?.title || "").toLowerCase();
          const desc = (t?.description || "").toLowerCase();
          const project = (t?.project || t?.product || t?.product_name || "").toLowerCase();
          const dept = (t?.department || "").toLowerCase();
          const priority = (t?.priority ? String(t.priority) : "").toLowerCase();
          const status = (t?.status || "").toLowerCase();
          const id = String(t?.id || "");
          return (
            title.includes(q) ||
            desc.includes(q) ||
            project.includes(q) ||
            dept.includes(q) ||
            priority.includes(q) ||
            status.includes(q) ||
            id.includes(q)
          );
        });

        const matchedProducts = [...new Set(ticketsList.map((t) => t?.project || t?.product || t?.product_name).filter(Boolean))]
          .filter((p) => String(p).toLowerCase().includes(q));

        setSearchResults({
          tickets: matchedTickets,
          products: matchedProducts,
        });
      } catch (err) {
        console.error("Error fetching live search results:", err);
      } finally {
        setSearchLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key !== "Escape") return;

      if (statusOpen) {
        event.stopPropagation();
        setStatusOpen(false);
      } else if (profileOpen) {
        setProfileOpen(false);
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [profileOpen, statusOpen]);

  useEffect(() => {
    const savedStatus = localStorage.getItem("userStatus");
    if (savedStatus) setStatus(savedStatus);
  }, []);

  // Keep transient topbar menus from surviving navigation (TC_UP_28).
  useEffect(() => {
    setStatusOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    fetchUserData();
    fetchNotifications();
    fetchUnreadCount();

    const intervalId = setInterval(() => {
      fetchNotifications(false);
      fetchUnreadCount();
    }, 30000);

    // Immediately refresh notifications when a new ticket is submitted
    const handleTicketSubmitted = () => {
      fetchNotifications(false);
      fetchUnreadCount();
    };
    const handleNotificationUpdate = (event) => {
      const detail = event.detail || {};
      notificationUpdateRevision.current += 1;

      if (detail.refreshNotifications) {
        fetchNotifications(false);
        fetchUnreadCount();
      }

      if (Number.isFinite(detail.unreadCount)) {
        setUnreadCount(detail.unreadCount);
      } else if (Number.isFinite(detail.unreadDelta)) {
        setUnreadCount((current) => Math.max(0, current + detail.unreadDelta));
      }

      setNotifications((current) => {
        if (detail.clearAll) return [];
        if (detail.markAllRead) {
          return current.map((notification) => ({ ...notification, unread: false }));
        }
        if (detail.remove) {
          return current.filter((notification) => notification.id !== detail.notificationId);
        }
        if (detail.notificationId != null && typeof detail.isRead === "boolean") {
          return current.map((notification) =>
            notification.id === detail.notificationId
              ? { ...notification, unread: !detail.isRead }
              : notification
          );
        }
        return current;
      });
    };
    window.addEventListener("ticketSubmitted", handleTicketSubmitted);
    window.addEventListener("notification_update", handleNotificationUpdate);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener("ticketSubmitted", handleTicketSubmitted);
      window.removeEventListener("notification_update", handleNotificationUpdate);
    };
  }, []);



  useEffect(() => {
    const handleProfileUpdated = (event) => {
      const fresh = event.detail;
      setUser((current) => ({ ...current, ...fresh }));
      const picture = fresh.profile_picture_url || fresh.profile_picture;
      if (!picture) {
        setProfileImage(null);
        return;
      }
      const imageUrl = picture.startsWith("http")
        ? picture
        : picture.startsWith("/")
          ? `${API_BASE_URL}${picture}`
          : picture.startsWith("profilepic_uploads/")
            ? `${API_BASE_URL}/${picture}`
            : `${API_BASE_URL}/profilepic_uploads/${picture}`;
      setProfileImage(`${imageUrl}${imageUrl.includes("?") ? "&" : "?"}v=${Date.now()}`);
    };
    window.addEventListener("profileUpdated", handleProfileUpdated);
    return () => window.removeEventListener("profileUpdated", handleProfileUpdated);
  }, [API_BASE_URL]);

  const fetchUserData = async () => {
    try {
      const storedUser = localStorage.getItem("user");
      if (storedUser) {
        const userData = JSON.parse(storedUser);
        setUser(userData);

        if (userData.id) {
          const response = await api.get(`/users/${userData.id}`);
          if (response.data.profile_picture) {
            // Check if profile_picture already has the path
            let imageUrl;
            if (
              response.data.profile_picture.startsWith("profilepic_uploads/")
            ) {
              // If it already has the path, use it directly
              imageUrl = `${API_BASE_URL}/${response.data.profile_picture}`;
            } else {
              // If it's just the filename, add the path
              imageUrl = `${API_BASE_URL}/profilepic_uploads/${response.data.profile_picture}`;
            }
            setProfileImage(imageUrl);
          }
        }
      }
    } catch (error) {
      console.error("Error fetching user data:", error);
    }
  };

  const fetchNotifications = async (showLoading = true) => {
    try {
      if (showLoading) setLoading(true);
      const requestRevision = notificationUpdateRevision.current;
      const response = await api.get("/notifications/");
      console.log("Notifications received:", response.data);

      const formattedNotifications = response.data.map((notif) => {
        let title = "Notification";
        if (notif.message) {
          if (notif.message.includes("ticket")) {
            title = "Ticket Update";
          } else if (notif.message.includes("Welcome")) {
            title = "Welcome";
          } else {
            title = notif.message.substring(0, 30);
          }
        }

        return {
          id: notif.id,
          title: title,
          desc: notif.message || "New notification",
          time: formatTimeAgo(notif.created_at),
          unread: !notif.is_read,
          icon: messageIcon,
        };
      });

      if (requestRevision !== notificationUpdateRevision.current) return;

      setNotifications(formattedNotifications);
      setUnreadCount(formattedNotifications.filter((n) => n.unread).length);
      console.log("Formatted notifications:", formattedNotifications);
    } catch (error) {
      console.error("Notification fetch error:", error);
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  const fetchUnreadCount = async () => {
    try {
      const requestRevision = notificationUpdateRevision.current;
      const response = await api.get("/notifications/unread-count");
      if (requestRevision !== notificationUpdateRevision.current) return;
      setUnreadCount(response.data.unread_count);
    } catch (error) {
      console.log("Unread count fetch error:", error);
    }
  };

  const formatTimeAgo = (dateString) => {
    if (!dateString) return "Just now";
    const rawStr = String(dateString).trim();
    if (!rawStr) return "Just now";

    let dateStrZ = rawStr;
    if (!dateStrZ.endsWith("Z") && !dateStrZ.includes("+") && !dateStrZ.includes("-", 10)) {
      dateStrZ += "Z";
    }

    const dateZ = new Date(dateStrZ);
    const dateLocal = new Date(rawStr.replace("Z", ""));
    const now = Date.now();

    const timeZ = dateZ.getTime();
    const timeLocal = dateLocal.getTime();

    let diffMsZ = !isNaN(timeZ) ? now - timeZ : Infinity;
    let diffMsLocal = !isNaN(timeLocal) ? now - timeLocal : Infinity;

    let diffMs = diffMsZ;
    let selectedDate = dateZ;
    if (Math.abs(diffMsLocal) < Math.abs(diffMsZ)) {
      diffMs = diffMsLocal;
      selectedDate = dateLocal;
    }

    if (diffMs < 120000) {
      return "Just now";
    }

    const minutes = Math.floor(diffMs / 60000);
    if (minutes < 60) {
      return `${minutes} ${minutes === 1 ? "min" : "mins"} ago`;
    }

    const hours = Math.floor(minutes / 60);
    if (hours < 24) {
      return `${hours} hour${hours === 1 ? "" : "s"} ago`;
    }

    const days = Math.floor(hours / 24);
    if (days < 7) {
      return `${days} day${days === 1 ? "" : "s"} ago`;
    }

    const targetDate = !isNaN(selectedDate.getTime()) ? selectedDate : new Date(rawStr);
    return targetDate.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const handleNotificationClick = async (notification) => {
    console.log("Notification clicked:", notification);

    if (notification.unread && !readingNotificationIds.current.has(notification.id)) {
      readingNotificationIds.current.add(notification.id);
      try {
        await api.put(`/notifications/${notification.id}/read`);
        window.dispatchEvent(new CustomEvent("notification_update", {
          detail: { notificationId: notification.id, isRead: true, unreadDelta: -1 },
        }));
      } catch (error) {
        console.error("Error marking notification as read:", error);
      } finally {
        readingNotificationIds.current.delete(notification.id);
      }
    }

    setOpen(false);
    navigate("/notifications");
  };

  const handleMarkAllRead = async () => {
    console.log("Marking all as read");

    try {
      await api.put("/notifications/mark-all-read");
      window.dispatchEvent(new CustomEvent("notification_update", {
        detail: { unreadCount: 0, markAllRead: true },
      }));

      toast.success("All notifications marked as read", {
        title: "Success",
        duration: 3000,
      });
    } catch (error) {
      console.error("Error marking all as read:", error);
      toast.error("Failed to mark all as read", {
        title: "Error",
        duration: 3000,
      });
    }
  };

  const handleViewAll = () => {
    console.log("Viewing all notifications");
    setOpen(false);
    navigate("/notifications");
  };

  // Updated logout function with proper API call and toast notifications
  const handleLogout = async () => {
    setIsLoggingOut(true);

    try {
      console.log("🚪 Logging out user...");

      const response = await api.post(
        "/auth/logout",
        {},
        {
          withCredentials: true,
        },
      );

      console.log("✅ Logout response:", response.data);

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

      toast.success("Logged out successfully! 👋", {
        title: "See you soon!",
        duration: 3000,
      });

      setShowLogout(false);

      setTimeout(() => {
        navigate("/login", { replace: true });
      }, 500);
    } catch (error) {
      console.error("❌ Logout error:", error);

      // Targeted cleanup in error fallback as well, preserving Remember Me preferences
      localStorage.removeItem("user");
      localStorage.removeItem("rememberedUsername");
      localStorage.removeItem("userStatus");
      localStorage.removeItem("userPreferencesOwner");
      localStorage.removeItem("iwf_user_last_activity");
      localStorage.removeItem("iwf_user_logout_event");
      localStorage.removeItem("iwf_user_access_token");
      localStorage.removeItem("iwf_user_refresh_token");
      sessionStorage.clear();

      toast.error(
        error.response?.data?.detail ||
          "Logout failed. Redirecting to login...",
        {
          title: "Error",
          duration: 4000,
          action: true,
          actionLabel: "Retry",
          onActionClick: () => {
            handleLogout();
          },
        },
      );

      setTimeout(() => {
        navigate("/login", { replace: true });
      }, 1000);
    } finally {
      setIsLoggingOut(false);
    }
  };

  const dropdownAnimation = {
    hidden: { opacity: 0, y: -10, scale: 0.95 },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: { duration: 0.25, ease: "easeOut" },
    },
    exit: {
      opacity: 0,
      y: -10,
      scale: 0.95,
      transition: { duration: 0.2, ease: "easeIn" },
    },
  };

  // Get filtered notifications based on active tab
  const getFilteredNotifications = () => {
    if (activeTab === "unread") {
      return notifications.filter((n) => n.unread);
    } else {
      return notifications.filter((n) => !n.unread);
    }
  };

  const filteredNotifications = getFilteredNotifications();

  return (
    // Responsive: Adjusted topbar height and padding for mobile
    <div
      className={`fixed top-0 left-0 right-0 h-[64px] sm:h-[81px] px-3 sm:px-6 flex justify-between items-center z-10 transition-colors duration-300
rounded-b-[30px]
        ${
          darkMode
            ? "bg-[#101828] border-b border-[#1E293B] text-white"
            : "bg-white border-b border-gray-200 text-black"
        }`}
      style={{ fontFamily: "Inter" }}
    >
      {/* Responsive: Removed fixed width and added flex-shrink-0 for logo container */}
      <div className="flex flex-shrink-0 items-center gap-[8px] sm:gap-[12px] h-[44px]">
        <ModuleImageIcon
          src={logo}
          className="h-[30px] w-[30px] rounded-[12px] text-blue-600 dark:text-blue-400 sm:h-[36px] sm:w-[36px] max-[360px]:h-[26px] max-[360px]:w-[26px]"
          alt="Support Hub"
          fallback={<Ticket aria-hidden="true" />}
        />
        <div className="flex flex-col justify-center leading-none">
          <p
            className={`text-[15px] font-semibold sm:text-[18px] max-[360px]:text-[13px] ${darkMode ? "text-white" : "text-blue-600"}`}
          >
            Support Hub
          </p>
          {/* Responsive: Hidden 'Team Ticketing' text on mobile screens */}
          <p
            className={`hidden sm:block text-[12px] mt-2 ${darkMode ? "text-slate-400" : "text-gray-600"}`}
          >
            Team Ticketing
          </p>
        </div>
      </div>

      {/* Responsive: Adjusted gap between right side controls for mobile */}
      <div className="flex items-center gap-1 sm:gap-4">
        {/* Responsive header search bar with Live Results Popover */}
        <div
          ref={searchContainerRef}
          className={`relative flex h-[36px] w-[clamp(80px,calc(100vw-294px),140px)] rounded-[12px] transition-colors sm:h-[42px] sm:w-[200px] lg:w-[320px] max-[360px]:w-[76px] ${darkMode ? "bg-slate-900" : "bg-[#F5F7FB]"}`}
        >
          <Search
            className={`pointer-events-none absolute left-2.5 top-[10px] h-4 w-4 sm:left-3 sm:top-[11px] sm:h-5 sm:w-5 ${darkMode ? "text-slate-500" : "text-gray-400"}`}
          />
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Search tickets, products..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => {
              if (searchQuery.trim()) {
                setSearchOpen(true);
                setProfileOpen(false);
                setStatusOpen(false);
                setOpen(false);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                if (!searchQuery.trim()) return;
                setSearchOpen(false);
                goToDashboardSearch(searchQuery);
              }
            }}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck="false"
            name="search_term"
            id="search_input"
            data-form-type="other"
            data-lpignore="true"
            data-1p-ignore="true"
            className={`h-full w-full rounded-[12px] bg-transparent pl-8 pr-7 text-[12px] outline-none transition-colors sm:pl-10 sm:pr-8 sm:text-[14px] max-[360px]:pl-7 max-[360px]:pr-6 max-[360px]:text-[10px] ${
              darkMode
                ? "text-slate-100 placeholder:text-slate-500 border border-gray-600 focus:border-blue-500"
                : "text-slate-900 placeholder:text-gray-400 border border-gray-400 focus:border-blue-500"
            }`}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={clearSearchInput}
              className="absolute right-2.5 top-[10px] text-gray-400 transition-colors hover:text-gray-600 dark:hover:text-white sm:top-[11px]"
              title="Clear search"
            >
              <X size={16} />
            </button>
          )}

          {/* LIVE SEARCH RESULTS DROPDOWN */}
          <AnimatePresence>
            {searchOpen && searchQuery.trim() && (
              <motion.div
                variants={dropdownAnimation}
                initial="hidden"
                animate="visible"
                exit="exit"
                className={`fixed left-3 right-3 top-[60px] w-auto rounded-2xl shadow-2xl border overflow-hidden z-[90] sm:absolute sm:left-auto sm:right-0 sm:top-[48px] sm:w-[380px] lg:w-[420px] ${
                  darkMode ? "bg-[#0F172A] border-slate-700 text-white" : "bg-white border-gray-200 text-slate-900"
                }`}
              >
                {/* Header */}
                <div className={`px-4 py-2 border-b flex items-center justify-between text-xs font-semibold ${darkMode ? "border-slate-800 text-slate-400 bg-slate-900/50" : "border-gray-100 text-gray-500 bg-gray-50"}`}>
                  <span>SEARCH RESULTS FOR "{searchQuery}"</span>
                  {searchLoading && <span className="text-blue-500 animate-pulse text-[11px]">Searching...</span>}
                </div>

                <div className="max-h-[360px] overflow-y-auto p-2 space-y-3">
                  {/* TICKETS SECTION */}
                  <div>
                    <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-bold tracking-wider text-blue-600 dark:text-blue-400 uppercase">
                      <Ticket size={14} />
                      <span>Tickets ({searchResults.tickets.length})</span>
                    </div>

                    {searchResults.tickets.length === 0 ? (
                      <p className={`px-3 py-1.5 text-[12px] italic ${darkMode ? "text-slate-500" : "text-gray-400"}`}>
                        No matching tickets found
                      </p>
                    ) : (
                      searchResults.tickets.slice(0, 4).map((ticket) => (
                        <div
                          key={ticket.id}
                          onClick={() => {
                            setSearchOpen(false);
                            navigate(`/ticket/${ticket.id}`);
                          }}
                          className={`flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition ${
                            darkMode ? "hover:bg-slate-800/70 text-slate-200" : "hover:bg-blue-50/60 text-slate-800"
                          }`}
                        >
                          <div className="min-w-0 flex-1 pr-2">
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-mono font-bold text-blue-500">#{ticket.id}</span>
                              <p className="text-[13px] font-medium truncate">{ticket.issue_title || ticket.title || "Untitled Ticket"}</p>
                            </div>
                            <p className={`text-[11px] truncate mt-0.5 ${darkMode ? "text-slate-400" : "text-gray-500"}`}>
                              {[ticket.department, ticket.team_name || ticket.project].filter(Boolean).join(" \u2022 ") || ticket.product || "General"}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full ${
                              ticket.status === "Completed" || ticket.status === "Resolved"
                                ? "bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-300"
                                : ticket.status === "InProgress"
                                ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-500/20 dark:text-yellow-300"
                                : "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300"
                            }`}>
                              {ticket.status || "Open"}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* PRODUCTS / PROJECTS SECTION */}
                  <div className={`pt-2 border-t ${darkMode ? "border-slate-800" : "border-gray-100"}`}>
                    <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-bold tracking-wider text-purple-600 dark:text-purple-400 uppercase">
                      <Package size={14} />
                      <span>Projects / Products ({searchResults.products.length})</span>
                    </div>

                    {searchResults.products.length === 0 ? (
                      <p className={`px-3 py-1.5 text-[12px] italic ${darkMode ? "text-slate-500" : "text-gray-400"}`}>
                        No matching products found
                      </p>
                    ) : (
                      searchResults.products.slice(0, 3).map((productName, idx) => (
                        <div
                          key={idx}
                          onClick={() => {
                            setSearchOpen(false);
                            goToDashboardSearch(productName);
                          }}
                          className={`flex items-center justify-between p-2 rounded-xl cursor-pointer transition ${
                            darkMode ? "hover:bg-slate-800/70 text-slate-200" : "hover:bg-purple-50/60 text-slate-800"
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Layers size={14} className="text-purple-500 shrink-0" />
                            <span className="text-[13px] font-medium truncate">{productName}</span>
                          </div>
                          <ChevronRight size={14} className={darkMode ? "text-slate-500" : "text-gray-400"} />
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Footer */}
                <div
                  onClick={() => {
                    setSearchOpen(false);
                    goToDashboardSearch(searchQuery);
                  }}
                  className={`px-4 py-2.5 border-t text-center text-xs font-semibold cursor-pointer transition ${
                    darkMode ? "border-slate-800 bg-slate-900/60 text-blue-400 hover:bg-slate-800" : "border-gray-100 bg-gray-50 text-blue-600 hover:bg-blue-50"
                  }`}
                >
                  View all results on Dashboard →
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <button onClick={toggleTheme} className="flex h-8 w-8 shrink-0 items-center justify-center sm:h-auto sm:w-auto max-[360px]:h-7 max-[360px]:w-7">
          {darkMode ? (
            <Sun className="h-5 w-5 text-[#FFB900] drop-shadow-[0_0_6px_rgba(255,185,0,0.6)] sm:h-6 sm:w-6 max-[360px]:h-4 max-[360px]:w-4" />
          ) : (
            <Moon className="h-5 w-5 text-gray-600 sm:h-6 sm:w-6 max-[360px]:h-4 max-[360px]:w-4" />
          )}
        </button>

        {/* NOTIFICATION BELL - WITH TABS (from second version) */}
        <div className="relative" ref={popupRef}>
          <motion.button
            whileTap={{ scale: 0.9 }}
            whileHover={{ scale: 1.05 }}
            onClick={() => {
              setOpen(!open);
              setProfileOpen(false);
              setStatusOpen(false);
              setSearchOpen(false);
              if (!open) {
                fetchNotifications();
                fetchUnreadCount();
                setActiveTab("unread");
              }
            }}
            className={`relative flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-[12px] transition sm:h-[40px] sm:w-[40px] max-[360px]:h-8 max-[360px]:w-8 ${
              darkMode
                ? "bg-slate-900 hover:bg-slate-800"
                : "bg-[#F5F7FB] hover:bg-gray-100"
            }`}
          >
            <BellRing size={18} className={`shrink-0 max-[360px]:h-4 max-[360px]:w-4 ${darkMode ? "text-slate-200" : "text-gray-600"}`} aria-hidden="true" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] bg-red-500 text-white text-[9px] rounded-full flex items-center justify-center font-bold px-1">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </motion.button>

          <AnimatePresence>
            {open && (
              <motion.div
                variants={dropdownAnimation}
                initial="hidden"
                animate="visible"
                exit="exit"
                // Responsive: Adjusted notification dropdown width to fit mobile screens
                className={`fixed left-3 right-3 top-[60px] w-auto max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-xl shadow-lg border z-50 sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-[320px] sm:max-h-none sm:overflow-hidden ${
                  darkMode
                    ? "bg-[#0F172A] border-slate-700"
                    : "bg-white border-gray-100"
                }`}
              >
                {/* Header with Tabs */}
                <div
                  className={`border-b ${darkMode ? "border-slate-700" : "border-gray-100"}`}
                >
                  <div className="flex items-center justify-between px-4 pt-3">
                    <h3
                      className={`text-[13px] font-semibold ${darkMode ? "text-white" : "text-gray-800"}`}
                    >
                      Notifications
                    </h3>
                    <div className="flex items-center gap-1">
                      <span
                        className={`text-[10px] ${darkMode ? "text-slate-400" : "text-gray-400"}`}
                      >
                        {unreadCount} unread
                      </span>
                    </div>
                  </div>

                  {/* Tabs */}
                  <div className="flex px-4 pt-2 pb-0 gap-1">
                    <button
                      onClick={() => setActiveTab("unread")}
                      className={`flex-1 py-2 text-[11px] font-medium rounded-t-lg transition relative ${
                        activeTab === "unread"
                          ? darkMode
                            ? "text-blue-400"
                            : "text-blue-600"
                          : darkMode
                            ? "text-slate-400 hover:text-slate-300"
                            : "text-gray-500 hover:text-gray-700"
                      }`}
                    >
                      Unread
                      {unreadCount > 0 && (
                        <span
                          className={`ml-1 px-1.5 py-0.5 text-[9px] rounded-full ${
                            activeTab === "unread"
                              ? "bg-blue-500 text-white"
                              : darkMode
                                ? "bg-slate-700 text-slate-300"
                                : "bg-gray-200 text-gray-600"
                          }`}
                        >
                          {unreadCount}
                        </span>
                      )}
                      {activeTab === "unread" && (
                        <motion.div
                          layoutId="activeTab"
                          className={`absolute bottom-0 left-0 right-0 h-[2px] ${
                            darkMode ? "bg-blue-400" : "bg-blue-600"
                          }`}
                        />
                      )}
                    </button>
                    <button
                      onClick={() => setActiveTab("read")}
                      className={`flex-1 py-2 text-[11px] font-medium rounded-t-lg transition relative ${
                        activeTab === "read"
                          ? darkMode
                            ? "text-blue-400"
                            : "text-blue-600"
                          : darkMode
                            ? "text-slate-400 hover:text-slate-300"
                            : "text-gray-500 hover:text-gray-700"
                      }`}
                    >
                      Read
                      {notifications.filter((n) => !n.unread).length > 0 && (
                        <span
                          className={`ml-1 px-1.5 py-0.5 text-[9px] rounded-full ${
                            activeTab === "read"
                              ? "bg-blue-500 text-white"
                              : darkMode
                                ? "bg-slate-700 text-slate-300"
                                : "bg-gray-200 text-gray-600"
                          }`}
                        >
                          {notifications.filter((n) => !n.unread).length}
                        </span>
                      )}
                      {activeTab === "read" && (
                        <motion.div
                          layoutId="activeTab"
                          className={`absolute bottom-0 left-0 right-0 h-[2px] ${
                            darkMode ? "bg-blue-400" : "bg-blue-600"
                          }`}
                        />
                      )}
                    </button>
                  </div>
                </div>

                {/* Mark all read button - only show on unread tab */}
                {activeTab === "unread" && unreadCount > 0 && (
                  <div
                    className={`px-4 py-1.5 border-b ${darkMode ? "border-slate-700" : "border-gray-100"}`}
                  >
                    <button
                      onClick={handleMarkAllRead}
                      className={`text-[10px] font-medium transition ${
                        darkMode
                          ? "text-blue-400 hover:text-blue-300"
                          : "text-blue-600 hover:text-blue-700"
                      }`}
                    >
                      Mark all as read
                    </button>
                  </div>
                )}

                {/* Notifications List */}
                <div
                  className="max-h-[300px] overflow-y-auto"
                  style={{
                    scrollbarWidth: "none",
                    msOverflowStyle: "none",
                  }}
                >
                  <style>{`
                    .max-h-\\[300px\\]::-webkit-scrollbar {
                      display: none;
                    }
                  `}</style>

                  {loading ? (
                    <div className="flex justify-center py-6">
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-500"></div>
                    </div>
                  ) : filteredNotifications.length === 0 ? (
                    <div className="text-center py-8">
                      <BellRing
                        size={24}
                        className={`mx-auto mb-2 ${darkMode ? "text-slate-600" : "text-gray-300"}`}
                      />
                      <p
                        className={`text-[11px] ${darkMode ? "text-slate-400" : "text-gray-500"}`}
                      >
                        {activeTab === "unread"
                          ? "No unread notifications"
                          : "No read notifications"}
                      </p>
                    </div>
                  ) : (
                    filteredNotifications.slice(0, 5).map((n, i) => (
                      <motion.div
                        key={n.id || i}
                        initial={{ opacity: 0, y: 3 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.02 }}
                        onClick={() => {
                          if (n.unread) {
                            handleNotificationClick(n);
                          } else {
                            setOpen(false);
                            navigate("/notifications");
                          }
                        }}
                        className={`px-4 py-2.5 border-b cursor-pointer transition ${
                          n.unread
                            ? darkMode
                              ? "bg-slate-800/30 hover:bg-slate-800/50"
                              : "bg-blue-50/30 hover:bg-blue-50"
                            : darkMode
                              ? "hover:bg-slate-800/30"
                              : "hover:bg-gray-50"
                        } ${darkMode ? "border-slate-700" : "border-gray-100"}`}
                      >
                        <div className="flex gap-2.5">
                          <div
                            className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${
                              n.unread
                                ? darkMode
                                  ? "bg-blue-500/20"
                                  : "bg-blue-100"
                                : darkMode
                                  ? "bg-slate-800"
                                  : "bg-gray-100"
                            }`}
                          >
                            <ModuleImageIcon
                              src={n.icon}
                              className="h-4 w-4"
                              fallback={
                                <Mail
                                  size={16}
                                  className={n.unread
                                    ? "text-blue-600 dark:text-blue-400"
                                    : "text-gray-500 dark:text-slate-400"}
                                />
                              }
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <p
                                className={`text-[11px] font-medium truncate ${
                                  n.unread
                                    ? darkMode
                                      ? "text-white"
                                      : "text-gray-900"
                                    : darkMode
                                      ? "text-slate-400"
                                      : "text-gray-500"
                                }`}
                              >
                                {n.title}
                              </p>
                              {n.unread && (
                                <span className="w-1.5 h-1.5 rounded-full bg-blue-500 flex-shrink-0"></span>
                              )}
                              {!n.unread && (
                                <span className="text-[8px] text-gray-400 flex-shrink-0">
                                  ✓ Read
                                </span>
                              )}
                            </div>
                            <p
                              className={`text-[10px] mt-0.5 line-clamp-2 ${
                                darkMode ? "text-slate-400" : "text-gray-500"
                              }`}
                            >
                              {n.desc}
                            </p>
                            <p
                              className={`text-[9px] mt-0.5 ${darkMode ? "text-slate-500" : "text-gray-400"}`}
                            >
                              {n.time}
                            </p>
                          </div>
                        </div>
                      </motion.div>
                    ))
                  )}
                </div>

                {/* Footer */}
                {notifications.length > 0 && (
                  <div
                    className={`px-4 py-2 border-t text-center ${darkMode ? "border-slate-700" : "border-gray-100"}`}
                  >
                    <button
                      onClick={handleViewAll}
                      className={`text-[10px] font-medium ${darkMode ? "text-blue-400" : "text-blue-600"} hover:underline`}
                    >
                      View all notifications
                    </button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Profile Section */}
        <div className="relative" ref={profileRef}>
          <motion.div
            whileTap={{ scale: 0.96 }}
            whileHover={{ scale: 1.02 }}
            onClick={() => {
              setProfileOpen((wasOpen) => {
                if (wasOpen) setStatusOpen(false);
                return !wasOpen;
              });
              setOpen(false);
              setSearchOpen(false);
            }}
            className="flex items-center gap-2 cursor-pointer"
          >
            {/* Changed: Show User icon when no profile image, show uploaded image when available */}
            {profileImage ? (
              <img
                src={profileImage}
                className="h-[28px] w-[28px] rounded-full object-cover sm:h-[30px] sm:w-[30px] max-[360px]:h-6 max-[360px]:w-6"
                alt="profile"
              />
            ) : (
              <div className="flex h-[28px] w-[28px] select-none items-center justify-center rounded-full bg-blue-600 text-[12px] font-semibold text-white sm:h-[30px] sm:w-[30px] max-[360px]:h-6 max-[360px]:w-6">
                {getInitials(user?.full_name)}
              </div>
            )}

            {/* Responsive: Hidden profile text and status on mobile screens */}
            <div className="hidden md:block">
              <p
                className={`text-[14px] font-medium ${darkMode ? "text-white" : "text-slate-900"}`}
              >
                {localizedHeaderName(user?.full_name)}
              </p>
              <div
                className={`flex items-center gap-1 text-[12px] ${statusStyle.text}`}
              >
                <span
                  className={`w-2 h-2 ${statusStyle.dot} rounded-full`}
                ></span>
                {localizedHeaderStatus(status)}
              </div>
            </div>
          </motion.div>

          {/* Profile Dropdown */}
          <AnimatePresence>
            {profileOpen && (
              <motion.div
                variants={dropdownAnimation}
                initial="hidden"
                animate="visible"
                exit="exit"
                className={`absolute right-0 mt-3 max-h-[calc(100dvh-5rem)] w-[280px] overflow-y-auto rounded-[16px] border shadow-xl z-50 sm:max-h-none sm:overflow-visible ${
                  darkMode
                    ? "bg-[#111827] border-slate-700"
                    : "bg-white border-gray-200"
                }`}
              >
                <div
                  className={`flex items-center gap-3 p-4 border-b ${
                    darkMode ? "border-slate-700" : "border-gray-200"
                  }`}
                >
                  {/* Changed: Show User icon when no profile image, show uploaded image when available */}
                  {profileImage ? (
                    <img
                      src={profileImage}
                      className="w-[44px] h-[44px] rounded-full object-cover shrink-0"
                      alt="profile"
                    />
                    ) : (
                      <div className="w-[44px] h-[44px] rounded-full bg-blue-600 text-white flex items-center justify-center font-semibold text-[16px] shrink-0 select-none">
                        {getInitials(user?.full_name)}
                      </div>
                    )}

                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-[15px] font-semibold break-words [overflow-wrap:anywhere] leading-tight ${
                        darkMode ? "text-white" : "text-slate-900"
                      }`}
                      title={user?.full_name || "User"}
                    >
                      {localizedHeaderName(user?.full_name)}
                    </p>
                    <p
                      className={`text-[12px] whitespace-normal break-words [overflow-wrap:anywhere] leading-relaxed ${
                        darkMode ? "text-blue-400" : "text-gray-500"
                      }`}
                      title={user?.email || "No Email"}
                    >
                      {user?.email || "No Email"}
                    </p>
                    <div
                      className={`flex items-center gap-2 text-[12px] mt-1 ${statusStyle.text}`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${statusStyle.dot}`}
                      ></span>
                      {localizedHeaderStatus(status === "Available" ? "Online" : status)}
                    </div>
                  </div>
                </div>
                <div className="py-2">
                  <div>
                    <div
                      onClick={() => setStatusOpen(!statusOpen)}
                      role="button"
                      tabIndex={0}
                      aria-expanded={statusOpen}
                      aria-controls="availability-status-menu"
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          setStatusOpen((isOpen) => !isOpen);
                        }
                      }}
                      className={`flex justify-between items-center px-4 py-3 cursor-pointer transition ${
                        darkMode ? "hover:bg-slate-800" : "hover:bg-gray-50"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                      {status === "Available" ? (
                        <CircleCheck size={20} className="text-green-500" />
                      ) : (
                        <span
                          className={`w-2 h-2 rounded-full ${statusStyle.dot}`}
                        />
                      )}
                      <span
                        className={`text-[15px] font-medium ${
                          status === "Available"
                            ? "text-green-500"
                            : statusStyle.text
                        }`}
                      >
                        {status}
                      </span>
                      </div>
                      <ChevronLeft
                        size={18}
                        className={`transition-transform ${
                          statusOpen ? "-rotate-90" : ""
                        } ${darkMode ? "text-slate-400" : "text-gray-400"}`}
                      />
                    </div>

                    {statusOpen && (
                        <div
                           id="availability-status-menu"
                           className={`mx-3 mb-2 rounded-[12px] border p-2 ${
                                darkMode
                                    ? "bg-[#111827] border-slate-700"
                                    : "bg-white border-gray-200"
                           }`}
                        >
                        {[
                          { name: "Available", color: "bg-green-500" },
                          { name: "Offline", color: "bg-red-500" },
                          { name: "Do not disturb", color: "bg-gray-500" },
                          { name: "Be right back", color: "bg-yellow-500" },
                        ].map((item, i) => (
                          <div
                            key={i}
                            onClick={() => {
                              setStatus(item.name);
                              localStorage.setItem("userStatus", item.name);
                              window.dispatchEvent(new Event("storage"));
                              setStatusOpen(false);
                            }}
                            className={`flex items-center gap-2 px-2 py-2 rounded cursor-pointer text-[12px] transition ${
                              darkMode
                                ? "text-white hover:bg-slate-700"
                                : "text-slate-900 hover:bg-gray-100"
                            }`}
                          >
                            <span className={`w-2 h-2 ${item.color} rounded-full`} />
                            <span>{item.name}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div
                    className={`mx-3 my-2 rounded-xl border p-2 lg:hidden ${
                      darkMode ? "border-slate-700" : "border-gray-200"
                    }`}
                  >
                    <p className={`px-2 pb-1 text-[11px] font-semibold uppercase tracking-wide ${
                      darkMode ? "text-slate-400" : "text-gray-500"
                    }`}>
                      Workspace
                    </p>
                    {[
                      { label: "Assigned to Me", path: "/assigned", icon: UserCheck },
                      { label: "SLA Dashboard", path: "/sla", icon: Clock4 },
                      { label: "Reports", path: "/reports", icon: ChartNoAxesColumn },
                    ].map((item) => (
                      <button
                        key={item.path}
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          setStatusOpen(false);
                          navigate(item.path);
                        }}
                        className={`flex min-h-10 w-full items-center gap-3 rounded-lg px-2 text-left text-sm transition ${
                          darkMode
                            ? "text-slate-200 hover:bg-slate-800"
                            : "text-slate-700 hover:bg-gray-50"
                        }`}
                      >
                        <item.icon size={17} aria-hidden="true" />
                        {item.label}
                      </button>
                    ))}
                  </div>
                  <div
                    onClick={() => {
                      setStatusOpen(false);
                      setProfileOpen(false);
                      navigate("/profile");

                      setTimeout(() => {
                          navigate("/profile");
                      }, 50);
                    }}
                  
                    className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition ${
                      darkMode ? "hover:bg-slate-800" : "hover:bg-gray-50"
                    }`}
                  >
                    <User
                      size={18}
                      className={darkMode ? "text-white" : "text-slate-900"}
                    />
                    <span
                      className={`text-[14px] ${
                        darkMode ? "text-white" : "text-slate-900"
                      }`}
                    >
                      View Profile
                    </span>
                  </div>
                  <div
                    onClick={() => {
                      setStatusOpen(false);
                      setShowLogout(true);
                      setProfileOpen(false);

                      setTimeout(() => {
                         setShowLogout(true);
                      }, 50);
                    }}

                    className={`flex items-center gap-3 px-4 py-3 cursor-pointer font-medium transition ${
                      darkMode
                        ? "text-red-400 hover:bg-red-900/20"
                        : "text-red-500 hover:bg-red-50"
                    }`}
                  >
                    <LogOut size={18} />
                    <span className="text-[14px]">Logout</span>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

        </div>
      </div>

      {/* Updated Logout Modal rendered via Portal to document.body */}
      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {showLogout && (
            <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => !isLoggingOut && setShowLogout(false)}
                className="fixed inset-0 bg-black/60 backdrop-blur-md z-[99999]"
              />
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
                className="relative z-[100000] w-[calc(100%-2rem)] max-w-[500px] bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-white/10 rounded-[28px] p-5 sm:p-8 shadow-2xl"
              >
                <div className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-500/15 flex items-center justify-center mx-auto">
                  {isLoggingOut ? (
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500"></div>
                  ) : (
                    <LogOut className="w-8 h-8 text-red-500 dark:text-red-400" />
                  )}
                </div>
                <h2 className="text-[24px] font-bold text-center text-[#111827] dark:text-white mt-5">
                  {isLoggingOut ? "Logging out..." : "Confirm Logout"}
                </h2>
                <p className="text-center text-[#6B7280] dark:text-[#9CA3AF] text-[14px] mt-3 leading-7">
                  {isLoggingOut
                    ? "Please wait while we log you out..."
                    : "Logging out will end your current session. Are you sure you want to logout?"}
                </p>
                <div className="flex flex-col-reverse sm:flex-row gap-3 sm:gap-4 mt-6 sm:mt-8">
                  <button
                    onClick={() => setShowLogout(false)}
                    disabled={isLoggingOut}
                    className={`flex-1 h-[54px] rounded-2xl bg-[#F3F4F6] dark:bg-white/5 text-[#111827] dark:text-white font-semibold transition-all ${
                      isLoggingOut
                        ? "opacity-50 cursor-not-allowed"
                        : "hover:bg-[#E5E7EB] dark:hover:bg-white/10"
                    }`}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleLogout}
                    disabled={isLoggingOut}
                    className={`flex-1 h-[54px] rounded-2xl bg-red-500 hover:bg-red-600 text-white font-semibold transition-all ${
                      isLoggingOut ? "opacity-50 cursor-not-allowed" : ""
                    } flex items-center justify-center gap-2`}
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
    </div>
  );
}
