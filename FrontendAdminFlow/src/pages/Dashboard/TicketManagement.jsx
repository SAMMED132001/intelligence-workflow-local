import React, { useEffect, useState, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import api from "../../utils/axiosConfig";
import toast from "../../components/toast";
import {
  Search,
  MoreVertical,
  Ticket,
  AlertCircle,
  CheckCircle2,
  Clock,
  RotateCcw,
  MessageSquare,
  Paperclip,
  X,
  ChevronDown,
  UploadCloud,
  Send,
  UserCheck,
  RefreshCcw,
  ArrowRight,
  User,
  Check,
  ArrowLeft,
  FileText,
  Image as ImageIcon,
  Info,
  Sun,
  Moon,
  LayoutDashboard,
  List,
  Users,
  Calendar,
  Tag,
  Briefcase,
  Building,
  ChevronLeft,
  ChevronRight
} from "lucide-react";


const ticketService = {
  getTickets: () => api.get("/tickets"),
  getAdminTickets: () => api.get("/admin/dashboard/admin-tickets"),

  createTicket: (formData) =>
    api.post("/tickets", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),


  updateTicket: (id, data) =>
    api.put(`/tickets/${id}`, null, { params: data }),

  updateTicketStatus: (id, status) =>
    api.put(`/tickets/${id}`, null, { params: { status } }),

  deleteTicket: (id) => api.delete(`/tickets/${id}`),

  getTicket: (id) => api.get(`/tickets/${id}`),

  getRecentTickets: () => api.get("/tickets/recent"),

  getPendingTickets: () => api.get("/tickets/pending"),

  getInProgressTickets: () => api.get("/tickets/inprogress"),

  getCompletedTickets: () => api.get("/tickets/completed"),

  getTicketCounts: () => api.get("/tickets/tickets-count"),

  getTicketHistory: (id) => api.get(`/tickets/${id}/history`),

  getComments: (id) => api.get(`/tickets/${id}/comments`),

  addComment: (id, comment) =>
    api.post(`/tickets/${id}/comments`, { comment }),

  getCommentsCount: (id) => api.get(`/tickets/${id}/comments/count`),

  downloadAttachment: (id) =>
    api.get(`/tickets/${id}/download`, { responseType: "blob" }),


  assignUsers: (id, userIds) => api.post(`/tickets/${id}/assign`, userIds),

  getAssignedUsers: (id) => api.get(`/tickets/${id}/assigned-users`),

  removeAssignment: (id, userId) =>
    api.delete(`/tickets/${id}/assign/${userId}`),

  // ---- Drafts ----
  getDrafts: () => api.get("/tickets/drafts"),
  saveDraft: (data) => api.post("/tickets/drafts", data),
  updateDraft: (draftId, data) => api.put(`/tickets/drafts/${draftId}`, data),
  deleteDraft: (draftId) => api.delete(`/tickets/drafts/${draftId}`),
  submitDraft: (draftId) => api.post(`/tickets/drafts/${draftId}/submit`),


  getDepartments: () => api.get("/departments/active"),
  getProjects: () => api.get("/projects?status=Active&has_team=true"),
  getTeamOptions: () => api.get("/tickets/team-options"),
  getUsers: () => api.get("/users"),
};




const statusIcons = {
  active: <AlertCircle size={16} className="text-[#10B981]" />,
  inProgress: <Clock size={16} className="text-[#A855F7]" />,
  completed: <CheckCircle2 size={16} className="text-[#0EA5E9]" />
};

const columnStatusLabels = {
  active: "Open",
  inProgress: "In Progress",
  completed: "Resolved"
};

// --- Components ---
const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";
const Card = ({
  ticket,
  status,
  openMenu,
  setOpenMenu,
  setShowAssignModal,
  setShowStatusModal,
  setSelectedTicket,
  setViewMode,
  canEdit
}) => {
  const getProgressColor = (status) => {
    switch (status) {
      case "active": return "bg-[#10B981]";
      case "inProgress": return "bg-[#F43F5E]";
      case "completed": return "bg-[#0EA5E9]";
      default: return "bg-slate-400";
    }
  };

  const getAvatarStyle = (tag) => {
    if (tag.includes("Cloud")) return "bg-[#E0F2FE] text-[#0EA5E9] border-[#BAE6FD]";
    if (tag.includes("Secure")) return "bg-[#FEF3C7] text-[#D97706] border-[#FDE68A]";
    if (tag.includes("Data")) return "bg-[#FFE4E6] text-[#E11D48] border-[#FECDD3]";
    return "bg-[#F3E8FF] text-[#A855F7] border-[#E9D5FF]";
  };

  return (
    <div className="w-full min-h-[200px] bg-white dark:bg-[#0F172A] border border-[#D9DEE8] dark:border-slate-800 shadow-[0_6px_18px_rgba(15,23,42,0.16)] rounded-[20px] px-4 pt-4 pb-3 hover:shadow-[0_12px_28px_rgba(15,23,42,0.2)] hover:scale-[1.02] transition-all duration-300 flex flex-col relative animate-slideDown">
      <div className="flex justify-between items-start mb-3">
        <div className={`w-10 h-10 rounded-full flex items-center justify-center text-[14px] font-bold border shrink-0 ${getAvatarStyle(ticket.tag)}`}>
          {ticket.tag[0]}
        </div>
        <div className="flex-1 px-3 overflow-hidden">
          <h4 className="text-[15px] leading-[22px] font-[700] text-slate-900 dark:text-slate-100 truncate">{ticket.title}</h4>
          <p className="text-[12px] font-[600] text-slate-400 dark:text-slate-300 truncate">{ticket.tag}</p>
        </div>
        {/* Three-dot menu anchored to its own relative wrapper — no overflow clipping */}
        <div className="relative shrink-0" data-ticket-menu>
          <button
            onClick={() => setOpenMenu(openMenu === ticket.id ? null : ticket.id)}
            className="text-sky-400 hover:text-sky-500 transition-colors p-1"
          >
            <MoreVertical size={18} />
          </button>
          {openMenu === ticket.id && (
            <div className="absolute top-8 right-0 w-[168px] bg-white dark:bg-[#1E293B] rounded-[16px] border border-[#E5E7EB] dark:border-slate-700 shadow-[0_18px_40px_rgba(15,23,42,0.25)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.5)] overflow-hidden z-[500]">
              {canEdit && (
                <>
                  <button
                    onClick={() => {
                      setSelectedTicket(ticket);
                      setShowAssignModal(true);
                      setOpenMenu(null);
                    }}
                    className="w-full flex items-center gap-2 px-3 h-[44px] text-left hover:bg-slate-50 dark:hover:bg-slate-800 transition-all border-b border-slate-100 dark:border-slate-700"
                  >
                    <UserCheck size={16} strokeWidth={2.2} className="text-purple-500 shrink-0" />
                    <span className="text-[12px] font-[500] text-slate-900 dark:text-slate-100">Assign/Reassign</span>
                  </button>
                  <button
                    onClick={() => {
                      setSelectedTicket(ticket);
                      setShowStatusModal(true);
                      setOpenMenu(null);
                    }}
                    className="w-full flex items-center gap-2 px-3 h-[44px] text-left hover:bg-slate-50 dark:hover:bg-slate-800 transition-all border-b border-slate-100 dark:border-slate-700"
                  >
                    <RefreshCcw size={16} strokeWidth={2.2} className="text-amber-500 shrink-0" />
                    <span className="text-[12px] font-[500] text-slate-900 dark:text-slate-100">Change Status</span>
                  </button>
                </>
              )}
              <button
                onClick={() => {
                  setSelectedTicket(ticket);
                  setViewMode("detail");
                  setOpenMenu(null);
                }}
                className="w-full flex items-center gap-2 px-3 h-[44px] text-left hover:bg-slate-50 dark:hover:bg-slate-800 transition-all"
              >
                <ArrowRight size={16} strokeWidth={2.2} className="text-blue-500 shrink-0" />
                <span className="text-[12px] font-[500] text-slate-900 dark:text-slate-100">View Details</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 flex flex-col">
        <p className="text-[13px] leading-[20px] text-slate-600 dark:text-slate-300 line-clamp-2 mb-3">
          {ticket.desc}
        </p>
        <div>
          <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold ${ticket.priority === "High" || ticket.priority === "Critical"
            ? "bg-orange-50 text-orange-500"
            : ticket.priority === "Medium" ? "bg-blue-50 text-blue-500" : "bg-green-50 text-green-500"
            }`}>
            <span className="w-1.5 h-1.5 rounded-full bg-current" />
            {ticket.priority}
          </div>
        </div>

        <div className="mt-auto pt-2">
          <div className="flex justify-between items-center mb-1">
            <span className="text-[11px] font-[600] text-slate-400 tracking-wider">
              {columnStatusLabels[status] || "Status"}
            </span>
            <span className="text-[11px] font-[600] text-slate-700 dark:text-slate-300">{ticket.progress}%</span>
          </div>
          <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mb-3">
            <div className={`h-full rounded-full transition-all duration-500 ${getProgressColor(status)}`} style={{ width: `${ticket.progress}%` }} />
          </div>
          <div className="flex justify-between items-center pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3 text-slate-400">
              <span className="flex items-center gap-1 text-[10px] font-bold"><MessageSquare size={12} /> {ticket.comments}</span>
              <span className="flex items-center gap-1 text-[10px] font-bold"><Paperclip size={12} /> {ticket.attachments || 0}</span>
            </div>
            <span className="text-[10px] text-slate-400 font-bold">{ticket.daysAgo}</span>
          </div>
        </div>
      </div>
    </div>
  );
};



const FileCard = ({ name, size, color, iconColor, icon }) => (
  <div className="flex items-center gap-4 p-4 border border-slate-100 dark:border-slate-800 rounded-2xl hover:border-blue-200 dark:hover:border-slate-600 hover:bg-blue-50/20 dark:hover:bg-slate-800 cursor-pointer transition-all group bg-white dark:bg-[#0F172A]">
    <div className={`w-10 h-10 ${color} ${iconColor} rounded-xl flex items-center justify-center`}>
      {icon}
    </div>
    <div className="flex-1 overflow-hidden">
      <p className="text-xs font-bold text-slate-700 dark:text-slate-100 truncate">{name}</p>
      <p className="text-[10px] text-slate-400 dark:text-slate-300 font-bold">{size}</p>
    </div>
  </div>
);

const Comment = ({ user, time, text, isYou, img }) => {
  const initials = (user || "User")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex gap-4">
      <div className="relative w-10 h-10 rounded-full bg-blue-100 text-blue-700 border-2 border-white shadow-sm shrink-0 flex items-center justify-center text-xs font-bold overflow-hidden">
        <span>{initials}</span>
        {img && (
          <img
            src={img}
            className="absolute w-10 h-10 rounded-full object-cover"
            alt={user || "user"}
            onError={(event) => {
              const image = event.currentTarget;
              if (image.src.includes("/profilepic_uploads/")) {
                image.src = image.src.replace("/profilepic_uploads/", "/profilepic_uploads/");
              } else {
                image.style.display = "none";
              }
            }}
          />
        )}
      </div>
      <div className="flex-1">
        <div className="flex items-center gap-2 mb-2">
          <span className="font-bold text-slate-800 dark:text-slate-100 text-sm">{user}</span>
          {isYou && <span className="bg-blue-600 text-white text-[8px] px-2 py-0.5 rounded-md uppercase font-black tracking-widest">You</span>}
          <span className="text-slate-300 dark:text-slate-400 text-[10px] font-bold ml-auto">{time}</span>
        </div>
        <div className="bg-slate-50 dark:bg-slate-800 p-5 rounded-2xl rounded-tl-none border border-slate-100 dark:border-slate-700">
          <p className="text-xs text-slate-600 dark:text-slate-200 leading-relaxed font-medium">{text}</p>
        </div>
      </div>
    </div>
  );
};

const SidebarCard = ({ title, children }) => (
  <div className="bg-white dark:bg-slate-900 p-7 rounded-[28px] border border-slate-100 dark:border-slate-800 shadow-sm">
    <h4 className="text-[10px] font-black text-slate-400 dark:text-slate-300 mb-5 tracking-[0.2em] uppercase">{title}</h4>
    {children}
  </div>
);

const DetailRow = ({ label, value }) => (
  <div className="flex justify-between items-center py-0.5">
    <span className="text-slate-400 dark:text-slate-300 text-xs font-bold">{label}</span>
    <span className="font-bold text-slate-700 dark:text-slate-100 text-xs">{value}</span>
  </div>
);

const STATUS_LABEL = {
  Pending: "Open",
  InProgress: "In Progress",
  Completed: "Resolved"
};

const TicketDetailView = ({ ticket, onBack, onCommentsChanged, currentUser, canCreateComment, embedded = false }) => {
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [loadingComments, setLoadingComments] = useState(true);

  useEffect(() => {
    if (!ticket) return;
    let cancelled = false;

    setLoadingComments(true);
    ticketService.getComments(ticket.id)
      .then((res) => {
        if (!cancelled) setComments(res.data || []);
      })
      .catch((err) => console.error("Failed to load comments:", err))
      .finally(() => {
        if (!cancelled) setLoadingComments(false);
      });

    return () => { cancelled = true; };
  }, [ticket]);

  if (!ticket) return null;

  const priorityColor = ticket.priority === "High" || ticket.priority === "Critical"
    ? "bg-amber-50 text-amber-600 border-amber-100"
    : ticket.priority === "Medium"
      ? "bg-blue-50 text-blue-600 border-blue-100"
      : "bg-green-50 text-green-600 border-green-100";

  const statusLabel = STATUS_LABEL[ticket.status] || ticket.status;
  const progress = STATUS_TO_PROGRESS[ticket.status] ?? ticket.progress ?? 0;

  const handlePostComment = async () => {
    if (!commentText.trim()) return;
    try {
      setPostingComment(true);
      await ticketService.addComment(ticket.id, commentText.trim());
      setCommentText("");
      const res = await ticketService.getComments(ticket.id);
      setComments(res.data || []);
      await onCommentsChanged?.();
    } catch (err) {
      console.error("Failed to post comment:", err);
    } finally {
      setPostingComment(false);
    }
  };

  const handleDownload = async (filename = ticket.screenshot) => {
    try {
      const res = await api.get(`/tickets/${ticket.id}/download`, {
        params: { filename },
        responseType: "blob"
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = filename || "attachment";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed to download attachment:", err);
    }
  };

  return (
    <div className={embedded
      ? "w-full font-sans text-slate-900 dark:text-slate-100"
      : "min-h-screen bg-slate-50/30 dark:bg-[#0F172A] px-4 sm:px-6 md:px-8 pb-16 pt-4 sm:pt-6 font-sans text-slate-900 dark:text-slate-100"
    }>
      {!embedded && (
        <div className="max-w-7xl mx-auto mb-6 flex flex-wrap items-center justify-between gap-3 text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-2 text-sm flex-wrap">
            <ArrowLeft
              size={22}
              onClick={onBack}
              className="cursor-pointer shrink-0"
            />
            <span className="text-[16px] sm:text-[20px] font-medium">Tickets Management</span>
            <span className="text-slate-300">/</span>
            <span className="text-[16px] sm:text-[20px] font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[200px] sm:max-w-none">
              {ticket.title}
            </span>
          </div>
          <button
            onClick={onBack}
            className="text-slate-400 hover:text-slate-600 shrink-0"
          >
            <X size={22} />
          </button>
        </div>
      )}

      <div className={embedded
        ? "grid grid-cols-1 gap-4"
        : "grid grid-cols-1 lg:grid-cols-12 gap-6 max-w-7xl mx-auto"
      }>

        {/* LEFT COLUMN */}
        <div className={`${embedded ? "" : "lg:col-span-8"} space-y-6`}>

          {/* Main Ticket Header */}
          <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
            <div className="flex gap-3 mb-6">
              <span className={`px-4 py-1 ${priorityColor} text-[10px] font-black rounded-full border uppercase tracking-wider font-inter`}>
                ● {ticket.priority}
              </span>
              <span className="px-4 py-1 bg-blue-50 text-blue-600 text-[10px] font-black rounded-full border border-blue-100 flex items-center gap-1 uppercase tracking-wider font-inter">
                <Info size={12} /> {statusLabel}
              </span>
              <span className="ml-auto text-slate-300 font-mono text-sm">#{ticket.id}</span>
            </div>
            <h1 className="text-3xl font-extrabold text-slate-800 dark:text-slate-100 mb-2 font-Inter">{ticket.title}</h1>
            <p className="text-slate-400 dark:text-slate-300 text-base mb-6 font-medium font-Inter">{ticket.tag}</p>
          </div>

          {/* Description */}
          <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
            <h3 className="flex items-center gap-2 font-black mb-4 text-slate-800 dark:text-slate-100 text-14px  tracking-widest font-Inter">
              <FileText size={18} className="text-slate-900 dark:text-slate-100 text-14px" /> Description
            </h3>
            <div className="p-6 rounded-2xl bg-slate-50/50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700">
              <p className="text-slate-600 dark:text-slate-200 leading-relaxed text-14px font-Inter">
                {ticket.fullDesc}
              </p>
            </div>
          </div>



          {/* Attachments */}

          <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">

            <h3 className="flex items-center gap-2 font-black mb-6 text-slate-800 dark:text-slate-100 tracking-widest text-sm">

              <Paperclip size={18} />

              Attachments

            </h3>


            {ticket.attachmentsData.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {ticket.attachmentsData.map((filename) => (
                  <div key={filename} onClick={() => handleDownload(filename)}>
                    <FileCard
                      name={filename}
                      size="Ticket Attachment"
                      color="bg-blue-50"
                      iconColor="text-blue-500"
                      icon={<ImageIcon size={20} />}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-400">No attachments</p>
            )}


          </div>


          {/* Comments Feed */}
          <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
            <h3 className="flex items-center gap-2 font-black mb-8 text-slate-800 dark:text-slate-100 tracking-widest text-sm">
              <MessageSquare size={18} className="text-slate-400 dark:text-slate-300" /> Comments <span className="text-slate-300 dark:text-slate-400 ml-1 font-bold">{comments.length}</span>
            </h3>
            <div className="space-y-10">
              {loadingComments ? (
                <p className="text-sm text-slate-400">Loading comments...</p>
              ) : comments.length === 0 ? (
                <p className="text-sm text-slate-400">No comments yet.</p>
              ) : (
                comments.map((c) => (
                  <Comment
                    key={c.id}
                    user={c.user_name}
                    time={c.created_at ? daysAgo(c.created_at) : ""}
                    img={c.user_image || `https://i.pravatar.cc/150?u=${c.user_email || c.id}`}
                    text={c.comment}
                  />
                ))
              )}
            </div>

            {canCreateComment && (
              <div className="mt-12 flex gap-4 items-start pt-8 border-t border-slate-50">
                <img
                  src={
                    currentUser?.profile_picture
                      ? (currentUser.profile_picture.startsWith("http")
                          ? currentUser.profile_picture
                          : `${API_BASE_URL}/profilepic_uploads/${currentUser.profile_picture}`)
                      : `https://ui-avatars.com/api/?name=${encodeURIComponent(currentUser?.full_name || 'Me')}&background=random`
                  }
                  className="w-10 h-10 rounded-full border-2 border-white shadow-sm object-cover"
                  alt={currentUser?.full_name || "me"}
                  onError={(e) => {
                    e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(currentUser?.full_name || 'Me')}&background=random`;
                  }}
                />
                <div className="flex-1 bg-slate-50 dark:bg-slate-800 rounded-2xl p-4 border border-slate-100 dark:border-slate-700 focus-within:border-blue-200 dark:focus-within:border-slate-600 transition-colors">
                  <textarea
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    className="w-full bg-transparent border-none focus:ring-0 text-sm text-slate-600 dark:text-slate-100 resize-none placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    placeholder="Add a comment... (Shift+Enter for new line)"
                    rows="3"
                  ></textarea>
                  <div className="flex justify-end mt-2">
                    <button
                      onClick={handlePostComment}
                      disabled={postingComment || !commentText.trim()}
                      className="bg-blue-600 text-white px-6 py-2 rounded-xl text-xs font-black uppercase tracking-widest flex items-center gap-2 hover:bg-blue-700 transition shadow-lg shadow-blue-200 font-Inter disabled:opacity-50"
                    >
                      <Send size={14} /> {postingComment ? "Posting..." : "Post Comment"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT SIDEBAR */}
        <div className={`${embedded ? "" : "lg:col-span-4"} space-y-6`}>

          {/* Status Card */}
          <SidebarCard title="STATUS & ACTIONS">
            <div className="flex justify-between text-xs mb-3 font-black text-slate-500  tracking-tighter">
              <span>Progress</span>
              <span className="text-slate-900">{progress}%</span>
            </div>
            <div className="w-full bg-slate-100 h-2 rounded-full mb-8 overflow-hidden">
              <div className="bg-blue-600 h-full rounded-full transition-all" style={{ width: `${progress}%` }}></div>
            </div>
            <button className="w-full flex items-center justify-between px-5 py-4 border border-blue-100 text-blue-600 rounded-2xl bg-blue-50/50 font-black text-sm transition hover:bg-blue-50">
              <span className="flex items-center gap-3"><Info size={20} /> {statusLabel}</span>
              <ChevronDown size={20} />
            </button>
          </SidebarCard>

          {/* Details Card */}
          <SidebarCard title="TICKET DETAILS">
            <div className="space-y-2">
              <DetailRow label="Created" value={ticket.createdDate || "—"} />
              <DetailRow label="Priority" value={<span className={`${priorityColor} px-3 py-1 rounded-lg border font-black text-[10px] uppercase`}>● {ticket.priority}</span>} />
              <DetailRow label="Department" value={ticket.department || "—"} />
              <DetailRow label="Comments" value={<span className="flex items-center gap-1.5"><MessageSquare size={14} className="text-slate-400" /> {comments.length}</span>} />
              <DetailRow label="Attachments" value={<span className="flex items-center gap-1.5"><Paperclip size={14} className="text-slate-400" /> {ticket.attachmentsData.length}</span>} />
            </div>
          </SidebarCard>

          {/* Assigned To */}
          <SidebarCard title="ASSIGNED TO">
            {ticket.assignee ? (
              <div className="flex items-center gap-4">
                <div className="relative">
                  <img
                    src={ticket.assignee.profile_picture || `https://ui-avatars.com/api/?name=${encodeURIComponent(ticket.assignee.full_name)}&background=random&size=128`}
                    className="w-12 h-12 rounded-full object-cover border-2 border-white shadow-md"
                    alt={ticket.assignee.full_name}
                  />
                  <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-green-500 border-2 border-white rounded-full"></div>
                </div>
                <div>
                  <h4 className="font-bold text-slate-800 dark:text-slate-100 text-sm">{ticket.assignee.full_name}</h4>
                  <p className="text-[11px] text-slate-400 font-medium">{ticket.assignee.role}{ticket.assignee.level ? ` · ${ticket.assignee.level}` : ""}</p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-400">Not yet assigned</p>
            )}
          </SidebarCard>

          {/* Reported By */}
          <SidebarCard title="REPORTED BY">
            <div className="flex items-center gap-4">
              <img
                src={ticket.reportedBy?.profile_picture || `https://ui-avatars.com/api/?name=${encodeURIComponent(ticket.reportedBy?.full_name || "Unknown User")}&background=random&size=128`}
                className="w-12 h-12 rounded-full object-cover border-2 border-white shadow-sm"
                alt={ticket.reportedBy?.full_name || "Unknown User"}
              />
              <div>
                <h4 className="font-bold text-slate-800 dark:text-slate-100 text-sm">{ticket.reportedBy?.full_name || "Unknown User"}</h4>
                <p className="text-[11px] text-slate-400 font-medium">{ticket.reportedBy?.role || "User"}</p>
                <p className="text-[10px] text-slate-300 font-bold">{ticket.createdDate}</p>
              </div>
            </div>
          </SidebarCard>

          {/* BLUE TICKET STATS CARD */}
          <div className="bg-gradient-to-br from-blue-600 to-indigo-700 p-8 rounded-[32px] text-white shadow-2xl shadow-blue-200">
            <h4 className="text-[17px] font-black uppercase tracking-[0.2em] opacity-60 mb-6">Ticket Stats</h4>
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 text-center border border-white/5">
                <div className="text-2xl font-black">{comments.length}</div>
                <div className="text-[15px] font-bold  opacity-60">Comments</div>
              </div>
              <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 text-center border border-white/5">
                <div className="text-2xl font-black">{ticket.attachmentsData.length}</div>
                <div className="text-[15px] font-bold  opacity-60">Files</div>
              </div>
            </div>
            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-6 text-center border border-white/5">
              <div className="text-3xl font-black mb-1">{progress}%</div>
              <div className="text-[15px] font-bold opacity-60 font-Inter">Completion</div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export function NotificationTicketDetails({ ticketId, currentUser }) {
  const [ticket, setTicket] = useState(null);
  const [ticketPermission, setTicketPermission] = useState(null);
  const [loadingTicket, setLoadingTicket] = useState(true);
  const [ticketError, setTicketError] = useState("");
  const isAdmin = ["admin", "super_admin"].includes(currentUser?.role);
  const canCreateComment = isAdmin || Boolean(ticketPermission?.is_enabled && ticketPermission?.can_create);

  useEffect(() => {
    let active = true;

    ticketService.getTicket(ticketId)
      .then((response) => {
        if (active) setTicket(mapTicket(response.data));
      })
      .catch((error) => {
        if (!active) return;
        console.error("Failed to load notification ticket:", error);
        setTicket(null);
        setTicketError("Failed to load ticket details. The ticket may be unavailable.");
      })
      .finally(() => {
        if (active) setLoadingTicket(false);
      });

    api.get("/tickets/permissions")
      .then((response) => {
        if (active) setTicketPermission(response.data);
      })
      .catch((error) => console.error("Failed to load ticket permissions:", error));

    return () => {
      active = false;
    };
  }, [ticketId]);

  return (
    <div className="w-full">
      {loadingTicket ? (
        <div className="flex min-h-48 items-center justify-center">
          <div className="flex flex-col items-center gap-4">
            <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-blue-500" />
            <p className="text-slate-500 dark:text-slate-400">Loading ticket details...</p>
          </div>
        </div>
      ) : ticketError ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-900/20 dark:text-red-300">
          {ticketError}
        </p>
      ) : ticket ? (
        <TicketDetailView
          ticket={ticket}
          currentUser={currentUser}
          canCreateComment={canCreateComment}
          embedded
        />
      ) : null}
    </div>
  );
}



const STATUS_TO_COLUMN = {
  Pending: "active",
  Open: "active",
  InProgress: "inProgress",
  "In Progress": "inProgress",
  Completed: "completed",
  Resolved: "completed"
};

const STATUS_TO_PROGRESS = {
  Pending: 10,
  Open: 10,
  InProgress: 50,
  "In Progress": 50,
  Completed: 100,
  Resolved: 100
};


const normalizeList = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === "object") {
    for (const key of ["users", "data", "results", "items", "departments", "projects"]) {
      if (Array.isArray(payload[key])) return payload[key];
    }
  }
  console.warn("Expected an array from the API but got:", payload);
  return [];
};

const daysAgo = (dateStr) => {
  if (!dateStr) return "";
  const then = new Date(dateStr);
  if (isNaN(then.getTime())) return "";
  const diffMs = Date.now() - then.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return "Today";
  if (diffDays === 1) return "1d ago";
  return `${diffDays}d ago`;
};

const mapTicket = (ticket) => ({
  id: ticket.id,
  title: ticket.issue_title,
  tag: ticket.project || ticket.department || "General",
  desc: ticket.description,
  priority: ticket.priority,
  progress: STATUS_TO_PROGRESS[ticket.status] ?? 0,
  comments: ticket.comments_count || 0,
  attachments: ticket.has_attachment ? 1 : 0,
  daysAgo: daysAgo(ticket.created_at),
  fullDesc: ticket.description,
  createdDate: ticket.created_at ? new Date(ticket.created_at).toLocaleDateString() : "",
  department: ticket.department || "N/A",
  project: ticket.project || "N/A",
  screenshot: ticket.screenshot,
  attachmentsData: ticket.attachments?.length
    ? ticket.attachments
    : (ticket.screenshot ? [ticket.screenshot] : []),
  commentsData: [],

  // --- FIXED ASSIGNEE ---
  assignee: ticket.assigned_engineer ? {
    ...ticket.assigned_engineer,
    // Prepend the backend URL to the profile picture
    profile_picture: ticket.assigned_engineer.profile_picture
      ? `${API_BASE_URL}/profilepic_uploads/${ticket.assigned_engineer.profile_picture}`
      : null
  } : null,

  // --- FIXED REPORTER ---
  reportedBy: ticket.created_by ? {
    ...ticket.created_by,
    // Prepend the backend URL to the profile picture
    profile_picture: ticket.created_by.profile_picture
      ? `${API_BASE_URL}/profilepic_uploads/${ticket.created_by.profile_picture}`
      : null
  } : null,

  status: ticket.status
});

// ==================== ADMIN DEPARTMENTS ====================
// This must match the ADMIN_DEPARTMENTS in your backend
const ADMIN_DEPARTMENTS = [
  "admin",
  "admin query",
  "finance",
  "management",
  "administration",
  "hr",
  "it admin",
  "billing"
  // Add "software developer" here if you want it in admin view only
];

const isAdminTicket = (ticket) => {
  if (!ticket || !ticket.department) return false;
  return ADMIN_DEPARTMENTS.includes(
    (ticket.department || "").toLowerCase()
  );
};


const isAssignedTo = (ticket, userId) => {
  if (!ticket || userId == null) return false;
  const uid = Number(userId);
  if (ticket.assigned_engineer && Number(ticket.assigned_engineer.id) === uid) return true;
  if (Array.isArray(ticket.assigned_users) &&
      ticket.assigned_users.some((u) => Number(u.id ?? u.user_id) === uid)) return true;
  return false;
};


const MIN_TITLE_WORDS = 1;
const MIN_DESCRIPTION_WORDS = 3;
const MAX_ATTACHMENT_BYTES = 50 * 1024 * 1024;

const PLACEHOLDER_TEXTS = new Set([
  "test", "testing", "tests", "test test", "trial", "sample", "dummy", "demo",
  "temp", "temporary", "asdf", "asdfgh", "qwerty", "abc", "abcd", "xyz",
  "random", "blah", "blah blah", "lorem ipsum", "none", "nothing", "nil",
  "null", "undefined", "na", "n a", "no", "yes", "ok", "okay", "hi", "hello",
  "hey", "help", "issue", "problem", "ticket", "title", "description", "text",
  "lol", "idk", "hmm", "bla", "bla bla", "blabla", "foo", "bar", "baz", "foo bar",
  "something", "anything", "whatever",
]);


const ALLOWED_NO_VOWEL_WORDS = new Set([
  "html", "http", "https", "ctrl", "sftp", "smtp", "smtps", "dhcp", "ntfs",
  "mssql", "pgsql", "xlsx", "pptx", "grpc", "sshd", "vpns", "www",
]);

const KEYBOARD_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

const CJK_RE = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;


const isGibberishWord = (word) => {
  if (word.length < 3 || !/^[A-Za-z]+$/.test(word)) return false;
  const lower = word.toLowerCase();
  if (ALLOWED_NO_VOWEL_WORDS.has(lower)) return false;
  if (/(.)\1{2,}/.test(lower)) return true; 
  if (KEYBOARD_ROWS.some((row) => row.includes(lower) || (lower.length >= 4 && [...row].reverse().join("").includes(lower)))) return true;
  if (word.length < 4) return false; 
  if (word.length <= 4 && word === word.toUpperCase()) return false; 
  if (!/[aeiouy]/.test(lower)) return true;      
  if (/[^aeiouy]{6,}/.test(lower)) return true;   
  if (/^(.{2,3})\1{2,}$/.test(lower)) return true; 
  return false;
};


const getMeaningfulError = (value, label, { minWords = 1, live = false } = {}) => {
  const text = (value || "").trim();
  if (!text) return live ? "" : `${label} cannot be empty`;

  let words = text.match(/[\p{L}\p{M}]+/gu) || [];
  if (live && /[\p{L}\p{M}]$/u.test(value)) words = words.slice(0, -1);
  const realWords = words.filter((w) => w.length >= 2);

  if (!live) {
    if (!realWords.some((w) => w.length >= 3)) return `${label} must contain at least one real word`;
    if (PLACEHOLDER_TEXTS.has(words.join(" ").toLowerCase())) {
      return `${label} is too generic. Please describe the actual issue`;
    }
    if (realWords.length < minWords && !CJK_RE.test(text)) {
      return `${label} must contain at least ${minWords} word${minWords > 1 ? "s" : ""}`;
    }
  }

  const lowered = realWords.map((w) => w.toLowerCase());
  if (lowered.length >= 3 && new Set(lowered).size / lowered.length <= 0.34) {
    return `${label} repeats the same words. Please describe the issue clearly`;
  }

  const gibberish = realWords.filter(isGibberishWord);
  if (gibberish.length && gibberish.length * 2 >= realWords.length) {
    return `${label} contains text that does not look meaningful ("${gibberish[0]}")`;
  }
  return "";
};


const getTitleError = (value, { strict = false } = {}) => {
  if (!value) return "";
  if (value.length > 100) return "Title must not exceed 100 characters";
  if (/[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u20E3\uFE0F]/u.test(value)) {
    return "Title should not contain emojis";
  }
  if (/\p{N}/u.test(value)) return "Title should not contain numbers";
  if (/[^\p{L}\p{M}\s]/u.test(value)) return "Title should not contain special characters";
  return getMeaningfulError(value, "Title", { minWords: MIN_TITLE_WORDS, live: !strict });
};

// Description. Character rules apply while typing and on blur...
const getDescriptionCharError = (value) => {
  if (!value) return "";
  if (value.length > 200) return "Description must not exceed 200 characters";
  if (!/^[a-zA-Z0-9\s.,!?;:'"()-]+$/.test(value)) return "Description contains invalid characters";
  return "";
};
const getDescriptionLiveError = (value) =>
  getDescriptionCharError(value) ||
  getMeaningfulError(value, "Description", { minWords: MIN_DESCRIPTION_WORDS, live: true });
const getDescriptionBlurError = (value) =>
  getDescriptionCharError(value) ||
  getMeaningfulError(value, "Description", { minWords: MIN_DESCRIPTION_WORDS });
// ...and the full set of rules applies on submit.
const getDescriptionSubmitError = (value) => {
  if (!value) return "Please enter description";
  if (value.length > 200) return "Description must not exceed 200 characters";
  if (/\d/.test(value)) return "Description should not contain numbers";
  if (/[!@#$%^&*()_+\-=\[\]{};:'"\\|,.<>\/?]+/.test(value)) return "Description should not contain special characters";
  return getMeaningfulError(value, "Description", { minWords: MIN_DESCRIPTION_WORDS });
};


const SUPPORTED_ATTACHMENT_FORMATS = "JPEG, PNG, PDF, and MP4";
const ATTACHMENT_ACCEPT = ".jpg,.jpeg,.png,.pdf,.mp4,image/jpeg,image/png,application/pdf,video/mp4";
const ATTACHMENT_MIME_BY_EXT = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  pdf: "application/pdf",
  mp4: "video/mp4",
};

const isSupportedAttachment = (file) => {
  const name = file?.name || "";
  const dot = name.lastIndexOf(".");
  if (dot === -1) return false;
  const expectedType = ATTACHMENT_MIME_BY_EXT[name.slice(dot + 1).toLowerCase()];
  if (!expectedType) return false;
  return !file.type || file.type === expectedType;
};

export default function TicketManagement() {
  const [allTickets, setAllTickets] = useState([]);
  const [adminTickets, setAdminTickets] = useState([]);
  const [userTickets, setUserTickets] = useState([]);

  const [tickets, setTickets] = useState({
    active: [],
    inProgress: [],
    completed: []
  });

  const [loading, setLoading] = useState(true);
  const [ticketDetails, setTicketDetails] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("All Priorities");
  const [showPriorityOptions, setShowPriorityOptions] = useState(false);
  const priorityDropdownRef = useRef(null);
  const priorityTriggerRef = useRef(null);
  const priorityOptionsRef = useRef(null);
  const [priorityOptionsPosition, setPriorityOptionsPosition] = useState({});
  const [assigneeFilter, setAssigneeFilter] = useState("All Assignees");
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [openMenu, setOpenMenu] = useState(null);
  const [menuPosition, setMenuPosition] = useState({ top: 0, right: 0 });
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [viewMode, setViewMode] = useState("list");
  const [ticketPermission, setTicketPermission] = useState(null);

  useEffect(() => {
    if (!showPriorityOptions) return;
    const closeOnOutsideClick = (event) => {
      if (!priorityDropdownRef.current?.contains(event.target) &&
          !priorityOptionsRef.current?.contains(event.target)) {
        setShowPriorityOptions(false);
      }
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setShowPriorityOptions(false);
        priorityTriggerRef.current?.focus();
      }
    };
    const repositionOptions = () => {
      const rect = priorityTriggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const availableBelow = window.innerHeight - rect.bottom - 8;
      const openAbove = availableBelow < 180 && rect.top > availableBelow;
      setPriorityOptionsPosition({
        left: Math.max(8, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 160) - 8)),
        width: Math.max(rect.width, 160),
        maxHeight: Math.min(288, Math.max(80, openAbove ? rect.top - 8 : availableBelow)),
        ...(openAbove ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 })
      });
    };
    repositionOptions();
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    window.addEventListener("resize", repositionOptions);
    window.addEventListener("scroll", repositionOptions, true);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("resize", repositionOptions);
      window.removeEventListener("scroll", repositionOptions, true);
    };
  }, [showPriorityOptions]);

  const currentUser = JSON.parse(localStorage.getItem("user") || "null");
  const isAdmin = ["admin", "super_admin"].includes(currentUser?.role);
  const canCreateTicket = isAdmin || Boolean(ticketPermission?.is_enabled && ticketPermission?.can_create);
  const canEditTicket = isAdmin || Boolean(ticketPermission?.is_enabled && ticketPermission?.can_edit);

  // New ticket form
  const [departments, setDepartments] = useState([]);
  const [projects, setProjects] = useState([]);
  const [deptTeams, setDeptTeams] = useState([]);
  const [newTicket, setNewTicket] = useState({
    department: "",
    project: "",
    team_id: "",
    priority: "",
    issue_title: "",
    description: ""
  });
  const [screenshotFile, setScreenshotFile] = useState(null);
  const [creatingTicket, setCreatingTicket] = useState(false);
  const [createError, setCreateError] = useState("");
  const [titleError, setTitleError] = useState("");
  const [descriptionError, setDescriptionError] = useState("");
  const [attachmentError, setAttachmentError] = useState("");
  const fileInputRef = React.useRef(null);

  
  const availableDeptTeams = deptTeams.filter(
    (tm) =>
      !newTicket.department ||
      String(tm.department ?? "").toLowerCase() === newTicket.department.toLowerCase()
  );

  // Assign modal
  const [users, setUsers] = useState([]);
  const [assignUserId, setAssignUserId] = useState(null);
  const [assigning, setAssigning] = useState(false);

  // Status modal
  const [pendingStatus, setPendingStatus] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Status Page state
  const [showStatusPage, setShowStatusPage] = useState(false);
  const [statusSearchTerm, setStatusSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(5);

  const total = Object.values(tickets).flat().length;

  // ---------------------------
  // Load Tickets from Backend
  // ---------------------------

  useEffect(() => {
    loadTickets();
    api.get("/tickets/permissions")
      .then((response) => setTicketPermission(response.data))
      .catch((error) => console.error("Failed to load ticket permissions:", error));
  }, []);

 
  const loadTickets = async () => {
    try {
      setLoading(true);

      
      const response = await ticketService.getAdminTickets();
      const allTickets = response.data.tickets || [];

      
      const adminOnly = allTickets.filter(
        (ticket) => isAdminTicket(ticket) && isAssignedTo(ticket, currentUser?.id)
      );

      
      setAllTickets(allTickets);
      setAdminTickets(adminOnly);
      setUserTickets(allTickets);

      // Group admin tickets for Kanban board
      const grouped = {
        active: [],
        inProgress: [],
        completed: []
      };

      adminOnly.forEach((ticket) => {
        const ticketData = mapTicket(ticket);
        const column = STATUS_TO_COLUMN[ticket.status] || "active";
        grouped[column].push(ticketData);
      });

      setTickets(grouped);

    } catch (error) {
      console.error("Failed to load tickets:", error);
      toast.error("Failed to load tickets");
    } finally {
      setLoading(false);
    }
  };

  const FALLBACK_DEPARTMENTS = [
    { id: 1, department_name: "Admin Query" },
    { id: 2, department_name: "Finance" },
    { id: 3, department_name: "Management" },
    { id: 4, department_name: "Administration" },
    { id: 5, department_name: "HR" },
    { id: 6, department_name: "IT Admin" },
    { id: 7, department_name: "Billing" },
    { id: 8, department_name: "Software Developer" },
  ];

  useEffect(() => {
    if (!showModal) return;

    ticketService.getDepartments()
      .then((res) => {
        const list = normalizeList(res.data);
        // If API returns empty, use fallback departments
        setDepartments(list.length > 0 ? list : FALLBACK_DEPARTMENTS);
      })
      .catch((err) => {
        console.error("Failed to load departments:", err);
        // On error, use fallback departments so form still works
        setDepartments(FALLBACK_DEPARTMENTS);
      });

    ticketService.getProjects()
      .then((res) => setProjects(normalizeList(res.data)))
      .catch((err) => console.error("Failed to load projects:", err));

    ticketService.getTeamOptions()
      .then((res) => setDeptTeams(normalizeList(res.data)))
      .catch((err) => {
        console.error("Failed to load department teams:", err);
        setDeptTeams([]);
      });
  }, [showModal]);

  // ==================== FIXED: Load users for assign modal ====================
  useEffect(() => {
    if (!showAssignModal) return;

    const loadUsers = async () => {
      try {
        const response = await ticketService.getUsers();
        let userData = normalizeList(response.data);

        // Exclude Super Admin users from assignment
        userData = userData.filter(
          (user) => user.role?.toLowerCase() !== "super_admin"
        );

        // If no users returned, use fallback
        if (!userData || userData.length === 0) {
          userData = [
            {
              id: 2,
              full_name: "ccw",
              role: "support agent",
              department: "software developer",
              email: "deesan0329@gmail.com",
            },
            {
              id: 3,
              full_name: "binzz",
              role: "support agent",
              department: "software developer",
              email: "bindumurthy98@gmail.com",
            },
          ];
        }

        setUsers(userData);

        // Set current assignee if exists
        if (selectedTicket?.assignee?.id) {
          setAssignUserId(selectedTicket.assignee.id);
        } else {
          setAssignUserId(null);
        }
      } catch (error) {
        console.error("Failed to load users:", error);
        // Fallback users
        setUsers([
          {
            id: 2,
            full_name: "ccw",
            role: "support agent",
            department: "software developer",
            email: "deesan0329@gmail.com",
          },
          {
            id: 3,
            full_name: "binzz",
            role: "support agent",
            department: "software developer",
            email: "bindumurthy98@gmail.com",
          },
        ]);
      }
    };

    loadUsers();
  }, [showAssignModal, selectedTicket]);

  useEffect(() => {
    if (showStatusModal && selectedTicket) {
      setPendingStatus(selectedTicket.status);
    }
  }, [showStatusModal, selectedTicket]);

  // ---------------------------
  // Actions
  // ---------------------------
  // Single-file field: reject unsupported / oversized files with a clear error, keep the first valid one
  const selectScreenshot = (files) => {
    const selected = Array.from(files || []);
    if (!selected.length) return;

    const unsupported = selected.filter((file) => !isSupportedAttachment(file));
    const oversized = selected.filter(
      (file) => isSupportedAttachment(file) && file.size > MAX_ATTACHMENT_BYTES
    );
    const accepted = selected.filter(
      (file) => !unsupported.includes(file) && !oversized.includes(file)
    );

    const messages = [];
    if (unsupported.length) {
      messages.push(
        `Unsupported file format: ${unsupported.map((file) => file.name).join(", ")}. Supported formats: ${SUPPORTED_ATTACHMENT_FORMATS}.`
      );
    }
    if (oversized.length) {
      messages.push(
        `Max. file size is exceeded. Each file must be 50 MB or smaller: ${oversized.map((file) => file.name).join(", ")}`
      );
    }
    const message = messages.join(" ");
    setAttachmentError(message);
    if (message) toast.error(message);

    if (accepted.length) setScreenshotFile(accepted[0]);
  };

  const handleCreateTicket = async () => {
    setCreateError("");

    // Field-level validation (same rules as the Create Support Ticket page)
    const titleMessage = newTicket.issue_title
      ? getTitleError(newTicket.issue_title, { strict: true })
      : "Please enter issue title";
    const descriptionMessage = getDescriptionSubmitError(newTicket.description);
    setTitleError(titleMessage);
    setDescriptionError(descriptionMessage);

    if (screenshotFile && (!isSupportedAttachment(screenshotFile) || screenshotFile.size > MAX_ATTACHMENT_BYTES)) {
      const message = `Unsupported or oversized file: ${screenshotFile.name}. Supported formats: ${SUPPORTED_ATTACHMENT_FORMATS}, up to 50 MB per file.`;
      setAttachmentError(message);
      toast.error(message);
      return;
    }

    if (
      !newTicket.department ||
      !newTicket.priority ||
      !newTicket.issue_title ||
      !newTicket.description
    ) {
      setCreateError("Please fill in all required fields.");
      return;
    }

    if (titleMessage || descriptionMessage) {
      setCreateError("Please fix the errors highlighted below.");
      return;
    }

    try {
      setCreatingTicket(true);

      const formData = new FormData();

      formData.append("department", newTicket.department);
      formData.append("priority", newTicket.priority);
      formData.append("issue_title", newTicket.issue_title);
      formData.append("description", newTicket.description);

      // Project is optional
      const projectValue =
        typeof newTicket.project === "string"
          ? newTicket.project.trim()
          : "";

      
      if (
        projectValue &&
        projectValue.toLowerCase() !== "string" &&
        projectValue.toLowerCase() !== "null" &&
        projectValue.toLowerCase() !== "undefined"
      ) {
        formData.append("project", projectValue);
      } else {
        formData.append("project", "");
      }

      
      if (newTicket.team_id) {
        formData.append("team_id", newTicket.team_id);
      }

      if (screenshotFile) {
        formData.append("screenshot", screenshotFile);
      }

      console.log("CREATE TICKET DATA:");
      for (const [key, value] of formData.entries()) {
        console.log(key, value);
      }

      await ticketService.createTicket(formData);

      setShowModal(false);

      setNewTicket({
        department: "",
        project: "",
        team_id: "",
        priority: "",
        issue_title: "",
        description: "",
      });

      setScreenshotFile(null);
      setTitleError("");
      setDescriptionError("");
      setAttachmentError("");

      await loadTickets();

      toast.success("Ticket created successfully!");
    } catch (error) {
      console.error("Full error:", error);
      console.error("Error response:", error.response);
      console.error("Error data:", error.response?.data);

      const errorMsg =
        error.response?.data?.detail ||
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to create ticket.";

      // Show backend validation errors next to the field they belong to
      const errorText = String(errorMsg);
      if (/^issue title/i.test(errorText)) setTitleError(errorText);
      else if (/^description/i.test(errorText)) setDescriptionError(errorText);
      else if (/^unsupported file format/i.test(errorText)) setAttachmentError(errorText);
      else setCreateError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setCreatingTicket(false);
    }
  };
  const handleConfirmAssignment = async () => {
    if (!selectedTicket || !assignUserId) {
      toast.error("Please select a user to assign");
      return;
    }
    try {
      setAssigning(true);
      await ticketService.assignUsers(selectedTicket.id, [assignUserId]);
      setShowAssignModal(false);
      await loadTickets();
      toast.success("Ticket assigned successfully!");
    } catch (error) {
      console.error(error);
      toast.error("Failed to assign ticket");
    } finally {
      setAssigning(false);
    }
  };

  const handleUpdateStatus = async () => {
    if (!selectedTicket || !pendingStatus) {
      toast.error("Please select a status");
      return;
    }
    try {
      setUpdatingStatus(true);
      await ticketService.updateTicketStatus(selectedTicket.id, pendingStatus);
      setShowStatusModal(false);
      await loadTickets();
      toast.success("Status updated successfully!");
    } catch (error) {
      console.error(error);
      toast.error("Failed to update status");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const filteredTickets = React.useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const selectedFilter = priorityFilter.trim().toLowerCase();
    const statusOptions = {
      open: ["pending", "open"],
      "in progress": ["inprogress", "in progress"],
      review: ["review", "inreview", "in review"],
      resolved: ["completed", "resolved"]
    };
    const matches = (ticket) => {
      const matchesSearch =
        !term ||
        [ticket.title, ticket.department, ticket.id].some((value) =>
          String(value ?? "").toLowerCase().includes(term)
        );

      const matchesPriority =
        priorityFilter === "All Priorities" ||
        (statusOptions[selectedFilter]
          ? statusOptions[selectedFilter].includes(
              String(ticket.status ?? "").trim().toLowerCase()
            )
          : String(ticket.priority ?? "").trim().toLowerCase() === selectedFilter);

      const matchesAssignee =
        assigneeFilter === "All Assignees" ||
        (assigneeFilter === "Unassigned"
          ? !ticket.assignee
          : ticket.assignee?.full_name === assigneeFilter);

      return matchesSearch && matchesPriority && matchesAssignee;
    };

    return Object.fromEntries(
      Object.entries(tickets).map(([status, items]) => [status, items.filter(matches)])
    );
  }, [tickets, searchTerm, priorityFilter, assigneeFilter]);

  const assigneeOptions = React.useMemo(() => {
    const names = new Set();
    Object.values(tickets).flat().forEach((t) => {
      if (t.assignee?.full_name) names.add(t.assignee.full_name);
    });
    return Array.from(names).sort();
  }, [tickets]);

  const filteredTotal = Object.values(filteredTickets).flat().length;


  // ---------------------------
  // Theme
  // ---------------------------
  useEffect(() => {
    const updateTheme = () => {
      const dark = localStorage.getItem("theme") === "dark";
      setIsDarkMode(dark);
      document.documentElement.classList.toggle("dark", dark);
    };

    updateTheme();

    window.addEventListener("storage", updateTheme);

    return () => {
      window.removeEventListener("storage", updateTheme);
    };
  }, []);

  // ---------------------------
  // Status Page Functions
  // ---------------------------
  const handleStatusPageAssign = (ticket) => {
    setSelectedTicket(ticket);
    setShowAssignModal(true);
  };

  const handleStatusPageStatusChange = (ticket) => {
    setSelectedTicket(ticket);
    setShowStatusModal(true);
  };

  // ---------------------------
  // Close menu on outside click or scroll
  // ---------------------------
  useEffect(() => {
    if (!openMenu) return;
    const close = (e) => {
      // Ignore clicks that originate inside an open ticket-card menu
      // (or its three-dot trigger) so the option buttons stay clickable.
      if (e.target.closest && e.target.closest("[data-ticket-menu]")) return;
      setOpenMenu(null);
    };
    document.addEventListener("mousedown", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("mousedown", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [openMenu]);

  // ---------------------------
  // Loading Screen
  // ---------------------------
  if (loading) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500"></div>
          <p className="text-slate-500 dark:text-slate-400">Loading tickets...</p>
        </div>
      </div>
    );
  }

  // ---------------------------
  // Detail View
  // ---------------------------
  if (viewMode === "detail" && selectedTicket) {
    return (
      <TicketDetailView
        ticket={selectedTicket}
        currentUser={currentUser}
        onCommentsChanged={loadTickets}
        canCreateComment={canCreateTicket}
        onBack={() => {

          setViewMode("list");

          setSelectedTicket(null);

          setTicketDetails(null);

        }}
      />
    );
  }

  // ---------------------------
  // Status Page View - Clean Table Design like User Management
  // ---------------------------
  if (showStatusPage) {
    // Get ALL tickets (admin departments + every other department)
    const userTicketsList = userTickets.map(ticket => mapTicket(ticket));

    // Filter tickets based on search and status filter
    const filteredStatusTickets = userTicketsList.filter(ticket => {
      const matchesSearch = !statusSearchTerm ||
        ticket.title?.toLowerCase().includes(statusSearchTerm.toLowerCase()) ||
        ticket.department?.toLowerCase().includes(statusSearchTerm.toLowerCase()) ||
        ticket.id?.toString().includes(statusSearchTerm) ||
        ticket.assignee?.full_name?.toLowerCase().includes(statusSearchTerm.toLowerCase()) ||
        ticket.reportedBy?.full_name?.toLowerCase().includes(statusSearchTerm.toLowerCase());

      const matchesStatus = statusFilter === "All" || ticket.status === statusFilter;

      return matchesSearch && matchesStatus;
    });

    // Pagination
    const totalFiltered = filteredStatusTickets.length;
    const totalPages = Math.ceil(totalFiltered / itemsPerPage);
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const currentTickets = filteredStatusTickets.slice(startIndex, endIndex);

    // Group by status for stats
    const groupedByStatus = {
      open: userTicketsList.filter(t => t.status === "Pending" || t.status === "Open"),
      inProgress: userTicketsList.filter(t => t.status === "InProgress" || t.status === "In Progress"),
      resolved: userTicketsList.filter(t => t.status === "Completed" || t.status === "Resolved")
    };

    return (
      <div className="min-h-screen bg-[#F6F4FA] dark:bg-[#0F172A] p-6 font-['Inter'] text-slate-900 dark:text-slate-100 transition-colors duration-300">
        {/* Header */}
        <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <div className="bg-[#A855F7] p-2 rounded-xl text-white">
                <Users size={24} />
              </div>
              <h1 className="text-[28px] leading-[36px] font-[700] text-[#111827] dark:text-slate-100">All Tickets</h1>
            </div>
            <p className="text-[14px] leading-[22px] font-[400] text-[#6B7280] dark:text-slate-300">
              Complete overview of all user tickets across the organization (including admin tickets)
            </p>
          </div>
          <button
            onClick={() => setShowStatusPage(false)}
            className="h-[44px] px-5 rounded-[12px] bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700 text-slate-700 dark:text-slate-300 flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all text-sm font-medium"
          >
            <ArrowLeft size={18} />
            Back to List
          </button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-[#ECEAF3] dark:border-slate-700 shadow-sm">
            <p className="text-[12px] font-medium text-[#9333EA] dark:text-[#B3A5FF]">Total Tickets</p>
            <h2 className="text-[32px] leading-[40px] font-[700] text-slate-900 dark:text-slate-100 mt-1">{userTicketsList.length}</h2>
            <p className="text-[12px] text-[#22C55E] dark:text-emerald-400 mt-1">↗ All time</p>
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-[#ECEAF3] dark:border-slate-700 shadow-sm">
            <p className="text-[12px] font-medium text-[#9333EA] dark:text-[#B3A5FF]">Open</p>
            <h2 className="text-[32px] leading-[40px] font-[700] text-slate-900 dark:text-slate-100 mt-1">{groupedByStatus.open.length}</h2>
            <p className="text-[12px] text-[#22C55E] dark:text-emerald-400 mt-1">↗ Needs attention</p>
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-[#ECEAF3] dark:border-slate-700 shadow-sm">
            <p className="text-[12px] font-medium text-[#9333EA] dark:text-[#B3A5FF]">In Progress</p>
            <h2 className="text-[32px] leading-[40px] font-[700] text-slate-900 dark:text-slate-100 mt-1">{groupedByStatus.inProgress.length}</h2>
            <p className="text-[12px] text-[#22C55E] dark:text-emerald-400 mt-1">↗ Being worked</p>
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-[#ECEAF3] dark:border-slate-700 shadow-sm">
            <p className="text-[12px] font-medium text-[#9333EA] dark:text-[#B3A5FF]">Resolved</p>
            <h2 className="text-[32px] leading-[40px] font-[700] text-slate-900 dark:text-slate-100 mt-1">{groupedByStatus.resolved.length}</h2>
            <p className="text-[12px] text-[#22C55E] dark:text-emerald-400 mt-1">↗ Resolved</p>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="w-full bg-white dark:bg-slate-900 rounded-[16px] border border-[#E5E7EB] dark:border-slate-700 shadow-sm px-4 py-3 mb-6">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280] dark:text-slate-400" />
              <input
                type="text"
                value={statusSearchTerm}
                onChange={(e) => {
                  setStatusSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search by title, department, ticket ID, assignee, or reporter..."
                className="w-full h-[38px] pl-9 pr-3 rounded-[8px] border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] text-[#111827] dark:text-slate-100 placeholder:text-[#6B7280] dark:placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-[#A855F7]"
              />
            </div>
            <div className="relative">
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-[38px] px-3 pr-8 rounded-[8px] border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] text-[#111827] dark:text-slate-100 appearance-none outline-none cursor-pointer focus:ring-2 focus:ring-[#A855F7]"
              >
                <option value="All">All Status</option>
                <option value="Pending">Open</option>
                <option value="InProgress">In Progress</option>
                <option value="Completed">Resolved</option>
              </select>
              <ChevronDown size={14} className="absolute right-2 top-1/2 -translate-y-1/2 text-[#6B7280] pointer-events-none" />
            </div>
            <button
              onClick={() => {
                setStatusSearchTerm("");
                setStatusFilter("All");
                setCurrentPage(1);
              }}
              className="flex items-center gap-1.5 px-3 h-[38px] rounded-[8px] text-[#2563EB] hover:bg-[#EFF6FF] dark:hover:bg-slate-800 transition-all text-[13px] font-medium"
            >
              <RotateCcw size={14} />
              Clear Filter
            </button>
          </div>
          <div className="flex justify-between items-center mt-2 pt-2 border-t border-[#E5E7EB] dark:border-slate-700">
            <p className="text-[13px] text-[#6B7280] dark:text-slate-400">
              Showing <span className="font-[600] text-[#2563EB]">{currentTickets.length}</span> of <span className="font-[600] text-[#2563EB]">{totalFiltered}</span> user tickets
            </p>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white dark:bg-slate-900 rounded-[16px] border border-[#E5E7EB] dark:border-slate-700 shadow-sm overflow-hidden">
          <div className="overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
            <table className="w-full" style={{ minWidth: "860px" }}>
              <thead>
                <tr className="bg-[#F8FAFC] dark:bg-slate-800 border-b border-[#E5E7EB] dark:border-slate-700">
                  <th className="px-4 py-3 text-left text-[11px] font-semibold text-[#6B7280] dark:text-slate-400 uppercase tracking-wider w-[160px]">Ticket</th>
                  <th className="px-4 py-3 text-left text-[11px] font-semibold text-[#6B7280] dark:text-slate-400 uppercase tracking-wider w-[140px]">Description</th>
                  <th className="px-4 py-3 text-left text-[11px] font-semibold text-[#6B7280] dark:text-slate-400 uppercase tracking-wider w-[120px]">Department</th>
                  <th className="px-4 py-3 text-left text-[11px] font-semibold text-[#6B7280] dark:text-slate-400 uppercase tracking-wider w-[110px]">Project</th>
                  <th className="px-4 py-3 text-left text-[11px] font-semibold text-[#6B7280] dark:text-slate-400 uppercase tracking-wider w-[120px]">Assigned To</th>
                  <th className="px-4 py-3 text-left text-[11px] font-semibold text-[#6B7280] dark:text-slate-400 uppercase tracking-wider w-[120px]">Reported By</th>
                  <th className="px-4 py-3 text-left text-[11px] font-semibold text-[#6B7280] dark:text-slate-400 uppercase tracking-wider w-[100px]">Status</th>
                  <th className="px-4 py-3 text-left text-[11px] font-semibold text-[#6B7280] dark:text-slate-400 uppercase tracking-wider w-[90px]">Priority</th>
                  <th className="px-4 py-3 text-center text-[11px] font-semibold text-[#6B7280] dark:text-slate-400 uppercase tracking-wider w-[60px]">Actions</th>
                </tr>
              </thead>
              <tbody>
                {currentTickets.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="px-4 py-8 text-center text-[#6B7280] dark:text-slate-400">
                      <div className="flex flex-col items-center gap-2">
                        <div className="w-12 h-12 rounded-full bg-[#F3F4F6] dark:bg-slate-800 flex items-center justify-center">
                          <Ticket size={24} className="text-[#9CA3AF]" />
                        </div>
                        <p className="text-sm font-medium">No user tickets found</p>
                        <p className="text-xs">Try adjusting your search or filters</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  currentTickets.map((ticket) => (
                    <tr key={ticket.id} className="border-b border-[#E5E7EB] dark:border-slate-700 last:border-b-0 hover:bg-[#F9FAFB] dark:hover:bg-slate-800/60 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-[#E0E7FF] dark:bg-slate-700 flex items-center justify-center text-[10px] font-bold text-[#4F46E5] dark:text-white shrink-0">
                            #{ticket.id}
                          </div>
                          <span className="font-medium text-[#111827] dark:text-white text-[13px] line-clamp-1 max-w-[100px]">{ticket.title}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-[13px] text-[#6B7280] dark:text-slate-400 line-clamp-1 max-w-[130px]">{ticket.desc}</p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F3F4F6] dark:bg-slate-800 text-[11px] text-[#6B7280] dark:text-slate-300">
                          <Building size={11} />
                          {ticket.department || "N/A"}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F3F4F6] dark:bg-slate-800 text-[11px] text-[#6B7280] dark:text-slate-300">
                          <Briefcase size={11} />
                          {ticket.project || "N/A"}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {ticket.assignee ? (
                          <div className="flex items-center gap-1.5">
                            <div className="w-6 h-6 rounded-full bg-[#E0E7FF] dark:bg-slate-700 flex items-center justify-center text-[9px] font-medium text-[#4F46E5] dark:text-white shrink-0">
                              {ticket.assignee.full_name?.charAt(0) || "U"}
                            </div>
                            <span className="text-[12px] text-[#111827] dark:text-white line-clamp-1 max-w-[80px]">{ticket.assignee.full_name}</span>
                          </div>
                        ) : (
                          <span className="text-[12px] text-[#9CA3AF] dark:text-slate-500">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <div className="w-6 h-6 rounded-full bg-[#F3E8FF] dark:bg-slate-700 flex items-center justify-center text-[9px] font-medium text-[#A855F7] dark:text-white shrink-0">
                            {ticket.reportedBy?.full_name?.charAt(0) || "U"}
                          </div>
                          <span className="text-[12px] text-[#111827] dark:text-white line-clamp-1 max-w-[80px]">{ticket.reportedBy?.full_name || "Unknown"}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${ticket.status === "Pending" || ticket.status === "Open" ? "bg-[#D1FAE5] text-[#065F46] dark:bg-[#064E3B] dark:text-[#34D399]" :
                          ticket.status === "InProgress" || ticket.status === "In Progress" ? "bg-[#FEF3C7] text-[#92400E] dark:bg-[#78350F] dark:text-[#FBBF24]" :
                            ticket.status === "Completed" || ticket.status === "Resolved" ? "bg-[#DBEAFE] text-[#1E40AF] dark:bg-[#1E3A5F] dark:text-[#60A5FA]" :
                              "bg-[#F3F4F6] text-[#6B7280] dark:bg-slate-800 dark:text-slate-400"
                          }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${ticket.status === "Pending" || ticket.status === "Open" ? "bg-[#065F46] dark:bg-[#34D399]" :
                            ticket.status === "InProgress" || ticket.status === "In Progress" ? "bg-[#92400E] dark:bg-[#FBBF24]" :
                              ticket.status === "Completed" || ticket.status === "Resolved" ? "bg-[#1E40AF] dark:bg-[#60A5FA]" :
                                "bg-[#6B7280]"
                            }`} />
                          {ticket.status === "Pending" ? "Open" :
                            ticket.status === "InProgress" ? "In Progress" :
                              ticket.status === "Completed" ? "Resolved" :
                                ticket.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium ${ticket.priority === "Critical" ? "bg-[#FEE2E2] text-[#991B1B] dark:bg-[#7F1D1D] dark:text-[#FCA5A5]" :
                          ticket.priority === "High" ? "bg-[#FEF3C7] text-[#92400E] dark:bg-[#78350F] dark:text-[#FBBF24]" :
                            ticket.priority === "Medium" ? "bg-[#DBEAFE] text-[#1E40AF] dark:bg-[#1E3A5F] dark:text-[#60A5FA]" :
                              "bg-[#D1FAE5] text-[#065F46] dark:bg-[#064E3B] dark:text-[#34D399]"
                          }`}>
                          {ticket.priority}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="relative inline-block">
                          <button
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (openMenu === ticket.id) {
                                setOpenMenu(null);
                                return;
                              }
                              const rect = e.currentTarget.getBoundingClientRect();
                              const menuHeight = 140; // Approximate height of the dropdown menu
                              const spaceBelow = window.innerHeight - rect.bottom;

                              let topPos = rect.bottom + 6;
                              if (spaceBelow < menuHeight) {
                                // If not enough space below, open upwards
                                topPos = rect.top - menuHeight - 6;
                              }

                              setMenuPosition({
                                top: topPos,
                                right: window.innerWidth - rect.right,
                              });
                              setOpenMenu(ticket.id);
                            }}
                            className="p-2 rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-slate-700 transition-colors text-[#6B7280] dark:text-slate-400 hover:text-[#4F46E5] dark:hover:text-white"
                          >
                            <MoreVertical size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pagination */}
        {totalFiltered > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-4 mt-4 px-1">
            <div className="flex items-center gap-2">
              <span className="text-[13px] text-[#6B7280] dark:text-slate-400">Rows per page:</span>
              <select
                value={itemsPerPage}
                onChange={(e) => {
                  setItemsPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="h-[32px] px-2 rounded-[6px] border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] text-[#111827] dark:text-slate-100 outline-none cursor-pointer"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[13px] text-[#6B7280] dark:text-slate-400">
                {startIndex + 1}–{Math.min(endIndex, totalFiltered)} of {totalFiltered}
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="p-1 rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-slate-800 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronLeft size={18} className="text-[#6B7280] dark:text-slate-400" />
                </button>
                <span className="text-[13px] font-medium text-[#111827] dark:text-white px-2">
                  {currentPage} / {totalPages}
                </span>
                <button
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="p-1 rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-slate-800 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronRight size={18} className="text-[#6B7280] dark:text-slate-400" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Fixed-position three-dot dropdown — renders outside the overflow container */}
        {openMenu && showStatusPage && (
          <div
            onMouseDown={(e) => e.stopPropagation()}
            style={{ position: "fixed", top: menuPosition.top, right: menuPosition.right, zIndex: 9999 }}
            className="w-[185px] py-1 bg-white dark:bg-[#1E293B] rounded-[14px] border border-[#E5E7EB] dark:border-slate-700 shadow-[0_8px_30px_rgba(0,0,0,0.18)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.5)] overflow-hidden"
          >
            {(() => {
              const ticket = currentTickets.find(t => t.id === openMenu);
              if (!ticket) return null;
              return (
                <>
                  {canEditTicket && (
                    <>
                      <button
                        onClick={() => { handleStatusPageAssign(ticket); setOpenMenu(null); }}
                        className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-[#F9FAFB] dark:hover:bg-slate-700 transition-colors text-left text-[13px] text-[#111827] dark:text-white"
                      >
                        <UserCheck size={16} className="text-purple-500 shrink-0" />
                        <span>Assign/Reassign</span>
                      </button>
                      <button
                        onClick={() => { handleStatusPageStatusChange(ticket); setOpenMenu(null); }}
                        className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-[#F9FAFB] dark:hover:bg-slate-700 transition-colors text-left text-[13px] text-[#111827] dark:text-white"
                      >
                        <RefreshCcw size={16} className="text-amber-500 shrink-0" />
                        <span>Change Status</span>
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => { setSelectedTicket(ticket); setViewMode("detail"); setOpenMenu(null); }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-[#F9FAFB] dark:hover:bg-slate-700 transition-colors text-left text-[13px] text-[#111827] dark:text-white"
                  >
                    <ArrowRight size={16} className="text-blue-500 shrink-0" />
                    <span>View Details</span>
                  </button>
                </>
              );
            })()}
          </div>
        )}

        {/* Reuse existing modals for assign and status change - FIXED with all users showing */}
        {showAssignModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-3 sm:p-4 animate-fadeIn">
            <div className="w-full max-w-[512px] max-h-[85vh] overflow-y-auto bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl p-5 sm:p-6 relative animate-scaleIn">
              <button
                onClick={() => setShowAssignModal(false)}
                className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors"
              >
                <X size={24} strokeWidth={2} />
              </button>

              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-xl bg-[#A855F7] flex items-center justify-center text-white">
                  <UserCheck size={20} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">Assign/Reassign Ticket</h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400">"{selectedTicket?.title}"</p>
                </div>
              </div>

              <div className="mt-4">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">Team Members</p>
                <div className="space-y-2 max-h-[350px] overflow-y-auto pr-1">
                  {users.length === 0 ? (
                    <div className="text-center py-8">
                      <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-2">
                        <Users size={24} className="text-slate-400" />
                      </div>
                      <p className="text-sm text-slate-500 dark:text-slate-400">No team members found</p>
                      <p className="text-xs text-slate-400 dark:text-slate-500">Loading members...</p>
                    </div>
                  ) : (
                    users.map((user) => {
                      const selected = assignUserId === user.id;
                      return (
                        <div
                          key={user.id}
                          onClick={() => setAssignUserId(user.id)}
                          className={`p-3 rounded-xl border-2 transition-all cursor-pointer ${selected
                            ? "border-[#A855F7] bg-[#F3E8FF] dark:bg-purple-900/20"
                            : "border-slate-200 dark:border-slate-700 hover:border-[#A855F7] hover:bg-slate-50 dark:hover:bg-slate-800"
                            }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#A855F7] to-[#7C3AED] flex items-center justify-center text-white font-semibold text-sm">
                                {user.full_name?.charAt(0) || "U"}
                              </div>
                              <div>
                                <h3 className="font-semibold text-slate-900 dark:text-white text-sm">{user.full_name || "Unknown User"}</h3>
                                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                  <span className="text-xs text-slate-500 dark:text-slate-400">{user.role || "Member"}</span>
                                  {user.department && (
                                    <>
                                      <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-600"></span>
                                      <span className="text-xs text-slate-500 dark:text-slate-400">{user.department}</span>
                                    </>
                                  )}
                                  {user.email && (
                                    <>
                                      <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-600"></span>
                                      <span className="text-xs text-slate-400 dark:text-slate-500">{user.email}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                            {selected && (
                              <div className="w-6 h-6 rounded-full bg-[#A855F7] flex items-center justify-center text-white flex-shrink-0">
                                <Check size={14} />
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => setShowAssignModal(false)}
                  className="h-[40px] px-6 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-center font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmAssignment}
                  disabled={assigning || !assignUserId}
                  className="h-[40px] px-6 rounded-xl bg-[#A855F7] text-white font-medium hover:bg-[#9333EA] transition-all shadow-lg shadow-purple-500/25 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <UserCheck size={18} />
                  {assigning ? "Assigning..." : "Confirm Assignment"}
                </button>
              </div>
            </div>
          </div>
        )}

        {showStatusModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-3 sm:p-4 animate-fadeIn">
            <div className="w-full max-w-[512px] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl p-5 sm:p-6 relative animate-scaleIn">
              <button
                onClick={() => setShowStatusModal(false)}
                className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors"
              >
                <X size={24} strokeWidth={2} />
              </button>

              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-amber-500 flex items-center justify-center text-white">
                  <RefreshCcw size={20} />
                </div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">Change Status</h2>
              </div>

              <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">Updating: "{selectedTicket?.title}"</p>

              <div className="space-y-3">
                {[
                  { value: "Pending", name: "Open", icon: AlertCircle, color: "emerald" },
                  { value: "InProgress", name: "In Progress", icon: Clock, color: "amber" },
                  { value: "Completed", name: "Resolved", icon: CheckCircle2, color: "blue" }
                ].map((item) => {
                  const Icon = item.icon;
                  const active = pendingStatus === item.value;
                  const colors = {
                    emerald: "border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400",
                    amber: "border-amber-500 bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400",
                    blue: "border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400"
                  };
                  return (
                    <div
                      key={item.value}
                      onClick={() => setPendingStatus(item.value)}
                      className={`p-4 rounded-xl border-2 transition-all cursor-pointer ${active ? colors[item.color] : "border-slate-200 dark:border-slate-700 hover:border-slate-300"
                        }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${active ? `bg-${item.color}-100 dark:bg-${item.color}-900/30` : "bg-slate-100 dark:bg-slate-800"
                            }`}>
                            <Icon size={20} className={active ? `text-${item.color}-600 dark:text-${item.color}-400` : "text-slate-400"} />
                          </div>
                          <div>
                            <h3 className="font-semibold text-slate-900 dark:text-white">{item.name}</h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400">{item.value === "Pending" ? "10% complete" : item.value === "InProgress" ? "50% complete" : "100% complete"}</p>
                          </div>
                        </div>
                        {active && (
                          <div className="w-6 h-6 rounded-full bg-[#A855F7] flex items-center justify-center text-white">
                            <Check size={14} />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => setShowStatusModal(false)}
                  className="h-[40px] px-6 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-center font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={handleUpdateStatus}
                  disabled={updatingStatus || !pendingStatus}
                  className="h-[40px] px-6 rounded-xl bg-[#A855F7] text-white font-medium hover:bg-[#9333EA] transition-all shadow-lg shadow-purple-500/25 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <RefreshCcw size={18} />
                  {updatingStatus ? "Updating..." : "Update Status"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }


  return (
    <div className="min-h-screen px-4 sm:px-6 md:px-8 pt-4 sm:pt-6 pb-16 font-['Inter'] bg-[#F6F4FA] text-slate-900 transition-colors duration-300 dark:bg-[#0F172A] dark:text-slate-100">
      {/* HEADER SECTION */}
      <div className="flex flex-wrap justify-between items-center gap-3 mb-8 animate-slideDown">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="bg-[#A855F7] p-2 rounded-xl text-white shrink-0">
              <Ticket size={22} />
            </div>
            <h1 className="text-[24px] sm:text-[32px] leading-[36px] font-[700] text-[#111827] dark:text-slate-100 tracking-[-1px]">Admin Tickets</h1>
          </div>
          <p className="text-[14px] sm:text-[16px] leading-[24px] font-[400] text-[#6B7280] dark:text-slate-300 mt-1">Manage admin department tickets</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {canCreateTicket && (
            <button
              onClick={() => {
                setTitleError("");
                setDescriptionError("");
                setAttachmentError("");
                setShowModal(true);
              }}
              className="h-[44px] sm:h-[52px] px-4 sm:px-6 rounded-[14px] bg-gradient-to-r from-[#3B82F6] to-[#4F46E5] text-white flex items-center gap-2 hover:shadow-lg transition-all text-sm sm:text-base"
            >
              <span className="text-2xl font-bold leading-none">+</span>
              New Ticket
            </button>
          )}
          <button
            onClick={() => setShowStatusPage(true)}
            className="h-[44px] sm:h-[52px] px-4 sm:px-6 rounded-[14px] bg-[#EAF3FF] dark:bg-slate-800 border-2 border-[#B6CEF8] dark:border-slate-600 text-[#1351C9] dark:text-slate-200 flex items-center gap-2 hover:bg-[#D6E4FF] dark:hover:bg-slate-700 transition-all font-semibold text-sm sm:text-base"
          >
            <LayoutDashboard size={18} />
            Status
            <span className="bg-[#2A6DF4] dark:bg-[#4F8FFF] text-white text-[10px] font-bold px-2 py-0.5 rounded-full ml-1">
              {userTickets.length}
            </span>
          </button>
        </div>
      </div>

      {/* STATS - Admin tickets only */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-[48px] w-full">
        {/* Total */}
        <div className="bg-white dark:bg-slate-900 border border-[#ECEAF3] dark:border-slate-700 rounded-[16px] p-[20px] shadow-[0_4px_18px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.3)] flex items-start justify-between animate-slideDown hover:scale-105 hover:shadow-lg transition-all duration-300 min-h-[130px]">
          <div className="flex flex-col justify-between h-full">
            <p className="text-[13px] font-medium text-[#9333EA] dark:text-[#B3A5FF] leading-tight">Total Admin Tickets</p>
            <h2 className="text-[42px] leading-[48px] font-[700] text-slate-900 dark:text-slate-100 mt-[4px]">{total}</h2>
            <p className="text-[13px] text-[#22C55E] dark:text-emerald-400 mt-[6px]">↗ All time</p>
          </div>
          <div className="w-[44px] h-[44px] shrink-0 rounded-[14px] flex items-center justify-center bg-gradient-to-r from-blue-500 to-cyan-500 text-white shadow">
            <Ticket size={20} />
          </div>
        </div>

        {/* Active */}
        <div className="bg-white dark:bg-slate-900 border border-[#ECEAF3] dark:border-slate-700 rounded-[16px] p-[20px] shadow-[0_4px_18px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.3)] flex items-start justify-between animate-slideDown hover:scale-105 hover:shadow-lg transition-all duration-300 min-h-[130px]">
          <div className="flex flex-col justify-between h-full">
            <p className="text-[13px] font-medium text-[#9333EA] dark:text-[#B3A5FF] leading-tight">Active</p>
            <h2 className="text-[42px] leading-[48px] font-[700] text-slate-900 dark:text-slate-100 mt-[4px]">{tickets.active.length}</h2>
            <p className="text-[13px] text-[#22C55E] dark:text-emerald-400 mt-[6px]">↗ Needs attention</p>
          </div>
          <div className="w-[44px] h-[44px] shrink-0 rounded-[14px] flex items-center justify-center bg-gradient-to-r from-orange-400 to-orange-600 text-white shadow">
            <AlertCircle size={20} />
          </div>
        </div>

        {/* In Progress */}
        <div className="bg-white dark:bg-slate-900 border border-[#ECEAF3] dark:border-slate-700 rounded-[16px] p-[20px] shadow-[0_4px_18px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.3)] flex items-start justify-between animate-slideDown hover:scale-105 hover:shadow-lg transition-all duration-300 min-h-[130px]">
          <div className="flex flex-col justify-between h-full">
            <p className="text-[13px] font-medium text-[#9333EA] dark:text-[#B3A5FF] leading-tight">In Progress</p>
            <h2 className="text-[42px] leading-[48px] font-[700] text-slate-900 dark:text-slate-100 mt-[4px]">{tickets.inProgress.length}</h2>
            <p className="text-[13px] text-[#22C55E] dark:text-emerald-400 mt-[6px]">↗ Being worked</p>
          </div>
          <div className="w-[44px] h-[44px] shrink-0 rounded-[14px] flex items-center justify-center bg-gradient-to-r from-pink-500 to-purple-500 text-white shadow">
            <Clock size={20} />
          </div>
        </div>

        {/* Completed */}
        <div className="bg-white dark:bg-slate-900 border border-[#ECEAF3] dark:border-slate-700 rounded-[16px] p-[20px] shadow-[0_4px_18px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.3)] flex items-start justify-between animate-slideDown hover:scale-105 hover:shadow-lg transition-all duration-300 min-h-[130px]">
          <div className="flex flex-col justify-between h-full">
            <p className="text-[13px] font-medium text-[#9333EA] dark:text-[#B3A5FF] leading-tight">Completed</p>
            <h2 className="text-[42px] leading-[48px] font-[700] text-slate-900 dark:text-slate-100 mt-[4px]">{tickets.completed.length}</h2>
            <p className="text-[13px] text-[#22C55E] dark:text-emerald-400 mt-[6px]">↗ Resolved</p>
          </div>
          <div className="w-[44px] h-[44px] shrink-0 rounded-[14px] flex items-center justify-center bg-gradient-to-r from-green-500 to-emerald-600 text-white shadow">
            <CheckCircle2 size={20} />
          </div>
        </div>
      </div>

      {/* SEARCH & FILTERS */}
      <div className="relative z-10 w-full bg-white dark:bg-slate-900 rounded-[20px] border border-[#E5E7EB] dark:border-slate-700 shadow-[0_4px_12px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_12px_rgba(0,0,0,0.35)] px-4 pt-4 pb-3 mb-6 animate-slideUp">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[160px]">
            <Search size={16} className="absolute left-[14px] top-1/2 -translate-y-1/2 text-[#111827] dark:text-slate-300" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search admin tickets..."
              className="w-full h-[40px] rounded-[8px] border border-[#9CA3AF] dark:border-slate-700 bg-white dark:bg-slate-900 pl-[38px] pr-[12px] text-[13px] text-[#111827] dark:text-slate-100 placeholder:text-[#6B7280] dark:placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-[#A855F7]"
            />
          </div>
          <div
            ref={priorityDropdownRef}
            className="relative"
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setShowPriorityOptions(false);
                priorityTriggerRef.current?.focus();
              }
            }}
          >
            <button
              ref={priorityTriggerRef}
              type="button"
              id="ticket-priority-filter"
              aria-label={`Filter tickets by priority or status: ${priorityFilter}`}
              aria-expanded={showPriorityOptions}
              aria-controls="ticket-priority-options"
              onClick={() => setShowPriorityOptions((open) => !open)}
              className="flex items-center justify-between gap-3 w-full min-w-[140px] h-[40px] px-3 rounded-[8px] border border-[#9CA3AF] dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] text-[#111827] dark:text-slate-100 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#A855F7]"
            >
              {priorityFilter}
              <ChevronDown size={14} aria-hidden="true" />
            </button>
            {showPriorityOptions && createPortal(
              <div
                ref={priorityOptionsRef}
                style={priorityOptionsPosition}
                id="ticket-priority-options"
                role="group"
                aria-label="Ticket priorities and statuses"
                className="fixed z-[1000] overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 shadow-xl"
              >
                {["All Priorities", "Open", "In Progress", "Review", "Resolved", "Low", "Medium", "High", "Critical"].map((priority) => (
                  <button
                    key={priority}
                    type="button"
                    aria-pressed={priorityFilter === priority}
                    onClick={() => {
                      setPriorityFilter(priority);
                      setShowPriorityOptions(false);
                      priorityTriggerRef.current?.focus();
                    }}
                    className={`block w-full rounded-md px-3 py-2 text-left text-[13px] whitespace-nowrap hover:bg-purple-50 dark:hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#A855F7] ${priorityFilter === priority ? "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300" : "text-slate-900 dark:text-slate-100"}`}
                  >
                    {priority}
                  </button>
                ))}
              </div>,
              document.body
            )}
          </div>
          <div className="relative">
            <select
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
              className="h-[40px] px-3 pr-8 rounded-[8px] border border-[#9CA3AF] dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] text-[#111827] dark:text-slate-100 appearance-none outline-none cursor-pointer focus:ring-2 focus:ring-[#A855F7]"
            >
              <option>All Assignees</option>
              <option>Unassigned</option>
              {assigneeOptions.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
            <ChevronDown size={14} className="absolute right-2 top-1/2 -translate-y-1/2 text-[#9CA3AF] pointer-events-none" />
          </div>
        </div>
        <div className="flex justify-between items-center mt-3 pt-3 border-t border-[#E5E7EB] dark:border-slate-700">
          <p className="text-[13px] text-[#6B7280] dark:text-slate-400">
            Showing <span className="font-[600] text-[#2563EB]">{filteredTotal}</span> of <span className="font-[600] text-[#2563EB]">{total}</span> admin tickets
          </p>
          <button
            onClick={() => {
              setSearchTerm("");
              setPriorityFilter("All Priorities");
              setShowPriorityOptions(false);
              setAssigneeFilter("All Assignees");
            }}
            className="flex items-center gap-[6px] text-[13px] font-[500] text-[#2563EB] hover:text-[#1D4ED8] transition-all"
          >
            <RotateCcw size={13} />
            Clear Filter
          </button>
        </div>
      </div>

      {/* KANBAN BOARD - Admin tickets only */}
      <div className="w-full bg-white dark:bg-slate-900 rounded-[36px] border border-[#E5E7EB] dark:border-slate-700 shadow-[0_20px_45px_rgba(15,23,42,0.12)] dark:shadow-[0_20px_45px_rgba(0,0,0,0.30)] p-4 sm:p-[22px] mb-12 animate-slideUp">
        <div className="w-full min-h-[500px] bg-[#D1D5DB] dark:bg-slate-800 rounded-[28px] px-3 py-4 sm:px-4 sm:py-5 overflow-x-auto flex flex-col">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-5 min-w-0 md:min-w-[780px] flex-1 items-stretch">
            {Object.entries(filteredTickets).map(([status, items], idx) => (
              <div
                key={status}
                className="w-full min-w-0 rounded-[20px] px-2 pt-2 pb-3 flex flex-col animate-slideInRight"
                style={{
                  animation: `slideInRight 0.5s ease-out forwards`,
                  animationDelay: `${idx * 0.1}s`
                }}
              >
                <div className="flex items-center justify-between gap-2 min-h-[28px] mb-4 px-1 shrink-0">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${idx === 0 ? "bg-green-400" : idx === 1 ? "bg-purple-400" : "bg-sky-400"}`} />
                    {statusIcons[status]}
                    <h3 className="text-[13px] leading-[20px] font-[600] text-[#6B7280] capitalize">
                      {columnStatusLabels[status]}
                    </h3>
                  </div>
                  <span className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-[12px] font-black shadow-sm ${status === "active" ? "bg-green-500 text-white" :
                    status === "inProgress" ? "bg-purple-500 text-white" : "bg-sky-500 text-white"
                    }`}>
                    {items.length}
                  </span>
                </div>
                <div className="space-y-3 flex-1 min-w-0">
                  {items.map((ticket) => (
                    <Card
                      key={ticket.id}
                      ticket={ticket}
                      status={status}
                      openMenu={openMenu}
                      setOpenMenu={setOpenMenu}
                      setShowAssignModal={setShowAssignModal}
                      setShowStatusModal={setShowStatusModal}
                      setSelectedTicket={setSelectedTicket}
                      setViewMode={setViewMode}
                      canEdit={canEditTicket}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ASSIGN TICKET MODAL - FIXED with all users showing */}
      {showAssignModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-3 animate-fadeIn">
          <div className="w-[512px] max-h-[80vh] overflow-y-auto bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl p-6 relative animate-scaleIn">
            <button
              onClick={() => setShowAssignModal(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors"
            >
              <X size={24} strokeWidth={2} />
            </button>

            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-[#A855F7] flex items-center justify-center text-white">
                <UserCheck size={20} />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">Assign/Reassign Ticket</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">"{selectedTicket?.title}"</p>
              </div>
            </div>

            <div className="mt-4">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">Team Members</p>
              <div className="space-y-2 max-h-[350px] overflow-y-auto pr-1">
                {users.length === 0 ? (
                  <div className="text-center py-8">
                    <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-2">
                      <Users size={24} className="text-slate-400" />
                    </div>
                    <p className="text-sm text-slate-500 dark:text-slate-400">No team members found</p>
                    <p className="text-xs text-slate-400 dark:text-slate-500">Loading members...</p>
                  </div>
                ) : (
                  users.map((user) => {
                    const selected = assignUserId === user.id;
                    return (
                      <div
                        key={user.id}
                        onClick={() => setAssignUserId(user.id)}
                        className={`p-3 rounded-xl border-2 transition-all cursor-pointer ${selected
                          ? "border-[#A855F7] bg-[#F3E8FF] dark:bg-purple-900/20"
                          : "border-slate-200 dark:border-slate-700 hover:border-[#A855F7] hover:bg-slate-50 dark:hover:bg-slate-800"
                          }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#A855F7] to-[#7C3AED] flex items-center justify-center text-white font-semibold text-sm">
                              {user.full_name?.charAt(0) || "U"}
                            </div>
                            <div>
                              <h3 className="font-semibold text-slate-900 dark:text-white text-sm">{user.full_name || "Unknown User"}</h3>
                              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                <span className="text-xs text-slate-500 dark:text-slate-400">{user.role || "Member"}</span>
                                {user.department && (
                                  <>
                                    <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-600"></span>
                                    <span className="text-xs text-slate-500 dark:text-slate-400">{user.department}</span>
                                  </>
                                )}
                                {user.email && (
                                  <>
                                    <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-600"></span>
                                    <span className="text-xs text-slate-400 dark:text-slate-500">{user.email}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                          {selected && (
                            <div className="w-6 h-6 rounded-full bg-[#A855F7] flex items-center justify-center text-white flex-shrink-0">
                              <Check size={14} />
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-slate-200 dark:border-slate-700">
              <button
                onClick={() => setShowAssignModal(false)}
                className="h-[40px] px-6 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-center font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmAssignment}
                disabled={assigning || !assignUserId}
                className="h-[40px] px-6 rounded-xl bg-[#A855F7] text-white font-medium hover:bg-[#9333EA] transition-all shadow-lg shadow-purple-500/25 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <UserCheck size={18} />
                {assigning ? "Assigning..." : "Confirm Assignment"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CHANGE STATUS MODAL */}
      {showStatusModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-3 sm:p-4 animate-fadeIn">
          <div className="w-full max-w-[512px] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl p-5 sm:p-6 relative animate-scaleIn">
            <button
              onClick={() => setShowStatusModal(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors"
            >
              <X size={24} strokeWidth={2} />
            </button>

            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-[#A855F7] flex items-center justify-center text-white">
                <RefreshCcw size={20} />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">Change Status</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">Updating: "{selectedTicket?.title}"</p>
              </div>
            </div>

            <div className="mt-6 space-y-3">
              {[
                { value: "Pending", name: "Open", desc: "10% complete", icon: AlertCircle, color: "text-emerald-500", bg: "bg-emerald-50 dark:bg-emerald-500/10", border: "border-emerald-200 dark:border-emerald-500/20" },
                { value: "InProgress", name: "In Progress", desc: "50% complete", icon: Clock, color: "text-purple-500", bg: "bg-purple-50 dark:bg-purple-500/10", border: "border-purple-200 dark:border-purple-500/20" },
                { value: "Completed", name: "Resolved", desc: "100% complete", icon: CheckCircle2, color: "text-blue-500", bg: "bg-blue-50 dark:bg-blue-500/10", border: "border-blue-200 dark:border-blue-500/20" }
              ].map((item) => {
                const Icon = item.icon;
                const active = pendingStatus === item.value;
                return (
                  <div
                    key={item.value}
                    onClick={() => setPendingStatus(item.value)}
                    className={`p-4 rounded-xl border-2 transition-all cursor-pointer flex items-center justify-between ${active
                      ? "border-[#A855F7] bg-[#F3E8FF] dark:bg-purple-900/20"
                      : "border-slate-200 dark:border-slate-700 hover:border-[#A855F7] hover:bg-slate-50 dark:hover:bg-slate-800"
                      }`}
                  >
                    <div className="flex items-center gap-4">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${active ? "bg-purple-100 dark:bg-purple-500/20" : item.bg}`}>
                        <Icon size={20} className={active ? "text-[#A855F7]" : item.color} />
                      </div>
                      <div>
                        <h3 className={`font-bold ${active ? "text-[#A855F7]" : "text-slate-900 dark:text-white"}`}>{item.name}</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{item.desc}</p>
                      </div>
                    </div>
                    {active && (
                      <div className="w-6 h-6 rounded-full bg-[#A855F7] flex items-center justify-center text-white">
                        <Check size={14} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-slate-200 dark:border-slate-700">
              <button
                onClick={() => setShowStatusModal(false)}
                className="h-[40px] px-6 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-center font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleUpdateStatus}
                disabled={updatingStatus || !pendingStatus}
                className="h-[40px] px-6 rounded-xl bg-[#A855F7] text-white font-medium hover:bg-[#9333EA] transition-all shadow-lg shadow-purple-500/25 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <RefreshCcw size={18} />
                {updatingStatus ? "Updating..." : "Update Status"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* NEW TICKET MODAL */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center z-50 p-3 sm:p-4 animate-fadeIn">
          <div className="bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 w-full max-w-[890px] max-h-[95vh] rounded-[18px] border border-transparent dark:border-[#1E293B] shadow-[0_20px_60px_rgba(15,23,42,0.18)] dark:shadow-[0_20px_60px_rgba(0,0,0,0.45)] relative flex flex-col animate-bounceIn duration-500 overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            <div className="px-4 sm:px-6 pt-5 pb-2">
              <div className="flex justify-between items-start">
                <div>
                  <h2 className="text-[18px] sm:text-[20px] leading-[28px] font-[700] text-slate-900 dark:text-slate-100">New Ticket</h2>
                  <p className="text-[11px] leading-[16px] font-[400] text-slate-500 dark:text-slate-400 mt-[2px]">Submit a support request and assign it to a team member</p>
                </div>
                <button
                  onClick={() => setShowModal(false)}
                  aria-label="Close"
                  className="bg-indigo-500 text-white p-1.5 rounded-full hover:bg-indigo-600 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>
            </div>
            <div className="px-4 sm:px-6 pb-5 flex-1">
              {createError && (
                <div className="mb-3 px-4 py-2 rounded-xl bg-red-50 border border-red-100 text-red-600 text-sm font-medium">
                  {createError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[13px] font-black text-slate-900 dark:text-slate-100 ml-1">Select Department *</label>
                  <div className="relative">
                    <select
                      value={newTicket.department}
                      onChange={(e) => {
                        const dept = e.target.value;
                        setNewTicket((t) => {
                          // Drop the chosen team if it belongs to a different department
                          const keepTeam =
                            t.team_id &&
                            deptTeams.some(
                              (tm) =>
                                String(tm.team_id) === String(t.team_id) &&
                                String(tm.department ?? "").toLowerCase() === dept.toLowerCase()
                            );
                          return { ...t, department: dept, team_id: keepTeam ? t.team_id : "" };
                        });
                      }}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl px-4 py-2.5 text-slate-900 dark:text-slate-100 appearance-none focus:ring-2 focus:ring-indigo-100 dark:focus:ring-slate-700 outline-none font-medium"
                    >
                      <option value="" disabled>Select Department</option>
                      {departments.map((d) => (
                        <option key={d.id ?? d.department_name} value={d.department_name}>{d.department_name}</option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-300" size={18} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[13px] font-black text-slate-900 dark:text-slate-100 ml-1">Priority Level *</label>
                  <div className="relative">
                    <select
                      value={newTicket.priority}
                      onChange={(e) => setNewTicket((t) => ({ ...t, priority: e.target.value }))}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl px-4 py-2.5 text-slate-900 dark:text-slate-100 appearance-none focus:ring-2 focus:ring-indigo-100 dark:focus:ring-slate-700 outline-none font-medium"
                    >
                      <option value="" disabled>Choose the Priority</option>
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High</option>
                      <option value="Critical">Critical</option>
                    </select>
                    <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-300" size={18} />
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                <div className="space-y-1.5">
                  <label className="text-[13px] font-black text-slate-900 dark:text-slate-100 ml-1">Issue Title *</label>
                  <input
                    value={newTicket.issue_title}
                    maxLength={100}
                    onChange={(e) => {
                      const value = e.target.value.slice(0, 100);
                      setNewTicket((t) => ({ ...t, issue_title: value }));
                      setTitleError(getTitleError(value));
                    }}
                    onBlur={() => {
                      if (newTicket.issue_title) {
                        setTitleError(getTitleError(newTicket.issue_title, { strict: true }));
                      }
                    }}
                    className={`w-full bg-slate-50 dark:bg-slate-900 border ${titleError ? "border-red-500 dark:border-red-500" : "border-slate-100 dark:border-slate-700"} rounded-xl px-4 h-[42px] text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-100 dark:focus:ring-slate-700 outline-none font-medium`}
                    placeholder="Brief description of your issue"
                  />
                  {titleError && <p className="text-red-500 text-xs ml-1">{titleError}</p>}
                  <p className="text-[11px] text-slate-400 ml-1">{newTicket.issue_title.length}/100 characters</p>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[13px] font-black text-slate-900 dark:text-slate-100 ml-1">Project Team (Optional)</label>
                  <div className="relative">
                    <select
                      value={
                        newTicket.team_id
                          ? `team:${newTicket.team_id}`
                          : newTicket.project
                            ? `project:${newTicket.project}`
                            : ""
                      }
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v.startsWith("team:")) {
                          setNewTicket((t) => ({ ...t, team_id: v.slice(5), project: "" }));
                        } else if (v.startsWith("project:")) {
                          setNewTicket((t) => ({ ...t, project: v.slice(8), team_id: "" }));
                        } else {
                          setNewTicket((t) => ({ ...t, project: "", team_id: "" }));
                        }
                      }}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700 rounded-xl px-4 h-[42px] text-slate-900 dark:text-slate-100 appearance-none focus:ring-2 focus:ring-indigo-100 dark:focus:ring-slate-700 outline-none font-medium"
                    >
                      <option value="">None (optional)</option>
                      {projects.length > 0 && (
                        <optgroup label="Projects">
                          {projects.map((p) => (
                            <option key={p.id ?? p.name} value={`project:${p.name}`}>{p.name}</option>
                          ))}
                        </optgroup>
                      )}
                      {availableDeptTeams.length > 0 && (
                        <optgroup label="Department Teams">
                          {availableDeptTeams.map((tm) => (
                            <option key={`team-${tm.team_id}`} value={`team:${tm.team_id}`}>{tm.team_name}</option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                    <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-300 pointer-events-none" size={18} />
                  </div>
                </div>
              </div>
              <div className="space-y-1.5 mt-4">
                <label className="text-[13px] font-bold text-slate-900 dark:text-slate-100 ml-1">Description *</label>
                <textarea
                  rows={2}
                  value={newTicket.description}
                  maxLength={200}
                  onChange={(e) => {
                    const value = e.target.value.slice(0, 200);
                    setNewTicket((t) => ({ ...t, description: value }));
                    setDescriptionError(getDescriptionLiveError(value));
                  }}
                  onBlur={() => {
                    if (newTicket.description) {
                      setDescriptionError(getDescriptionBlurError(newTicket.description));
                    }
                  }}
                  className={`w-full h-[60px] bg-white dark:bg-slate-900 border ${descriptionError ? "border-red-500 dark:border-red-500" : "border-slate-200 dark:border-slate-700"} rounded-xl px-4 py-3 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:focus:ring-indigo-400/20 resize-none overflow-hidden`}
                  placeholder="Please provide detailed information about your issue, including steps to reproduce if applicable"
                />
                {descriptionError && <p className="text-red-500 text-xs ml-1">{descriptionError}</p>}
                <p className="text-[11px] text-slate-400 ml-1">{newTicket.description.length}/200 characters</p>
              </div>
              <div className="space-y-1.5 mt-4">
                <label className="text-[13px] font-black text-slate-900 dark:text-slate-100 ml-1">Upload the issue screenshot (Optional):</label>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    selectScreenshot(e.dataTransfer.files);
                  }}
                  className="min-h-[104px] border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-[12px] p-3 bg-slate-50/50 dark:bg-slate-900/70 flex items-center justify-center group hover:border-indigo-300 dark:hover:border-slate-500 transition-all cursor-pointer"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={ATTACHMENT_ACCEPT}
                    className="hidden"
                    onChange={(e) => {
                      selectScreenshot(e.target.files);
                      e.target.value = "";
                    }}
                  />
                  {screenshotFile ? (
                    <div className="flex w-full items-center gap-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2">
                      <div className="bg-indigo-50 text-indigo-500 p-2 rounded-lg dark:bg-indigo-500/10 dark:text-indigo-300 shrink-0">
                        <FileText size={18} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-slate-900 dark:text-slate-100 font-bold text-sm truncate" title={screenshotFile.name}>
                          {screenshotFile.name}
                        </p>
                        <p className="text-[11px] text-slate-400 dark:text-slate-300 font-medium">Ready to attach</p>
                      </div>
                      <button
                        type="button"
                        aria-label="Remove uploaded screenshot"
                        title="Remove uploaded screenshot"
                        onClick={(e) => {
                          e.stopPropagation();
                          setScreenshotFile(null);
                          setAttachmentError("");
                          if (fileInputRef.current) fileInputRef.current.value = "";
                        }}
                        className="shrink-0 flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-red-600 dark:text-red-400 text-xs font-bold hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors"
                      >
                        <X size={15} /> Remove
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 text-center">
                      <div className="bg-indigo-50 text-indigo-500 p-2 rounded-full dark:bg-indigo-500/10 dark:text-indigo-300">
                        <UploadCloud size={20} />
                      </div>
                      <p className="text-slate-900 dark:text-slate-100 font-bold text-sm">Choose a file or drag & drop it here</p>
                      <p className="text-[11px] text-slate-400 dark:text-slate-300 font-medium">JPEG, PNG, PDF, and MP4 formats, up to 50MB</p>
                    </div>
                  )}
                </div>
                {attachmentError && (
                  <p role="alert" className="text-red-500 text-xs ml-1">{attachmentError}</p>
                )}
              </div>
              <div className="flex justify-between items-center pt-2 mt-4">
                <button
                  onClick={() => setShowModal(false)}
                  className="flex items-center justify-center gap-2 text-slate-500 dark:text-slate-300 hover:text-slate-700 dark:hover:text-slate-100 font-bold w-[110px] h-[42px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 transition-all"
                >
                  <X size={18} /> Cancel
                </button>
                <button
                  onClick={handleCreateTicket}
                  disabled={creatingTicket}
                  className="bg-gradient-to-r from-indigo-500 to-blue-600 text-white w-[170px] h-[42px] rounded-2xl font-black text-sm shadow-xl shadow-indigo-100 flex items-center justify-center gap-2 hover:opacity-90 transition-all dark:shadow-none disabled:opacity-50"
                >
                  <Send size={18} /> {creatingTicket ? "Creating..." : "Create Ticket"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Helper component for stats
function StatCard({ title, value, sub, color, icon }) {
  return (
    <div className="bg-white rounded-[24px] p-6 shadow-sm flex items-center justify-between border border-white">
      <div>
        <p className="text-[13px] font-black text-indigo-500 mb-1">{title}</p>
        <h2 className="text-4xl font-black text-slate-900 mb-2">{value}</h2>
        <p className="text-emerald-500 text-[13px] font-bold flex items-center gap-1">↗ {sub}</p>
      </div>
      <div className={`${color} p-4 rounded-2xl text-white shadow-lg`}>
        {icon}
      </div>
    </div>
  );
}