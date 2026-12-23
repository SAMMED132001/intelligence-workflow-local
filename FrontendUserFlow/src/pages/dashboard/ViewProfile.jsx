// import { useState, useEffect } from "react";
// import {
//   Mail,
//   MapPin,
//   Calendar,
//   SquarePen,
//   TrendingUp,
//   Phone,
// } from "lucide-react";
// import { motion } from "framer-motion";

// import { useOutletContext } from "react-router-dom";

// import profilebg from "../../assets/dashboard/profile-bg.jpg";
// import resived from "../../assets/dashboard/resived.png";
// import progress from "../../assets/dashboard/progress.png";
// import pending from "../../assets/dashboard/pending.png";
// import profile from "../../assets/dashboard/profile.jpg";

// export default function ViewProfile() {
//   const [status, setStatus] = useState("Available");

//   useEffect(() => {
//     const savedStatus = localStorage.getItem("userStatus");
//     if (savedStatus) setStatus(savedStatus);
//   }, []);

//   useEffect(() => {
//     const handleStorage = () => {
//       const updatedStatus = localStorage.getItem("userStatus");
//       if (updatedStatus) setStatus(updatedStatus);
//     };
//     window.addEventListener("storage", handleStorage);
//     return () => window.removeEventListener("storage", handleStorage);
//   }, []);


// const { darkMode } = useOutletContext();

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

//   // animations
//   const fadeUp = {
//     hidden: { opacity: 0, y: 30 },
//     show: { opacity: 1, y: 0, transition: { duration: 0.5 } },
//   };

//   const stagger = {
//     hidden: {},
//     show: {
//       transition: {
//         staggerChildren: 0.15,
//       },
//     },
//   };

//   return (
//     <div className="w-full max-w-[2200px] mx-auto py-0 font-[Inter]">
//       <motion.div
//         variants={fadeUp}
//         initial="hidden"
//         animate="show"
//         className="bg-white dark:bg-[#101828] rounded-[17px] shadow-sm overflow-hidden w-full max-w-[1180px] xl:max-w-[1400px] 2xl:max-w-[2200px] mx-auto"
//       >

//         {/* BG IMAGE */}
//         <div className="h-[220px] md:h-[260px] xl:h-[300px] w-full relative">
//           <img src={profilebg} className="w-full h-full object-cover" />
//         </div>

//         {/* CONTENT */}
//         <div className="relative px-6 md:px-10 pb-10">

//           {/* MAIN ROW */}
//           <div className="flex items-center mt-10 relative">

//             {/* ================= LEFT (USER) ================= */}
//             <div className="flex flex-col items-center ml-[120px] md:ml-[146px]">

//               {/* AVATAR */}
//               <motion.div
//                 initial={{ scale: 0 }}
//                 animate={{ scale: 1 }}
//                 className="-mt-[120px] mb-4"
//               >
//                 <img
//                   src={profile}
//                   className="w-[130px] h-[130px] md:w-[170px] md:h-[170px] rounded-full border-[6px] md:border-[8px] border-white object-cover shadow-md"
//                 />
//               </motion.div>

//               {/* NAME */}
//               <h2 className="text-[20px] md:text-[22px] font-semibold text-gray-900 dark:text-white text-center">
//                 John Doe
//               </h2>

//               {/* STATUS */}
//               <div className="flex items-center gap-3 mt-2">
//                 <span className={`flex items-center gap-1 text-[12px] font-medium ${statusStyle.text}`}>
//                   <span className={`w-2 h-2 ${statusStyle.dot} rounded-full`} />
//                   {status === "Available" ? "Online" : status}
//                 </span>

//                 <span className="bg-blue-100 dark:bg-blue-500/10 text-blue-600 dark:text-blue-300 text-[11px] px-3 py-[2px] rounded-full">
//                   User
//                 </span>
//               </div>

//             </div>

//             {/* ================= CENTER (INFO) ================= */}
//            <div
//   className="
//     grid grid-cols-2
//     gap-x-10 gap-y-7
//     text-[13px]
//     text-gray-600 dark:text-slate-300

//     ml-[70px]
//     mt-[3px]
//   "
// >

//               {/* EMAIL */}
//               <div className="flex items-center gap-3">
//                 <Mail size={18} className="text-gray-400 dark:text-slate-500" />
//                 <div>
//                   <p className="text-gray-400 dark:text-slate-500 text-[11px]">Email</p>
//                   <p className="font-medium text-[14px] text-gray-900 dark:text-slate-100">
//                     john.doe@company.com
//                   </p>
//                 </div>
//               </div>

//               {/* DEPARTMENT */}
//               <div className="flex items-center gap-3">
//                 <MapPin size={18} className="text-gray-400 dark:text-slate-500" />
//                 <div>
//                   <p className="text-gray-400 dark:text-slate-500 text-[11px]">Department</p>
//                   <p className="font-medium text-[14px] text-gray-900 dark:text-slate-100">
//                     User
//                   </p>
//                 </div>
//               </div>

//               {/* CONTACT */}
//               <div className="flex items-center gap-3">
//                 <Phone size={18} className="text-gray-400 dark:text-slate-500" />
//                 <div>
//                   <p className="text-gray-400 dark:text-slate-500 text-[11px]">Contact</p>
//                   <p className="font-medium text-[14px] text-gray-900 dark:text-slate-100">
//                     123-456-7890
//                   </p>
//                 </div>
//               </div>

//               {/* JOINED */}
//               <div className="flex items-center gap-3">
//                 <Calendar size={18} className="text-gray-400 dark:text-slate-500" />
//                 <div>
//                   <p className="text-gray-400 dark:text-slate-500 text-[11px]">Joined</p>
//                   <p className="font-medium text-[14px] text-gray-900 dark:text-slate-100">
//                     January 5, 2026
//                   </p>
//                 </div>
//               </div>

//             </div>

//             {/* ================= RIGHT (EDIT BUTTON) ================= */}
//            <div className="absolute right-[30px] top-[0px]">

//   <motion.button
//     whileHover={{ scale: 1.03 }}
//     whileTap={{ scale: 0.97 }}
//     className="
//       h-[0px]
//       px-0
//       rounded-[14px]
//       border border-gray-200 dark:border-slate-700
//       flex items-center gap-2
//       text-gray-600 dark:text-slate-200
//       hover:text-black dark:hover:text-white
//       shadow-[0_6px_20px_rgba(0,0,0,0.08)]
//       transition-all
//     "
//   >
//     <SquarePen size={17} />

//     <span className="text-[14px] font-medium">
//       Edit Profile
//     </span>

//   </motion.button>

// </div>

//           </div>

//         </div>
//       </motion.div>

//       {/* ================= STATS ================= */}
//       <motion.div
//         variants={stagger}
//         initial="hidden"
//         animate="show"
//         className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6 mt-6"
//       >

//         {[
//           { value: "5", label: "Total Created", color: "blue", icon: <TrendingUp /> },
//           { value: "1", label: "Resolved", img: resived, color: "green" },
//           { value: "2", label: "In Progress", img: progress, color: "orange" },
//           { value: "2", label: "Pending", img: pending, color: "pink" },
//         ].map((item, i) => (
//           <motion.div
//             key={i}
//             variants={fadeUp}
//             whileHover={{ scale: 1.05 }}
//             className="bg-white dark:bg-[#111827] border border-gray-200 dark:border-slate-700 rounded-[17px] p-6 flex flex-col gap-3"
//           >
//             <div className={`w-12 h-12 rounded-full flex items-center justify-center bg-${item.color}-100 dark:bg-${item.color}-500/10`}>
//               {item.img ? (
//                 <img src={item.img} className="w-5" />
//               ) : (
//                 item.icon
//               )}
//             </div>

//             <h3 className="text-2xl font-semibold text-gray-900 dark:text-white">{item.value}</h3>
//             <p className="text-gray-500 dark:text-slate-300 text-sm">{item.label}</p>
//           </motion.div>
//         ))}
//       </motion.div>

//       {/* ================= ACTIVITY ================= */}
//       <motion.div
//         variants={fadeUp}
//         initial="hidden"
//         animate="show"
//         className="bg-white dark:bg-[#111827] rounded-[17px] shadow-sm mt-6 p-6"
//       >

//         <div className="flex justify-between mb-6">
//           <div>
//             <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Recent Activity</h3>
//             <p className="text-sm text-gray-400 dark:text-slate-400">
//               Your recent activities are listed below
//             </p>
//           </div>

//           <span className="text-blue-600 dark:text-blue-400 text-sm cursor-pointer hover:underline">
//             View All
//           </span>
//         </div>

//         <motion.div variants={stagger} initial="hidden" animate="show">
//           {[
//      {
//   title: "Password changed",
//   desc: "You changed your password",
//   time: "5 hours ago",
//   color: "bg-purple-600",
//   bg: "bg-purple-00 dark:bg-purple-500/15",
// },
// {
//   title: "Resolved Ticket",
//   desc: "SMS verification not working",
//   time: "2 days ago",
//   color: "bg-green-600",
//   bg: "bg-green-400 dark:bg-green-500/15",
// },
// {
//   title: "Assigned to",
//   desc: "Feature request: Dark mode",
//   time: "5 hours ago",
//   color: "bg-orange-600",
//   bg: "bg-orange-400 dark:bg-orange-500/15",
// },
// {
//   title: "Created ticket",
//   desc: "Dashboard not loading",
//   time: "2 hours ago",
//   color: "bg-blue-600",
//   bg: "bg-blue-400 dark:bg-blue-500/15",
// },
//           ].map((item, i) => (
//             <motion.div
//               key={i}
//               variants={fadeUp}
//               whileHover={{ x: 6 }}
//               className="flex gap-4 py-5 border-b border-gray-200 dark:border-slate-700 last:border-none"
//             >
//               <div
//   className={`
//     w-10 h-10
//     flex items-center justify-center
//     rounded-full

//     ${
//       item.color === "bg-purple-600"
//         ? "bg-purple-100 dark:bg-purple-500/15"

//         : item.color === "bg-green-600"
//         ? "bg-green-100 dark:bg-green-500/15"

//         : item.color === "bg-orange-600"
//         ? "bg-orange-100 dark:bg-orange-500/15"

//         : "bg-blue-100 dark:bg-blue-500/15"
//     }
//   `}
// >
//   <div
//     className={`
//       w-2.5 h-2.5 rounded-full
//       ${item.color}
//     `}
//   />
// </div>

//               <div>
//                 <p className="text-sm font-semibold text-gray-900 dark:text-white">
//                   {item.title}{" "}
//                   <span className="text-gray-500 dark:text-slate-400 font-medium">
//                     {item.desc}
//                   </span>
//                 </p>
//                 <p className="text-xs text-gray-400 dark:text-slate-500 mt-1">{item.time}</p>
//               </div>
//             </motion.div>
//           ))}
//         </motion.div>
//       </motion.div>

//     </div>
//   );
// }


import { useState, useEffect } from "react";
import {
  Mail,
  MapPin,
  Calendar,
  SquarePen,
  TrendingUp,
  Phone,
  User,
} from "lucide-react";
import { motion } from "framer-motion";
import { useOutletContext, useNavigate } from "react-router-dom";

// Use correct paths for all images
import profilebg from "../../assets/dashboard/profile-bg.jpg";
import resived from "../../assets/dashboard/resived.png";
import progress from "../../assets/dashboard/progress.png";
import pending from "../../assets/dashboard/pending.png";
import defaultProfile from "../../assets/dashboard/profile.jpg";
import api from "../../utils/axiosConfig";

export default function ViewProfile() {
  const [status, setStatus] = useState("Available");
  const [user, setUser] = useState(null);
  const [profileImage, setProfileImage] = useState(null);
  const [imageError, setImageError] = useState(false);
  const [bgImageLoaded, setBgImageLoaded] = useState(false);
  const [stats, setStats] = useState({
    totalCreated: 0,
    resolved: 0,
    inProgress: 0,
    pending: 0,
  });
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { darkMode } = useOutletContext();

  // Fetch user data from API
  useEffect(() => {
    fetchUserData();
    fetchTicketStats();
  }, []);

  useEffect(() => {
    const savedStatus = localStorage.getItem("userStatus");
    if (savedStatus) setStatus(savedStatus);
  }, []);

  useEffect(() => {
    const handleStorage = () => {
      const updatedStatus = localStorage.getItem("userStatus");
      if (updatedStatus) setStatus(updatedStatus);
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);
  const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";
  const fetchUserData = async () => {
    try {
      setLoading(true);
      const storedUser = JSON.parse(localStorage.getItem("user"));

      if (!storedUser?.id) {
        console.log("No user found");
        setLoading(false);
        return;
      }

      const response = await api.get(`/users/${storedUser.id}`);
      const userData = response.data;
      console.log("User data fetched:", userData);

      setUser(userData);

      // Set profile image if exists
      if (userData.profile_picture) {
        const imageUrl = `${API_BASE_URL}/profilepic_uploads/${userData.profile_picture}`;
        setProfileImage(imageUrl);
        setImageError(false);
      } else {
        setProfileImage(null);
      }
    } catch (error) {
      console.error("Error fetching user data:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchTicketStats = async () => {
    try {
      const response = await api.get("/tickets/");
      const tickets = response.data || [];

      const normalizeTicketStatus = (value) =>
        String(value || "")
          .trim()
          .toLowerCase()
          .replace(/[\s_-]+/g, "");

      // Count tickets by status
      let resolvedCount = 0;
      let inProgressCount = 0;
      let pendingCount = 0;
      let uncategorizedCount = 0;

      tickets.forEach((ticket) => {
        const status = normalizeTicketStatus(ticket.status);

        if (["completed", "resolved", "done", "closed"].includes(status)) {
          resolvedCount++;
        } else if (["inprogress", "in progress", "progress"].includes(status)) {
          inProgressCount++;
        } else if (["pending", "open", "new", "waiting"].includes(status)) {
          pendingCount++;
        } else {
          // ✅ Count uncategorized tickets (NULL, empty, or unknown status)
          uncategorizedCount++;
          console.log("Uncategorized ticket:", ticket.id, "Status:", ticket.status);
        }
      });

      // ✅ Log the breakdown for debugging
      console.log("📊 Ticket Status Breakdown:");
      console.log("  Resolved:", resolvedCount);
      console.log("  In Progress:", inProgressCount);
      console.log("  Pending:", pendingCount);
      console.log("  Uncategorized:", uncategorizedCount);
      console.log("  Total Created:", tickets.length);
      console.log("  Sum:", resolvedCount + inProgressCount + pendingCount + uncategorizedCount);

      setStats({
        totalCreated: tickets.length,
        resolved: resolvedCount,
        inProgress: inProgressCount,
        pending: pendingCount,
        uncategorized: uncategorizedCount, // ← Optional: track missing tickets
      });
    } catch (error) {
      console.error("Error fetching ticket stats:", error);
    }
  };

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

  // Format date
  const formatDate = (dateString) => {
    if (!dateString) return "Not available";
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return "Not available";
      return date.toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    } catch (error) {
      return "Not available";
    }
  };

  // Get join date from user data
  const getJoinDate = () => {
    if (user?.created_at) return formatDate(user.created_at);
    if (user?.join_date) return formatDate(user.join_date);
    if (user?.registered_at) return formatDate(user.registered_at);
    return "Not available";
  };

  // animations
  const fadeUp = {
    hidden: { opacity: 0, y: 30 },
    show: { opacity: 1, y: 0, transition: { duration: 0.5 } },
  };

  const stagger = {
    hidden: {},
    show: {
      transition: {
        staggerChildren: 0.15,
      },
    },
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[2200px] mx-auto py-0 font-[Inter]">
      <motion.div
        variants={fadeUp}
        initial="hidden"
        animate="show"
        className="bg-white dark:bg-[#101828] rounded-[17px] shadow-sm overflow-hidden w-full max-w-[1180px] xl:max-w-[1400px] 2xl:max-w-[2200px] mx-auto"
      >
        {/* BG IMAGE with fallback to gradient */}
        <div className="h-[220px] md:h-[260px] xl:h-[300px] w-full relative">
          {!bgImageLoaded && (
            <div className="absolute inset-0 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500" />
          )}
          <img
            src={profilebg}
            className={`w-full h-full object-cover transition-opacity duration-500 ${bgImageLoaded ? 'opacity-100' : 'opacity-0'}`}
            alt="Background"
            onLoad={() => setBgImageLoaded(true)}
            onError={(e) => {
              console.log("Background image failed to load");
              setBgImageLoaded(false);
            }}
          />
        </div>

        {/* CONTENT */}
        <div className="relative px-4 pb-8 sm:px-6 sm:pb-10 md:px-10">
          {/* MAIN ROW - FLEX with proper spacing */}
          <div className="relative mt-10 flex flex-col items-center gap-4 sm:flex-row sm:flex-wrap sm:items-start sm:gap-0">

            {/* ================= LEFT (USER) ================= */}
            <div className="flex w-full min-w-0 flex-col items-center sm:w-auto sm:min-w-[200px]">
              {/* AVATAR to Iniital */}
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="-mt-[120px] mb-4"
              >
                <div className="absolute inset-0 rounded-full bg-gradient-to-r from-blue-500 to-purple-600 -z-10 scale-110 blur-md opacity-50"></div>
                {profileImage && !imageError ? (
                  <img
                    src={profileImage}
                    className="w-[130px] h-[130px] md:w-[170px] md:h-[170px] rounded-full border-[6px] md:border-[8px] border-white dark:border-gray-800 object-cover shadow-xl"
                    alt="Profile"
                    onError={() => setImageError(true)}
                  />
                ) : (
                  <div className="w-[130px] h-[130px] md:w-[170px] md:h-[170px] rounded-full border-[6px] md:border-[8px] dark:border-gray-800 bg-blue-600 flex items-center justify-center text-white font-bold text-4xl md:text-5xl shadow-xl">
                    {(() => {
                      const name = user?.full_name || user?.name || "";
                      const parts = name.trim().split(/\s+/).filter(Boolean);

                      if (!parts.length) return "U";
                      if (parts.length === 1) return parts[0][0].toUpperCase();

                      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
                    })()}
                  </div>

                )}
              </motion.div>

              {/* NAME */}
              <h2 className="text-[20px] md:text-[22px] font-semibold text-gray-900 dark:text-white text-center">
                {user?.full_name || user?.name || "John Doe"}
              </h2>

              {/* STATUS & ROLE */}
              <div className="flex items-center gap-3 mt-2">
                <span className={`flex items-center gap-1 text-[12px] font-medium ${statusStyle.text}`}>
                  <span className={`w-2 h-2 ${statusStyle.dot} rounded-full`} />
                  {status === "Available" ? "Online" : status}
                </span>

                <span className="bg-blue-100 dark:bg-blue-500/10 text-blue-600 dark:text-blue-300 text-[11px] px-3 py-[2px] rounded-full">
                  {user?.role || user?.user_type || "User"}
                </span>
              </div>
            </div>

            {/* ================= CENTER (INFO) ================= */}
            <div className="mt-4 grid w-full min-w-0 flex-1 grid-cols-1 gap-x-8 gap-y-6 text-[13px] text-gray-600 dark:text-slate-300 sm:ml-8 sm:mt-4 md:mt-0 md:grid-cols-2">
              {/* EMAIL */}
              <div className="flex items-center gap-3">
                <Mail size={18} className="text-gray-400 dark:text-slate-500 shrink-0" />
                <div className="min-w-0">
                  <p className="text-gray-400 dark:text-slate-500 text-[11px]">Email</p>
                  <p className="font-medium text-[14px] text-gray-900 dark:text-slate-100 truncate">
                    {user?.email || "Not provided"}
                  </p>
                </div>
              </div>

              {/* DEPARTMENT */}
              <div className="flex items-center gap-3">
                <MapPin size={18} className="text-gray-400 dark:text-slate-500 shrink-0" />
                <div className="min-w-0">
                  <p className="text-gray-400 dark:text-slate-500 text-[11px]">Department</p>
                  <p className="font-medium text-[14px] text-gray-900 dark:text-slate-100 truncate">
                    {user?.department || "Not specified"}
                  </p>
                </div>
              </div>

              {/* CONTACT */}
              <div className="flex items-center gap-3">
                <Phone size={18} className="text-gray-400 dark:text-slate-500 shrink-0" />
                <div className="min-w-0">
                  <p className="text-gray-400 dark:text-slate-500 text-[11px]">Contact</p>
                  <p className="font-medium text-[14px] text-gray-900 dark:text-slate-100 truncate">
                    {user?.contact || user?.phone || "Not provided"}
                  </p>
                </div>
              </div>

              {/* JOINED */}
              <div className="flex items-center gap-3">
                <Calendar size={18} className="text-gray-400 dark:text-slate-500 shrink-0" />
                <div className="min-w-0">
                  <p className="text-gray-400 dark:text-slate-500 text-[11px]">Joined</p>
                  <p className="font-medium text-[14px] text-gray-900 dark:text-slate-100 truncate">
                    {getJoinDate()}
                  </p>
                </div>
              </div>
            </div>

            {/* ================= RIGHT (EDIT BUTTON) ================= */}
            <div className="relative mt-0 self-end sm:absolute sm:-right-4 sm:top-0 sm:mt-4 md:relative md:right-0 md:ml-4 md:mt-0">
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => navigate("/settings")}
                className="h-[36px] px-4 rounded-[14px] border border-gray-200 dark:border-slate-700 flex items-center gap-2 text-gray-600 dark:text-slate-200 hover:text-black dark:hover:text-white shadow-[0_6px_20px_rgba(0,0,0,0.08)] transition-all whitespace-nowrap bg-white dark:bg-[#111827]"
              >
                <SquarePen size={17} />
                <span className="text-[14px] font-medium">Edit Profile</span>
              </motion.button>
            </div>
          </div>
        </div>
      </motion.div>

      {/* ================= STATS ================= */}
      <motion.div
        variants={stagger}
        initial="hidden"
        animate="show"
        className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-6 lg:grid-cols-4"
      >
        {[
          { value: stats.totalCreated, label: "Total Created", color: "blue", icon: <TrendingUp /> },
          { value: stats.resolved, label: "Resolved", img: resived, color: "green" },
          { value: stats.inProgress, label: "In Progress", img: progress, color: "orange" },
          { value: stats.pending, label: "Pending", img: pending, color: "pink" },
        ].map((item, i) => (
          <motion.div
            key={i}
            variants={fadeUp}
            whileHover={{ scale: 1.05 }}
            className="flex flex-col gap-3 rounded-[17px] border border-gray-200 bg-white p-4 dark:border-slate-700 dark:bg-[#111827] sm:p-6"
          >
            <div className={`w-12 h-12 rounded-full flex items-center justify-center bg-${item.color}-100 dark:bg-${item.color}-500/10`}>
              {item.img ? (
                <img src={item.img} className="w-5 h-5 object-contain" alt={item.label} />
              ) : (
                <TrendingUp size={20} className={`text-${item.color}-600`} />
              )}
            </div>
            <h3 className="text-2xl font-semibold text-gray-900 dark:text-white">{item.value}</h3>
            <p className="text-gray-500 dark:text-slate-300 text-sm">{item.label}</p>
          </motion.div>
        ))}
      </motion.div>


      {/* ================= ACTIVITY ================= */}
      <motion.div
        variants={fadeUp}
        initial="hidden"
        animate="show"
        className="bg-white dark:bg-[#111827] border border-gray-200 dark:border-slate-700 rounded-[17px] shadow-sm mt-6 px-6 pt-6 pb-6 mb-6"
      >
        <div className="flex flex-col sm:flex-row justify-between mb-6 gap-4">
          <div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Recent Activity</h3>
            <p className="text-sm text-gray-400 dark:text-slate-400">
              Your recent activities are listed below
            </p>
          </div>
          {/* ✅ FIXED: Added onClick handler */}
          <span
            onClick={() => {
              console.log("🔍 Navigating to /activity-history");
              navigate("/activity-history");
            }}
            className="text-blue-600 dark:text-blue-400 text-sm cursor-pointer hover:underline"
          >
            View All
          </span>
        </div>

        <motion.div variants={stagger} initial="hidden" animate="show">
          {[
            {
              title: "Profile Viewed",
              desc: "You viewed your profile",
              time: "Just now",
              color: "bg-blue-600",
              bg: "bg-blue-100 dark:bg-blue-500/15",
            },
            {
              title: "Account Active",
              desc: "You are currently logged in",
              time: "Now",
              color: "bg-green-600",
              bg: "bg-green-100 dark:bg-green-500/15",
            },
          ].map((item, i) => (
            <motion.div
              key={i}
              variants={fadeUp}
              whileHover={{ x: 6 }}
              className="flex gap-4 py-5 border-b border-gray-200 dark:border-slate-700 last:border-none"
            >
              <div className={`w-10 h-10 flex items-center justify-center rounded-full ${item.bg}`}>
                <div className={`w-2.5 h-2.5 rounded-full ${item.color}`} />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900 dark:text-white">
                  {item.title}{" "}
                  <span className="text-gray-500 dark:text-slate-400 font-medium">
                    {item.desc}
                  </span>
                </p>
                <p className="text-xs text-gray-400 dark:text-slate-500 mt-1">{item.time}</p>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </motion.div>
    </div>
  );
}
