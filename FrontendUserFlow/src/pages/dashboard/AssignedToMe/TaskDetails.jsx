// import {
//   ArrowLeft,
//   MessageSquare,
//   Paperclip,
//   Send,
//   Tag,
//   AlertCircle,
//   ChevronDown,
//   FileText,
//   Image as ImageIcon,
//   CalendarDays,
//   Flag,
//   Building2,
// } from "lucide-react";

// import { useNavigate } from "react-router-dom";
// import { useLocation, useParams } from "react-router-dom";
// import { useState, useEffect } from "react";


// const SectionHeader = ({ icon: Icon, title, count }) => (
//   <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
//     <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0">
//       {Icon && (
//         <Icon className="w-5 h-5 text-[#64748B] dark:text-[#A0A0A0]" />
//       )}

//       <h2 className="text-[18px] font-semibold tracking-wide text-[#64748B] dark:text-[#94A3B8] uppercase">
//         {title}
//       </h2>
//     </div>

//     {count && (
//       <div className="w-7 h-7 rounded-full bg-[#F1F5F9] dark:bg-white/10 flex items-center justify-center text-xs font-semibold text-[#64748B] dark:text-[#CBD5E1]">
//         {count}
//       </div>
//     )}
//   </div>
// );

// export default function TaskDetails() {

//     const navigate = useNavigate();

//     const [statusOpen, setStatusOpen] = useState(false);

//     const [status, setStatus] = useState("In Progress");

//     const [comments, setComments] = useState([]);

//     const location = useLocation();

//     const { id } = useParams();

//     const task = location.state;

//     const fetchComments = async () => {
//       try {
//         const res = await api.get(`/tickets/${id}/comments`);

//         setComments(res.data);

//       } catch (err) {
//         console.error(err);
//       }
//     };

//     useEffect(() => {
//       fetchComments();
//     }, []);

//   return (
//     <div className="w-full min-h-screen bg-[#F8FAFC] dark:bg-[#101828] p-0 transition-colors duration-300">
//       {/* TOP */}
//       <div className="task-fade-in flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 xl:mb-8 min-w-0">
//   {/* LEFT breadcrumb */}
//   <div className="flex items-center gap-2 text-sm min-w-0 text-[#64748B] dark:text-[#94A3B8] font-medium">
//     <button
//       onClick={() => navigate(-1)}
//       className="flex items-center gap-2 hover:text-black dark:hover:text-white transition-all"
//     >
//       <ArrowLeft className="w-4 h-4" />
//       <span>Assigned to Me</span>
//     </button>

//     <span>/</span>

//     <span className="text-[#0F172A] dark:text-white">
//     </span>
//   </div>

//   {/* RIGHT BUTTON */}
//   <button className="w-full sm:w-auto h-[48px] px-6 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-md hover:shadow-lg transition-all">
//     Sent for Review
//   </button>
// </div>
//       <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-6 2xl:gap-8 min-w-0">
//         {/* LEFT */}
//         <div className="min-w-0 xl:col-span-8 space-y-4 sm:space-y-4 sm:space-y-6 2xl:space-y-7">
//           {/* HEADER CARD */}
//           <div className="bg-white dark:bg-[#0F172A] rounded-[28px] border border-[#E2E8F0] dark:border-white/10 p-4 sm:p-6 xl:p-8 2xl:p-9 shadow-sm task-card task-fade-up hover:shadow-lg dark:hover:shadow-[0_12px_35px_rgba(0,0,0,0.22)]">
//             <div className="flex items-center justify-between gap-4 min-w-0">
//               <div className="flex items-center gap-3">
//                 <div className="px-4 py-2 rounded-full border border-orange-200 bg-orange-50 text-orange-500 text-sm font-semibold">
//                   ● HIGH
//                 </div>

//                 <div className="px-4 py-2 rounded-full border border-blue-200 bg-blue-50 text-blue-600 text-sm font-semibold">
//                   ⓘ Open
//                 </div>
//               </div>

//               <span className="text-[#94A3B8] font-semibold">
//                 #00001
//               </span>
//             </div>

//            <h1 className="mt-6 sm:mt-8 text-2xl sm:text-3xl md:text-[42px] font-bold text-[#0F172A] dark:text-white leading-tight transition-colors duration-300">
//               {task?.title}
//             </h1>

//             <p className="text-[#64748B] dark:text-[#94A3B8] text-base sm:text-lg md:text-[22px] mt-3 break-words">
//               Support Hub
//             </p>
// <div className="flex flex-wrap items-center gap-3 sm:gap-6 mt-5 sm:mt-6">

//   {["bug", "sync", "file-size"].map((tag, index) => (
//     <div
//       key={tag}
//       className="flex items-center gap-2"
//     >
//       {/* Only first tag has icon */}
//       {index === 0 && (
//         <Tag className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8]" />
//       )}

//       <span className="text-[14px] font-medium text-[#0F172A] dark:text-white">
//         #{tag}
//       </span>
//     </div>
//   ))}

// </div>
//           </div>

//           {/* DESCRIPTION */}
//           <div className="bg-white dark:bg-[#0F172A] rounded-[28px] border border-[#E2E8F0] dark:border-white/10 p-4 sm:p-6 xl:p-8 2xl:p-9 shadow-sm task-card task-fade-up hover:shadow-lg dark:hover:shadow-[0_12px_35px_rgba(0,0,0,0.22)] transition-all">
//             <SectionHeader icon={FileText} title="Description" />
// <p className="mt-6 text-[16px] leading-[28px] text-[#475569] dark:text-[#CBD5E1]">
//   {task?.description || "No description available"}
// </p>
//           </div>

//           {/* ATTACHMENTS */}
//           <div className="bg-white dark:bg-[#0F172A] rounded-[28px] border border-[#E2E8F0] dark:border-white/10 p-4 sm:p-6 xl:p-8 2xl:p-9 shadow-sm task-card task-fade-up hover:shadow-lg dark:hover:shadow-[0_12px_35px_rgba(0,0,0,0.22)] transition-all">
//             <SectionHeader icon={Paperclip} title="Attachments" count={task?.attachments?.length || 0} />

//             <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 mt-6 sm:mt-8 min-w-0">
//              {task?.attachments?.length > 0 ? (
//   task.attachments.map((file, index) => (
//     <div
//       key={index}
//       className="min-h-[96px] h-auto rounded-2xl border border-[#E2E8F0] dark:border-white/10 bg-transparent dark:bg-[#020817] px-5 flex items-center gap-4 transition-all"
//     >
//       <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center shrink-0">
//         <ImageIcon className="w-6 h-6 text-blue-500 dark:text-blue-400" />
//       </div>

//       <div className="flex flex-col justify-center min-w-0">
//         <h3 className="font-semibold text-[#0F172A] dark:text-white truncate">
//           {file.filename}
//         </h3>

//         <p className="text-sm text-[#64748B] dark:text-[#94A3B8] mt-1">
//           Attachment
//         </p>
//       </div>
//     </div>
//   ))
// ) : (
//   <p className="text-gray-500">No attachments available</p>
// )}
//             </div>
//           </div>

//           {/* COMMENTS */}
//           <div className="bg-white dark:bg-[#0F172A] rounded-[28px] border border-[#E2E8F0] dark:border-white/10 p-4 sm:p-6 xl:p-8 2xl:p-9 shadow-sm task-card task-fade-up hover:shadow-lg dark:hover:shadow-[0_12px_35px_rgba(0,0,0,0.22)] transition-all">
//             <SectionHeader icon={MessageSquare} title="Comments" count={comments.length} />

//             <div className="mt-6 flex flex-col gap-4">
//   {comments.length > 0 ? (
//     comments.map((comment) => (
//       <div
//         key={comment.id}
//         className="task-fade-up p-4 rounded-2xl border border-[#E2E8F0] dark:border-white/10 bg-[#F8FAFC] dark:bg-[#020817] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm"
//       >
//         <p className="font-semibold text-[#0F172A] dark:text-white">
//           {comment.user_name}
//         </p>

//         <p className="text-sm text-[#475569] dark:text-[#CBD5E1] mt-2">
//           {comment.comment}
//         </p>
//       </div>
//     ))
//   ) : (
//     <p className="text-gray-500">No comments available</p>
//   )}
// </div>
//             {/* INPUT */}
//             <div className="mt-8 sm:mt-10 border-t border-[#E2E8F0] dark:border-white/10 pt-6 sm:pt-8">
//               <div className="flex flex-col sm:flex-row gap-4 min-w-0">
//                 <img
//                   className="w-14 h-14 rounded-full"
//                 />

//                 <div className="flex-1">
//                   <textarea
//   placeholder="Add a comment... (Shift+Enter for new line)"
//   className="w-full min-h-[120px] h-[120px] rounded-2xl border border-[#E2E8F0] dark:border-white/10 bg-[#F8FAFC] dark:bg-[#020817] text-black dark:text-[#E2E8F0] p-5 outline-none resize-none placeholder:text-[#94A3B8]"
// />

//                   <div className="flex justify-stretch sm:justify-end mt-4 sm:mt-5">
//                     <button className="w-full sm:w-auto h-[52px] px-6 rounded-xl bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white font-semibold flex items-center gap-2 shadow-md hover:shadow-lg transition-all">
//   <Send className="w-4 h-4" />
//   Post Comment
// </button>
//                   </div>
//                 </div>
//               </div>
//             </div>
//           </div>
//         </div>

//         {/* RIGHT */}
//         <div className="min-w-0 xl:col-span-4 space-y-4 sm:space-y-4 sm:space-y-6 2xl:space-y-7">
//           {/* STATUS */}
//           <div className="bg-white dark:bg-[#0F172A] rounded-[28px] border border-[#E2E8F0] dark:border-white/10 p-4 sm:p-6 xl:p-8 2xl:p-9 shadow-sm task-card task-fade-up hover:shadow-lg dark:hover:shadow-[0_12px_35px_rgba(0,0,0,0.22)] transition-all">
//             <h2 className="text-[18px] font-bold tracking-wide text-[#64748B]">
//               STATUS & ACTIONS
//             </h2>

//             <div className="mt-8">
//               <div className="flex items-center justify-between">
//                 <div className="flex items-center justify-between text-sm">
//   <span className="text-[#64748B] dark:text-[#94A3B8]">Progress</span>
//   <span className="font-semibold text-[#0F172A] dark:text-white"></span>
// </div>

//                 <p className="font-bold text-[#0F172A]">

//                 </p>
//               </div>

//              <div className="w-full h-2 bg-[#E2E8F0] dark:bg-white/10 rounded-full mt-3">
//   <div className="w-[25%] h-full bg-blue-500 rounded-full" />
// </div>

//             <div className="relative mt-6">
//   <button
//     disabled={isUpdatingStatus}
//                  onClick={() => setStatusOpen(!statusOpen)}
//     className="w-full h-[56px] rounded-xl border border-[#BFDBFE] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm dark:border-blue-500/20 bg-[#EFF6FF] dark:bg-blue-500/10 flex items-center justify-between px-4 text-blue-600 dark:text-blue-400 font-semibold hover:bg-blue-100 dark:hover:bg-blue-500/20 transition-all"
//   >
//     <div className="flex items-center gap-2">
//       <AlertCircle className="w-4 h-4" />
//       {status}
//     </div>

//     <ChevronDown className="w-4 h-4" />
//   </button>

//   {/* DROPDOWN */}
//   {statusOpen && (
//     <div className="task-fade-in absolute top-[110%] left-0 w-full bg-white dark:bg-[#020817] border border-[#E2E8F0] dark:border-white/10 rounded-xl shadow-lg overflow-hidden z-10">
//       {["Open", "In Progress", "Review", "Resolved", "Closed"].map((item) => (
//         <div
//           key={item}
//           onClick={() => {
//             setStatus(item);
//             setStatusOpen(false);
//           }}
//           className="px-4 py-3 text-sm text-[#475569] dark:text-[#CBD5E1] hover:bg-[#F1F5F9] dark:hover:bg-white/5 cursor-pointer transition"
//         >
//           {item}
//         </div>
//       ))}
//     </div>
//   )}
// </div>
//             </div>
//           </div>

//           {/* DETAILS */}
//           <div className="bg-white dark:bg-[#0F172A] rounded-[28px] border border-[#E2E8F0] dark:border-white/10 p-4 sm:p-6 xl:p-8 2xl:p-9 shadow-sm task-card task-fade-up hover:shadow-lg dark:hover:shadow-[0_12px_35px_rgba(0,0,0,0.22)] space-y-4 sm:space-y-6 2xl:space-y-7 transition-all">
//             <h2 className="text-[18px] font-bold tracking-wide text-[#64748B]">
//               TICKET DETAILS
//             </h2>

//             {[
//   ["Created", task?.created_at || "N/A"],
//   ["Priority", task?.priority || "N/A"],
//   ["Department", "Designer"],
//   ["Comments", comments.length],
//   ["Attachments", task?.attachments?.length || 0],
// ].map(([label, value]) => (
//   <div key={label} className="flex items-center justify-between">

//     {/* LEFT */}
//     <span className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
//       {label}
//     </span>

//     {/* RIGHT */}
//     <span className="flex items-center gap-2 text-[14px] font-medium">

//       {/* ICONS ONLY FOR NUMBERS */}
//       {label === "Comments" && (
//         <MessageSquare className="w-4 h-4 text-[#94A3B8]" />
//       )}

//       {label === "Attachments" && (
//         <Paperclip className="w-4 h-4 text-[#94A3B8]" />
//       )}

//       {/* PRIORITY STYLE */}
//       {label === "Priority" ? (
//         <span className="px-2 py-1 rounded-md bg-orange-100 text-orange-600 text-xs font-semibold">
//          {task?.priority}
//         </span>
//       ) : (
//         <span className="text-[#0F172A] dark:text-white">
//           {value}
//         </span>
//       )}
//     </span>
//   </div>
// ))}
//           </div>

//           {/* ASSIGNED */}
//           <div className="bg-white dark:bg-[#0F172A] rounded-[28px] border border-[#E2E8F0] dark:border-white/10 p-4 sm:p-6 xl:p-8 2xl:p-9 shadow-sm task-card task-fade-up hover:shadow-lg dark:hover:shadow-[0_12px_35px_rgba(0,0,0,0.22)] transition-all">
//             <h2 className="text-[18px] font-bold tracking-wide text-[#64748B]">
//               ASSIGNED TO
//             </h2>

//             <div className="mt-6 flex items-center gap-4 rounded-2xl min-w-0 border border-[#E2E8F0] dark:border-white/10 bg-transparent dark:bg-[#020817] p-4 transition-all">
//              <div className="relative">
//   <img
//     className="w-16 h-16 rounded-full"
//   />

//   <span className="absolute bottom-1 right-1 w-3 h-3 bg-green-500 border-2 border-white dark:border-[#0F172A] rounded-full"></span>
// </div>

//               <div>
//                 <h3 className="font-bold text-[#0F172A]">

//                 </h3>

//                 <p className="text-[#64748B]">

//                 </p>
//               </div>
//             </div>
//           </div>

//           {/* REPORTED */}
//           <div className="bg-white dark:bg-[#0F172A] rounded-[28px] border border-[#E2E8F0] dark:border-white/10 p-4 sm:p-6 xl:p-8 2xl:p-9 shadow-sm task-card task-fade-up hover:shadow-lg dark:hover:shadow-[0_12px_35px_rgba(0,0,0,0.22)] transition-all">
//             <h2 className="text-[18px] font-bold tracking-wide text-[#64748B]">
//               REPORTED BY
//             </h2>

//             <div className="mt-6 flex items-center gap-4 min-w-0">
//               <img
//                 className="w-16 h-16 rounded-full"
//               />

//               <div>
//                 <h3 className="font-bold text-[#0F172A]">

//                 </h3>

//                 <p className="text-[#64748B]">User</p>

//                 <p className="text-[#94A3B8] mt-1">

//                 </p>
//               </div>
//             </div>
//           </div>

//           {/* STATS */}
//           <div className="task-card task-fade-up rounded-[28px] bg-gradient-to-br from-blue-500 to-purple-600 p-4 sm:p-6 xl:p-8 shadow-xl text-white hover:shadow-2xl">
//             <h2 className="text-[18px] font-bold tracking-wide">
//               TICKET STATS
//             </h2>

//             <div className="grid grid-cols-2 gap-4 mt-8">
//               <div className="h-[100px] sm:h-[120px] rounded-2xl bg-white/10 flex flex-col items-center justify-center transition-all duration-200 hover:bg-white/15 hover:scale-[1.02]">
//                 <h3 className="text-3xl sm:text-[42px] font-bold">3</h3>

//                 <p className="text-white/80">Comments</p>
//               </div>

//               <div className="h-[100px] sm:h-[120px] rounded-2xl bg-white/10 flex flex-col items-center justify-center transition-all duration-200 hover:bg-white/15 hover:scale-[1.02]">
//                 <h3 className="text-3xl sm:text-[42px] font-bold"></h3>

//                 <p className="text-white/80">Attachments</p>
//               </div>
//             </div>

//             <div className="h-[120px] rounded-2xl bg-white/10 flex flex-col items-center justify-center mt-4">
//               <h3 className="text-3xl sm:text-[42px] font-bold"></h3>

//               <p className="text-white/80">Completion</p>
//             </div>
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// }

import {
  ArrowLeft,
  MessageSquare,
  Paperclip,
  Send,
  Tag,
  AlertCircle,
  ChevronDown,
  FileText,
  Image as ImageIcon,
} from "lucide-react";

import { useNavigate } from "react-router-dom";
import { useParams } from "react-router-dom";
import { useState, useEffect } from "react";
import api from "../../../utils/axiosConfig";
import toast from "react-hot-toast";

// Resolve stored filenames, upload paths, and complete profile image URLs.
const getProfileImageUrl = (value) => {
  const path = String(value ?? "").trim().replace(/\\/g, "/");
  if (!path) return "";
  if (/^(https?:\/\/|data:|blob:|\/\/)/i.test(path)) return path;
  const relativePath = path.replace(/^\/+/, "");
  const uploadPath = relativePath.startsWith("profilepic_uploads/")
    ? relativePath
    : `profilepic_uploads/${relativePath}`;
  return `${api.defaults.baseURL.replace(/\/+$/, "")}/${uploadPath}`;
};
// Helper function to get user initials
const getUserInitials = (name) => {
  if (!name) return 'U';
  return name
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
};

// Keep the fallback in the same position when an image is unavailable.
const UserAvatar = ({ user, size = "w-16 h-16", textSize = "text-xl", gradient = "from-blue-500 to-purple-500" }) => {
  const src = getProfileImageUrl(user?.profile_picture || user?.image);
  const [failedSrc, setFailedSrc] = useState(null);
  return (
    <div className={`${size} rounded-full bg-gradient-to-r ${gradient} flex items-center justify-center text-white font-bold ${textSize} flex-shrink-0 overflow-hidden`}>
      {src && failedSrc !== src ? (
        <img key={src} src={src} alt={user?.full_name || "User"}
          className="w-full h-full object-cover" onError={() => setFailedSrc(src)} />
      ) : getUserInitials(user?.full_name)}
    </div>
  );
};

const SectionHeader = ({ icon: Icon, title, count }) => (
  <div className="flex items-center justify-between">
    <div className="flex items-center gap-3">
      {Icon && <Icon className="w-5 h-5 text-[#64748B] dark:text-[#A0A0A0]" />}
      <h2 className="text-[18px] font-semibold tracking-wide text-[#64748B] dark:text-[#94A3B8] uppercase">
        {title}
      </h2>
    </div>
    {count !== undefined && (
      <div className="w-7 h-7 rounded-full bg-[#F1F5F9] dark:bg-white/10 flex items-center justify-center text-xs font-semibold text-[#64748B] dark:text-[#CBD5E1]">
        {count}
      </div>
    )}
  </div>
);

export default function TaskDetails() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [statusOpen, setStatusOpen] = useState(false);
  const [status, setStatus] = useState("In Progress");
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [ticket, setTicket] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  useEffect(() => {
    let active = true;
    const fetchCurrentUser = async () => {
      try {
        const storedUser = JSON.parse(localStorage.getItem("user") || "null");
        if (!storedUser) return;
        if (active) setCurrentUser(storedUser);
        if (storedUser.id) {
          const response = await api.get(`/users/${storedUser.id}`);
          if (active) setCurrentUser(response.data);
        }
      } catch (error) {
        console.error("Failed to load comment author profile:", error);
      }
    };
    fetchCurrentUser();
    return () => { active = false; };
  }, []);

  const [loading, setLoading] = useState(true);

  const fetchTicket = async () => {
    try {
      const res = await api.get(`/tickets/${id}`);
      console.log("TICKET DETAILS:", res.data);
      console.log("Created by image:", res.data.created_by?.image);
      console.log("Assigned engineer image:", res.data.assigned_engineer?.image);
      setTicket(res.data);
      if (res.data.status) {
        setStatus(res.data.status === "InProgress" ? "In Progress" : res.data.status);
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to load ticket details");
    } finally {
      setLoading(false);
    }
  };

  const fetchComments = async () => {
    try {
      const res = await api.get(`/tickets/${id}/comments`);
      setComments(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddComment = async () => {
    if (!newComment.trim()) {
      toast.error("Please enter a comment");
      return;
    }

    setSubmitting(true);
    try {
      await api.post(`/tickets/${id}/comments`, { comment: newComment });
      toast.success("Comment added successfully");
      setNewComment("");
      fetchComments();
    } catch (err) {
      console.error(err);
      toast.error("Failed to add comment");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAttachmentDownload = async (filename) => {
    if (!filename || isDownloading) return;

    setIsDownloading(true);
    let url;
    let link;
    try {
      const response = await api.get(`/tickets/${id}/download`, {
        responseType: "blob",
        params: { filename },
      });
      url = window.URL.createObjectURL(response.data);
      link = document.createElement("a");
      link.href = url;
      link.download = filename.replace(/\\/g, "/").split("/").pop() || "attachment";
      document.body.appendChild(link);
      link.click();
    } catch (error) {
      console.error("Attachment download failed:", error);
      toast.error("Failed to download attachment. Please try again.");
    } finally {
      link?.remove();
      if (url) window.URL.revokeObjectURL(url);
      setIsDownloading(false);
    }
  };

  const handleStatusUpdate = async (newStatus) => {
    if (isUpdatingStatus) return;
    const statusMap = {
      "Open": "Pending",
      "In Progress": "InProgress",
      "Review": "Review",
      "Resolved": "Completed",
      "Closed": "Completed"
    };

    const backendStatus = statusMap[newStatus];
    if (!backendStatus) return;
    setIsUpdatingStatus(true);

    try {
      await api.put(`/tickets/${id}`, null, {
        params: { status: backendStatus }
      });
      setStatus(newStatus);
      setTicket((current) => ({ ...current, status: backendStatus }));
      toast.success(newStatus === "Review" ? "Ticket sent for review successfully" : `Status updated to ${newStatus}`);
      await fetchTicket();
    } catch (err) {
      console.error(err);
      toast.error("Failed to update status. Please try again.");
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  useEffect(() => {
    if (id) {
      fetchTicket();
      fetchComments();
    }
  }, [id]);

  const getPriorityColor = (priority) => {
    const colors = {
      high: "border-orange-200 bg-orange-50 text-orange-500",
      critical: "border-red-200 bg-red-50 text-red-500",
      medium: "border-blue-200 bg-blue-50 text-blue-500",
      low: "border-green-200 bg-green-50 text-green-500"
    };
    return colors[priority?.toLowerCase()] || "border-gray-200 bg-gray-50 text-gray-500";
  };

  const getStatusColor = (status) => {
    const colors = {
      "Pending": "border-blue-200 bg-blue-50 text-blue-600",
      "Open": "border-blue-200 bg-blue-50 text-blue-600",
      "InProgress": "border-orange-200 bg-orange-50 text-orange-500",
      "In Progress": "border-orange-200 bg-orange-50 text-orange-500",
      "Review": "border-purple-200 bg-purple-50 text-purple-600",
      "Completed": "border-green-200 bg-green-50 text-green-600",
      "Resolved": "border-green-200 bg-green-50 text-green-600"
    };
    return colors[status] || "border-gray-200 bg-gray-50 text-gray-500";
  };

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return "N/A";
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const formatCommentTime = (dateString) => {
    if (!dateString) return "—";
    // Django returns UTC datetimes without 'Z'. Append it so JS parses as UTC
    // and converts correctly to the browser's local timezone.
    const raw = String(dateString).trim();
    const normalized = /Z$|[+-]\d{2}:\d{2}$/.test(raw) ? raw : raw + 'Z';
    const date = new Date(normalized);
    if (isNaN(date.getTime())) return "—";
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  const calculateProgress = () => {
    if (!ticket) return 0;
    if (typeof ticket.progress === "number" && !isNaN(ticket.progress)) {
      return Math.min(100, Math.max(0, Math.round(ticket.progress)));
    }
    const s = String(ticket.status || status || "").trim().toLowerCase().replace(/[\s_-]+/g, "");
    if (["completed", "resolved", "done", "closed"].includes(s)) return 100;
    if (["inprogress", "in_progress", "progress"].includes(s)) return 75;
    return 0;
  };

  const getCommentCount = () => comments.length;
  const ticketAttachments = Array.isArray(ticket?.attachments) && ticket.attachments.length > 0
    ? ticket.attachments
    : ticket?.screenshot ? [ticket.screenshot] : [];
  const attachments = [...new Set([
    ...ticketAttachments,
    ...comments.map((comment) => comment.attachment),
  ].filter((filename) => typeof filename === "string" && filename.trim()))];
  const getAttachmentCount = () => attachments.length;

  if (loading) {
    return (
      <div className="w-full min-h-screen bg-[#F8FAFC] dark:bg-[#101828] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-500 dark:text-gray-400">Loading task details...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="w-full min-h-screen bg-[#F8FAFC] dark:bg-[#101828] px-0 py-0 sm:px-0 sm:py-0 xl:px-0 xl:py-0 2xl:px-0 2xl:py-0 min-[2560px]:px-12 min-[2560px]:py-10 transition-colors duration-300 overflow-x-hidden">
        <div className="task-dashboard">

      {/* TOP */}
      <div className="task-fade-in flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 xl:mb-8 min-w-0">
        <div className="flex items-center gap-2 text-sm min-w-0 text-[#64748B] dark:text-[#94A3B8] font-medium">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 hover:text-black dark:hover:text-white transition-all"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Assigned to Me</span>
          </button>
          <span>/</span>
          <span className="text-[#0F172A] dark:text-white">Task Details</span>
        </div>

        <button
          type="button"
          onClick={() => handleStatusUpdate("Review")}
          disabled={isUpdatingStatus || !ticket || status === "Review"}
          className="w-full sm:w-auto h-[48px] px-6 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isUpdatingStatus ? "Updating..." : status === "Review" ? "Sent for Review" : "Send for Review"}
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-6 2xl:gap-8 min-w-0">
        {/* LEFT COLUMN */}
        <div className="min-w-0 xl:col-span-8 space-y-4 sm:space-y-4 sm:space-y-6 2xl:space-y-7">
          {/* HEADER CARD */}
          <div className="bg-white dark:bg-[#0F172A] rounded-[28px] border border-[#E2E8F0] dark:border-white/10 p-4 sm:p-6 xl:p-8 2xl:p-9 shadow-sm task-card task-fade-up hover:shadow-lg dark:hover:shadow-[0_12px_35px_rgba(0,0,0,0.22)]">
            <div className="flex flex-wrap items-center justify-between gap-2 md:flex-nowrap md:gap-0">
            <div className="flex flex-wrap items-center gap-2 md:flex-nowrap md:gap-3">
                <div className={`px-4 py-2 rounded-full border text-sm font-semibold ${getPriorityColor(ticket?.priority)}`}>
                  ● {ticket?.priority?.toUpperCase() || "MEDIUM"}
                </div>
                <div className={`px-4 py-2 rounded-full border text-sm font-semibold ${getStatusColor(ticket?.status)}`}>
                  ⓘ {ticket?.status === "InProgress" ? "In Progress" : ticket?.status || "Open"}
                </div>
              </div>
              <span className="text-[#94A3B8] font-semibold">#{ticket?.id}</span>
            </div>

            <h1 className="mt-6 sm:mt-8 text-2xl sm:text-3xl md:text-[42px] font-bold text-[#0F172A] dark:text-white leading-tight">
              {ticket?.issue_title || "Untitled Task"}
            </h1>

            <p className="text-[#64748B] dark:text-[#94A3B8] text-base sm:text-lg md:text-[22px] mt-3 break-words">
              {ticket?.project || "Support Hub"}
            </p>

            <div className="flex flex-wrap items-center gap-3 sm:gap-6 mt-5 sm:mt-6">
              {(ticket?.tag?.split("#").filter(Boolean) || []).map((tag, index) => (
                <div key={`${tag}-${index}`} className="flex items-center gap-2">
                  {index === 0 && <Tag className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8]" />}
                  <span className="text-[14px] font-medium text-[#0F172A] dark:text-white">#{tag}</span>
                </div>
              ))}
            </div>
          </div>

          {/* DESCRIPTION */}
          <div className="bg-white dark:bg-[#0F172A] rounded-[28px] border border-[#E2E8F0] dark:border-white/10 p-4 sm:p-6 xl:p-8 2xl:p-9 shadow-sm task-card task-fade-up hover:shadow-lg dark:hover:shadow-[0_12px_35px_rgba(0,0,0,0.22)]">
            <SectionHeader icon={FileText} title="Description" />
            <p className="mt-6 text-[16px] leading-[28px] text-[#475569] dark:text-[#CBD5E1]">
              {ticket?.description || "No description available"}
            </p>
          </div>

          {/* ATTACHMENTS */}
          <div className="bg-white dark:bg-[#0F172A] rounded-[28px] border border-[#E2E8F0] dark:border-white/10 p-4 sm:p-6 xl:p-8 2xl:p-9 shadow-sm task-card task-fade-up hover:shadow-lg dark:hover:shadow-[0_12px_35px_rgba(0,0,0,0.22)]">
            <SectionHeader icon={Paperclip} title="Attachments" count={getAttachmentCount()} />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 mt-6 sm:mt-8 min-w-0">
              {attachments.length > 0 ? attachments.map((filename, index) => (
                <div key={`${filename}-${index}`} className="min-h-[96px] h-auto rounded-2xl border border-[#E2E8F0] dark:border-white/10 bg-transparent dark:bg-[#020817] px-5 flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center shrink-0">
                    <ImageIcon className="w-6 h-6 text-blue-500 dark:text-blue-400" />
                  </div>
                  <div className="flex flex-col justify-center min-w-0">
                    <button
                      type="button"
                      onClick={() => handleAttachmentDownload(filename)}
                      disabled={isDownloading}
                      className="font-semibold text-left text-[#0F172A] dark:text-white truncate hover:text-blue-600 transition-colors disabled:opacity-50"
                    >
                      {filename.replace(/\\/g, "/").split("/").pop() || "attachment"}
                    </button>
                    <p className="text-sm text-[#64748B] dark:text-[#94A3B8] mt-1">
                      <button type="button" onClick={() => handleAttachmentDownload(filename)} disabled={isDownloading} className="hover:text-green-600 disabled:opacity-50">
                        {isDownloading ? "Downloading..." : "Download"}
                      </button>
                    </p>
                  </div>
                </div>
              )) : (
                <p className="text-gray-500">No attachments available</p>
              )}
            </div>
          </div>

          {/* COMMENTS */}
          <div className="bg-white dark:bg-[#0F172A] rounded-[28px] border border-[#E2E8F0] dark:border-white/10 p-4 sm:p-6 xl:p-8 2xl:p-9 shadow-sm task-card task-fade-up hover:shadow-lg dark:hover:shadow-[0_12px_35px_rgba(0,0,0,0.22)]">
            <SectionHeader icon={MessageSquare} title="Comments" count={getCommentCount()} />

            <div className="mt-6 flex flex-col gap-4">
              {comments.length > 0 ? (
                comments.map((comment) => (
                  <div key={comment.id} className="task-fade-up p-4 rounded-2xl border border-[#E2E8F0] dark:border-white/10 bg-[#F8FAFC] dark:bg-[#020817] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm">
                    <div className="flex items-center gap-3">
                      {/* ✅ Comment user avatar */}
                      <div className="w-8 h-8 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                        {comment.user_image ? (
                          <img
                            src={
                              comment.user_image
                                ? getProfileImageUrl(comment.user_image)
                                : ""
                            }
                            className="w-8 h-8 rounded-full object-cover"
                            alt={comment.user_name || "User"}
                            onError={(e) => {
                              e.target.style.display = 'none';
                              const parent = e.target.parentElement;
                              const initials = getUserInitials(comment.user_name);
                              const fallbackDiv = document.createElement('div');
                              fallbackDiv.className = 'w-8 h-8 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 flex items-center justify-center text-white font-bold text-sm flex-shrink-0';
                              fallbackDiv.textContent = initials;
                              parent.appendChild(fallbackDiv);
                            }}
                          />
                        ) : (
                          getUserInitials(comment.user_name)
                        )}
                      </div>
                      <div>
                        <p className="font-semibold text-[#0F172A] dark:text-white">{comment.user_name || "Unknown User"}</p>
                        <p className="text-xs text-gray-400">{formatCommentTime(comment.created_at)}</p>
                      </div>
                    </div>
                    <p className="text-sm text-[#475569] dark:text-[#CBD5E1] mt-2 ml-11">{comment.comment}</p>
                  </div>
                ))
              ) : (
                <p className="text-gray-500">No comments available</p>
              )}
            </div>

            {/* ADD COMMENT INPUT */}
            <div className="mt-8 sm:mt-10 border-t border-[#E2E8F0] dark:border-white/10 pt-6 sm:pt-8">
              <div className="flex gap-4">
                <UserAvatar user={currentUser} size="w-14 h-14" />
                <div className="flex-1">
                  <textarea
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Add a comment... (Shift+Enter for new line)"
                    className="w-full min-h-[120px] h-[120px] rounded-2xl border border-[#E2E8F0] dark:border-white/10 bg-[#F8FAFC] dark:bg-[#020817] text-black dark:text-[#E2E8F0] p-5 outline-none resize-none placeholder:text-[#94A3B8]"
                  />
                  <div className="flex justify-stretch sm:justify-end mt-4 sm:mt-5">
                    <button
                      onClick={handleAddComment}
                      disabled={submitting}
                      className="w-full sm:w-auto h-[52px] px-6 rounded-xl bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white font-semibold flex items-center gap-2 shadow-md hover:shadow-lg transition-all disabled:opacity-50"
                    >
                      {submitting ? (
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                      Post Comment
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        

        {/* RIGHT COLUMN */}
        <div className="min-w-0 xl:col-span-4 space-y-4 sm:space-y-4 sm:space-y-6 2xl:space-y-7">
          {/* STATUS & ACTIONS */}
          <div className="bg-white dark:bg-[#0F172A] rounded-[28px] border border-[#E2E8F0] dark:border-white/10 p-4 sm:p-6 xl:p-8 2xl:p-9 shadow-sm task-card task-fade-up hover:shadow-lg dark:hover:shadow-[0_12px_35px_rgba(0,0,0,0.22)]">
            <h2 className="text-[18px] font-bold tracking-wide text-[#64748B]">STATUS & ACTIONS</h2>

            <div className="mt-8">
              <div className="flex items-center justify-between">
                <span className="text-[#64748B] dark:text-[#94A3B8]">Progress</span>
                <span className="font-semibold text-[#0F172A] dark:text-white">{calculateProgress()}%</span>
              </div>
              <div className="w-full h-2 bg-[#E2E8F0] dark:bg-white/10 rounded-full mt-3">
                <div className="w-[25%] h-full bg-blue-500 rounded-full" style={{ width: `${calculateProgress()}%` }} />
              </div>

              <div className="relative mt-6">
                <button
                  disabled={isUpdatingStatus}
                  onClick={() => setStatusOpen(!statusOpen)}
                  className="w-full h-[56px] rounded-xl border border-[#BFDBFE] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm dark:border-blue-500/20 bg-[#EFF6FF] dark:bg-blue-500/10 flex items-center justify-between px-4 text-blue-600 dark:text-blue-400 font-semibold hover:bg-blue-100 dark:hover:bg-blue-500/20 transition-all"
                >
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" />
                    {status}
                  </div>
                  <ChevronDown className="w-4 h-4" />
                </button>

                {statusOpen && (
                  <div className="task-fade-in absolute top-[110%] left-0 w-full bg-white dark:bg-[#020817] border border-[#E2E8F0] dark:border-white/10 rounded-xl shadow-lg overflow-hidden z-10">
                    {["Open", "In Progress", "Review", "Resolved", "Closed"].map((item) => (
                      <div
                        key={item}
                        onClick={() => {
                          handleStatusUpdate(item);
                          setStatusOpen(false);
                        }}
                        className="px-4 py-3 text-sm text-[#475569] dark:text-[#CBD5E1] hover:bg-[#F1F5F9] dark:hover:bg-white/5 cursor-pointer transition"
                      >
                        {item}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
          

          {/* TICKET DETAILS */}
          <div className="bg-white dark:bg-[#0F172A] rounded-[28px] border border-[#E2E8F0] dark:border-white/10 p-4 sm:p-6 xl:p-8 2xl:p-9 shadow-sm task-card task-fade-up hover:shadow-lg dark:hover:shadow-[0_12px_35px_rgba(0,0,0,0.22)] space-y-4 sm:space-y-6 2xl:space-y-7">
            <h2 className="text-[18px] font-bold tracking-wide text-[#64748B]">TICKET DETAILS</h2>

            {[
              ["Created", formatDate(ticket?.created_at)],
              ["Priority", ticket?.priority?.toUpperCase() || "MEDIUM"],
              ["Department", "Support"],
              ["Comments", getCommentCount()],
              ["Attachments", getAttachmentCount()],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between">
                <span className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">{label}</span>
                <span className="flex items-center gap-2 text-[14px] font-medium">
                  {label === "Comments" && <MessageSquare className="w-4 h-4 text-[#94A3B8]" />}
                  {label === "Attachments" && <Paperclip className="w-4 h-4 text-[#94A3B8]" />}
                  {label === "Priority" ? (
                    <span className={`px-2 py-1 rounded-md text-xs font-semibold ${getPriorityColor(ticket?.priority)}`}>
                      {value}
                    </span>
                  ) : (
                    <span className="text-[#0F172A] dark:text-white">{value}</span>
                  )}
                </span>
              </div>
            ))}
          </div>

          {/* ✅ ASSIGNED TO - With Image Support */}
          <div className="bg-white dark:bg-[#0F172A] rounded-[28px] border border-[#E2E8F0] dark:border-white/10 p-4 sm:p-6 xl:p-8 2xl:p-9 shadow-sm task-card task-fade-up hover:shadow-lg dark:hover:shadow-[0_12px_35px_rgba(0,0,0,0.22)]">
            <h2 className="text-[18px] font-bold tracking-wide text-[#64748B]">ASSIGNED TO</h2>
            <div className="mt-6 flex items-center gap-4 rounded-2xl min-w-0 border border-[#E2E8F0] dark:border-white/10 bg-transparent dark:bg-[#020817] p-4">
              <div className="relative">
                <UserAvatar user={ticket?.assigned_engineer} />
                {ticket?.assigned_engineer && (
                  <span className="absolute bottom-1 right-1 w-3 h-3 bg-green-500 border-2 border-white dark:border-[#0F172A] rounded-full"></span>
                )}
              </div>
              <div>
                <h3 className="font-bold text-[#0F172A] dark:text-white">{ticket?.assigned_engineer?.full_name || "Unassigned"}</h3>
                <p className="text-[#64748B] dark:text-[#94A3B8]">{ticket?.assigned_engineer?.role || "Engineer"}</p>
              </div>
            </div>
          </div>

          {/* ✅ REPORTED BY - With Image Support */}
          <div className="bg-white dark:bg-[#0F172A] rounded-[28px] border border-[#E2E8F0] dark:border-white/10 p-4 sm:p-6 xl:p-8 2xl:p-9 shadow-sm task-card task-fade-up hover:shadow-lg dark:hover:shadow-[0_12px_35px_rgba(0,0,0,0.22)]">
            <h2 className="text-[18px] font-bold tracking-wide text-[#64748B]">REPORTED BY</h2>
            <div className="mt-6 flex items-center gap-4 min-w-0">
              <UserAvatar user={ticket?.created_by} gradient="from-green-500 to-teal-500" />
              <div>
                <h3 className="font-bold text-[#0F172A] dark:text-white">{ticket?.created_by?.full_name || "Unknown User"}</h3>
                <p className="text-[#64748B] dark:text-[#94A3B8]">User</p>
                <p className="text-[#94A3B8] mt-1">{formatDate(ticket?.created_at)}</p>
              </div>
            </div>
          </div>

          {/* TICKET STATS */}
          <div className="task-card task-fade-up rounded-[28px] bg-gradient-to-br from-blue-500 to-purple-600 p-4 sm:p-6 xl:p-8 shadow-xl text-white hover:shadow-2xl">
            <h2 className="text-[18px] font-bold tracking-wide">TICKET STATS</h2>
            <div className="grid grid-cols-2 gap-4 mt-8">
              <div className="h-[100px] sm:h-[120px] rounded-2xl bg-white/10 flex flex-col items-center justify-center transition-all duration-200 hover:bg-white/15 hover:scale-[1.02]">
                <h3 className="text-3xl sm:text-[42px] font-bold">{getCommentCount()}</h3>
                <p className="text-white/80">Comments</p>
              </div>
              <div className="h-[100px] sm:h-[120px] rounded-2xl bg-white/10 flex flex-col items-center justify-center transition-all duration-200 hover:bg-white/15 hover:scale-[1.02]">
                <h3 className="text-3xl sm:text-[42px] font-bold">{getAttachmentCount()}</h3>
                <p className="text-white/80">Attachments</p>
              </div>
            </div>
            <div className="h-[120px] rounded-2xl bg-white/10 flex flex-col items-center justify-center mt-4">
              <h3 className="text-3xl sm:text-[42px] font-bold">{calculateProgress()}%</h3>
              <p className="text-white/80">Completion</p>
            </div>
          </div>
        </div>
        
        </div>
        
      </div>
      </div>
      </>
    
  );
}