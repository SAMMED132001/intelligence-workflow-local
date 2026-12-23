import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Plus,
  X,
  Paperclip,
  MessageCircle,
  FileText,
  ChevronDown,
  AlertCircle,
  Send,
  ArrowLeft,
  Pencil,
  Trash2
} from "lucide-react";
import api from "../../../utils/axiosConfig";
import { useToast } from "../../../components/Toast";

import pdfIcon from "../../../assets/dashboard/pdf.png";
import profile from "../../../assets/dashboard/profile.jpg";
import profilethree from "../../../assets/dashboard/profilethree.jpg";

export default function TicketDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [ticket, setTicket] = useState(null);
  const [comments, setComments] = useState([]);
  const commentInputRef = useRef(null);
  const deleteModalRef = useRef(null);
  const commentFileInputRef = useRef(null);
  const [mentionQuery, setMentionQuery] = useState(null);
  const [mentionOptions, setMentionOptions] = useState([]);
  const [selectedMentions, setSelectedMentions] = useState([]);
  const [mentionError, setMentionError] = useState("");
  const mentionRange = useRef(null);
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingCommentText, setEditingCommentText] = useState("");

  // 🆕 Upload progress state — tracks the attached file upload percentage
  const [uploadProgress, setUploadProgress] = useState(0);
  const [selectionProgress, setSelectionProgress] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setMentionOptions([]);
    setMentionError("");
    if (mentionQuery === null) return;
    const timer = setTimeout(async () => {
      try {
        const response = await api.get(`/tickets/${id}/mention-users`, { params: { search: mentionQuery } });
        if (!cancelled) {
          setMentionOptions(response.data);
          if (!response.data.length) setMentionError("No active users found");
        }
      } catch {
        if (!cancelled) setMentionError("Could not load users. Try typing @ again.");
      }
    }, 200);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [mentionQuery, id]);


  const handleEditComment = async (commentId) => {
    if (!editingCommentText.trim()) {
      toast.error("Comment cannot be empty");
      return;
    }

    try {
      await api.put(`/tickets/${id}/comments/${commentId}`, {
        comment: editingCommentText.trim(),
        mention_ids: []
      });

      toast.success("Comment updated successfully");

      setEditingCommentId(null);
      setEditingCommentText("");

      await fetchComments();
    } catch (error) {
      console.error("Error updating comment:", error);
      toast.error(
        error.response?.data?.detail || "Failed to update comment"
      );
    }
  };

  const handleDeleteComment = (commentId, event) => {
    if (editingCommentId === commentId) {
      toast.warning("Please save or cancel your edits before deleting the comment.");
      return;
    }

    deleteCommentTriggerRef.current = event.currentTarget;

    setDeleteCommentId(commentId);
    setShowDeleteConfirm(true);
  };
  const confirmDeleteComment = async () => {
    if (!deleteCommentId) return;

    try {
      await api.delete(`/tickets/${id}/comments/${deleteCommentId}`);

      toast.success("Comment deleted successfully");

      setShowDeleteConfirm(false);
      setDeleteCommentId(null);

      await fetchComments();
      await fetchCommentCount();
    } catch (error) {
      console.error("Error deleting comment:", error);
      toast.error(
        error.response?.data?.detail || "Failed to delete comment"
      );
    }
  };

  const updateMentionQuery = (input) => {
    const before = input.value.slice(0, input.selectionStart);
    const match = before.match(/(?:^|\s)@([^@\n]*)$/);
    mentionRange.current = match ? { start: before.lastIndexOf("@"), end: input.selectionStart } : null;
    setMentionQuery(match ? match[1] : null);
  };

  const selectMention = (user) => {
    const range = mentionRange.current;
    if (!range) return;
    const token = `@${user.email} `;
    const next = newComment.slice(0, range.start) + token + newComment.slice(range.end);
    if (next.length > 5000) return;
    setNewComment(next);
    setSelectedMentions((users) => [...users.filter((item) => item.id !== user.id), user]);
    setMentionQuery(null);
    requestAnimationFrame(() => {
      commentInputRef.current?.focus();
      commentInputRef.current?.setSelectionRange(range.start + token.length, range.start + token.length);
    });
  };
  const [newComment, setNewComment] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [commentCount, setCommentCount] = useState(0);
  const ticketAttachments = Array.isArray(ticket?.attachments) && ticket.attachments.length > 0
    ? ticket.attachments
    : ticket?.screenshot ? [ticket.screenshot] : [];
  const attachments = [...new Set([
    ...ticketAttachments,
    ...comments.map((comment) => comment.attachment),
  ].filter((filename) => typeof filename === "string" && filename.trim()))];
  const attachmentCount = attachments.length;
  const [currentUser, setCurrentUser] = useState(null);
  const [commentAttachment, setCommentAttachment] = useState(null);
  const [deleteCommentId, setDeleteCommentId] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const deleteCommentTriggerRef = useRef(null);

  useEffect(() => {
    if (!commentAttachment || submitting) return;

    const timer = setInterval(() => {
      setSelectionProgress((progress) => {
        if (progress >= 100) {
          clearInterval(timer);
          return progress;
        }
        return Math.min(progress + 10, 100);
      });
    }, 100);

    return () => clearInterval(timer);
  }, [commentAttachment, submitting]);

  // ✅ Helper function to get user initials
  const getUserInitials = (name) => {
    if (!name) return 'U';
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  // ✅ Helper function to get user avatar with error handling
  const getUserAvatar = (user, fallbackImage = profile) => {
    if (!user) return fallbackImage;

    // If user has an image URL, use it
    if (user.image) {
      return user.image;
    }

    // Return fallback
    return fallbackImage;
  };

  // ✅ Helper function to render user avatar
  const renderUserAvatar = (user, size = "w-10 h-10", gradient = "from-blue-500 to-indigo-500") => {
    if (!user) {
      return (
        <div className={`${size} rounded-full bg-gradient-to-r ${gradient} flex items-center justify-center text-white font-semibold text-sm flex-shrink-0`}>
          U
        </div>
      );
    }

    // If image exists, show it with error handling
    if (user.image) {
      return (
        <img
          src={user.image}
          className={`${size} rounded-full object-cover flex-shrink-0`}
          alt={user.full_name || "User"}
          onError={(e) => {
            // If image fails to load, replace with initials
            e.target.style.display = 'none';
            const parent = e.target.parentElement;
            const initials = getUserInitials(user.full_name);
            const fallbackDiv = document.createElement('div');
            fallbackDiv.className = `${size} rounded-full bg-gradient-to-r ${gradient} flex items-center justify-center text-white font-semibold text-sm flex-shrink-0`;
            fallbackDiv.textContent = initials;
            parent.appendChild(fallbackDiv);
          }}
        />
      );
    }

    // No image - show initials
    return (
      <div className={`${size} rounded-full bg-gradient-to-r ${gradient} flex items-center justify-center text-white font-semibold text-sm flex-shrink-0`}>
        {getUserInitials(user.full_name)}
      </div>
    );
  };

  useEffect(() => {
    if (id && id !== "undefined") {
      fetchTicketDetails();
      fetchComments();
      fetchCommentCount();
    } else {
      toast.error("Invalid ticket ID");
      navigate("/my-tickets");
    }
  }, [id]);
  useEffect(() => {
    if (!showDeleteConfirm) return;

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setShowDeleteConfirm(false);
        setDeleteCommentId(null);

        setTimeout(() => {
          deleteCommentTriggerRef.current?.focus();
        }, 0);
      }
    };

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [showDeleteConfirm]);

  useEffect(() => {
    if (!showDeleteConfirm) return;

    const modal = deleteModalRef.current;
    if (!modal) return;

    const focusableElements = modal.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );

    if (!focusableElements.length) return;

    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    // Focus inside popup when it opens
    firstElement.focus();

    const handleKeyDown = (event) => {
      if (event.key !== "Tab") return;

      if (event.shiftKey) {
        // Shift + Tab
        if (document.activeElement === firstElement) {
          event.preventDefault();
          lastElement.focus();
        }
      } else {
        // Tab
        if (document.activeElement === lastElement) {
          event.preventDefault();
          firstElement.focus();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [showDeleteConfirm]);


  const fetchTicketDetails = async () => {
    try {
      const response = await api.get(`/tickets/${id}`);
      console.log("Ticket details:", response.data);
      console.log("Created by:", response.data.created_by);
      console.log("Assigned engineer:", response.data.assigned_engineer);
      setTicket(response.data);
    } catch (error) {
      console.error("Error fetching ticket:", error);
      toast.error("Failed to load ticket details");
      navigate("/my-tickets");
    }
  };

  const fetchComments = async () => {
    try {
      const response = await api.get(`/tickets/${id}/comments`);

      console.log("=== COMMENTS DATA ===");
      console.log(JSON.stringify(response.data, null, 2));

      const sortedComments = [...response.data].sort((a, b) => {
        const dateA = new Date(a.created_at).getTime();
        const dateB = new Date(b.created_at).getTime();

        return dateA - dateB;
      });

      setComments(sortedComments);
    } catch (error) {
      console.error("Error fetching comments:", error);
    } finally {
      setLoading(false);
    }
  };
  const fetchCommentCount = async () => {
    try {
      const response = await api.get(`/tickets/${id}/comments/count`);
      setCommentCount(response.data.comments_count);
    } catch (error) {
      console.error("Error fetching comment count:", error);
    }
  };

  const handleAddComment = async () => {
    if (!newComment.trim()) {
      toast.error("Please enter a comment");
      return;
    }

    setSubmitting(true);
    setUploadProgress(0);
    try {
      let response;
      if (commentAttachment) {
        const formData = new FormData();
        formData.append("comment", newComment);
        formData.append("attachment", commentAttachment);
        selectedMentions.filter((user) => newComment.includes(`@${user.email}`)).forEach((user) => formData.append("mention_ids", user.id));
        response = await api.post(`/tickets/${id}/comments/attachment`, formData, {
          headers: { "Content-Type": "multipart/form-data" },
          onUploadProgress: (progressEvent) => {
            const total = progressEvent.total || commentAttachment.size;
            if (total > 0) {
              const percent = Math.min(
                100,
                Math.round((progressEvent.loaded * 100) / total)
              );
              setUploadProgress(percent);
            }
          },
        });
      } else {
        response = await api.post(`/tickets/${id}/comments`, {
          comment: newComment,
          mention_ids: selectedMentions.filter((user) => newComment.includes(`@${user.email}`)).map((user) => user.id),
        });
      }
      if (response.data.mention_emails?.some((result) => result.status !== "sent")) {
        toast.warning("Comment saved, but some mention emails were not sent. Check email settings and recipient preferences.");
      }
      toast.success(commentAttachment ? "Comment and attachment added successfully" : "Comment added successfully");
      setNewComment("");
      setSelectedMentions([]);
      setMentionQuery(null);
      setCommentAttachment(null);
      setUploadProgress(0);
      setSelectionProgress(0);
      fetchComments();
      fetchCommentCount();
    } catch (error) {
      console.error("Error adding comment:", error);
      toast.error(error.response?.data?.detail || "Failed to add comment");
    } finally {
      setSubmitting(false);
      setUploadProgress(0);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "Unknown";
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return "Unknown";
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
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

  const getPriorityStyles = (priority) => {
    const styles = {
      HIGH: { bg: "bg-yellow-100", text: "text-amber-700", dot: "bg-yellow-500", label: "HIGH" },
      CRITICAL: { bg: "bg-red-100", text: "text-red-700", dot: "bg-red-500", label: "CRITICAL" },
      MEDIUM: { bg: "bg-blue-100", text: "text-blue-700", dot: "bg-blue-500", label: "MEDIUM" },
      LOW: { bg: "bg-green-100", text: "text-green-700", dot: "bg-green-500", label: "LOW" }
    };
    return styles[priority?.toUpperCase()] || styles.MEDIUM;
  };

  const getTicketProgressStr = (t) => {
    if (!t) return "0%";

    if (typeof t.progress === "number" && !isNaN(t.progress)) {
      return `${Math.min(100, Math.max(0, Math.round(t.progress)))}%`;
    }

    const s = String(t.status || "").trim().toLowerCase().replace(/[\s_-]+/g, "");

    if (s === "pending") return "5%";
    if (["completed", "resolved", "done", "closed"].includes(s)) return "100%";
    if (["inprogress", "progress"].includes(s)) return "25%";

    return "0%";
  };

  const getStatusStyles = (status) => {
    const styles = {
      "Open": { bg: "bg-blue-100", text: "text-blue-600", dot: "bg-blue-500", label: "Open" },
      "Pending": { bg: "bg-blue-100", text: "text-blue-600", dot: "bg-blue-500", label: "Open" },
      "InProgress": { bg: "bg-yellow-100", text: "text-amber-700", dot: "bg-yellow-500", label: "In Progress" },
      "Completed": { bg: "bg-green-100", text: "text-green-600", dot: "bg-green-500", label: "Resolved" },
      "Resolved": { bg: "bg-green-100", text: "text-green-600", dot: "bg-green-500", label: "Resolved" }
    };
    return styles[status] || { bg: "bg-gray-100", text: "text-gray-600", dot: "bg-gray-500", label: status };
  };

  if (loading) {
    return (
      <div className="w-full min-h-screen bg-[#f5f7fb] dark:bg-[#101828] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-500 dark:text-gray-400">Loading ticket details...</p>
        </div>
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="w-full min-h-screen bg-[#f5f7fb] dark:bg-[#101828] flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
            <AlertCircle size={32} className="text-red-500" />
          </div>
          <p className="text-gray-500 dark:text-gray-400">Ticket not found</p>
          <button
            onClick={() => navigate("/my-tickets")}
            className="mt-4 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
          >
            Back to Tickets
          </button>
        </div>
      </div>
    );
  }

  const priorityStyle = getPriorityStyles(ticket.priority);
  const statusStyle = getStatusStyles(ticket.status);
  const uploadsBaseUrl = import.meta.env.VITE_API_URL || "http://localhost:8000";

  return (
    <div className="w-full min-h-screen min-w-0 overflow-x-hidden bg-[#f5f7fb] dark:bg-[#101828] px-3 sm:px-4 xl:px-6 2xl:px-12 py-3 font-inter dark:[&_svg]:text-[#99A1AF]">
      {/* HEADER */}
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-1 text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition"
        >
          <ArrowLeft size={16} />
          <span className="font-medium">My Tickets</span>
        </button>
        <span></span>
        {  /*<span className="text-gray-900 dark:text-white font-medium">
          {ticket.issue_title || "Ticket Details"}
        </span>*/}
      </div>

      <div className="flex flex-col xl:flex-row gap-6 w-full max-w-[1800px] 2xl:max-w-[2200px] mx-auto">
        {/* ================= LEFT ================= */}
        <div className="w-full xl:w-[68%] flex flex-col gap-6">
          {/* TOP CARD */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full min-w-0 bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700 rounded-[16px] p-4 sm:p-6 shadow-sm"
          >
            <div className="flex flex-wrap justify-between gap-3 md:flex-nowrap md:gap-0">
              <div>
                <div className="mb-3 flex flex-wrap items-center gap-2 md:flex-nowrap">
                  <span className={`flex items-center gap-1 text-[11px] px-3 py-1 rounded-full ${priorityStyle.bg} ${priorityStyle.text} border`}>
                    <span className={`w-2 h-2 ${priorityStyle.dot} rounded-full`}></span>
                    {priorityStyle.label}
                  </span>
                  <span className={`flex items-center gap-1 text-[11px] px-3 py-1 rounded-full ${statusStyle.bg} ${statusStyle.text}`}>
                    <span className={`w-2 h-2 ${statusStyle.dot} rounded-full`}></span>
                    {statusStyle.label}
                  </span>
                </div>
                <div className="flex items-start gap-3 min-w-0">
                  <h2 className="[overflow-wrap:anywhere] break-words whitespace-normal text-[22px] font-semibold text-gray-900 dark:text-white">
                    {ticket.issue_title || "Untitled Ticket"}
                  </h2>

                  <span className="shrink-0 text-sm text-gray-400 dark:text-gray-400 font-medium">
                    #{ticket.id}
                  </span>
                </div>

                <p className="text-sm text-gray-400 dark:text-gray-400 mt-1">
                  {ticket.department} • {ticket.project}
                </p>
              </div>
              <span className="text-sm text-gray-400 dark:text-gray-400"></span>
            </div>
          </motion.div>

          {/* DESCRIPTION */}
          <motion.div className="bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700 rounded-[16px] p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-3">
              <FileText size={16} />
              <h3 className="font-semibold text-gray-900 dark:text-white">Description</h3>
            </div>
            <p className="text-sm text-gray-600 dark:text-[#99A1AF] leading-relaxed [overflow-wrap:anywhere]">
              {ticket.description || "No description provided"}
            </p>
          </motion.div>

          {/* ATTACHMENTS */}
          {attachmentCount > 0 && (
            <motion.div className="bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700 rounded-[16px] p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-4">
                <h3 className="font-semibold flex items-center gap-2 text-gray-900 dark:text-white">
                  <Paperclip size={16} /> Attachments
                </h3>
                <span className="text-xs bg-gray-100 px-2 py-1 rounded-full text-gray-600 dark:text-gray-900 font-medium">
                  {attachmentCount}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 min-w-0">
                {attachments.map((filename) => (
                  <div key={filename} className="min-w-0 flex items-center gap-3 border border-gray-200 dark:border-gray-700 rounded-xl p-3">
                    <div className="w-9 h-9 shrink-0 flex items-center justify-center rounded-lg bg-red-50">
                      <img src={pdfIcon} className="w-5 h-5" alt="pdf" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        title={filename?.split('/').pop() || "attachment"}
                        className="truncate text-sm font-medium text-gray-900 dark:text-white"
                      >
                        {filename?.split('/').pop() || "attachment"}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
                        <a
                          href={filename?.startsWith("http")
                            ? filename
                            : `${uploadsBaseUrl}/ticket_uploads/${encodeURIComponent(filename)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          View
                        </a>
                        <button
                          onClick={async () => {
                            try {
                              const response = await api.get(`/tickets/${id}/download`, {
                                responseType: 'blob',
                                params: { filename }
                              });
                              const downloadName = filename?.split('/').pop() || 'download';
                              const blob = new Blob([response.data]);
                              const url = window.URL.createObjectURL(blob);
                              const link = document.createElement('a');
                              link.href = url;
                              link.download = downloadName;
                              document.body.appendChild(link);
                              link.click();
                              document.body.removeChild(link);
                              window.URL.revokeObjectURL(url);
                              toast.success('Attachment downloaded successfully');
                            } catch (error) {
                              console.error('Download failed:', error);
                              toast.error('Failed to download file');
                            }
                          }}
                          className="text-xs text-green-600 dark:text-green-400 hover:underline"
                        >
                          Download
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* COMMENTS */}
          <motion.div className="w-full min-w-0 bg-white dark:bg-[#101828] border border-gray-200 dark:border-gray-700 rounded-[16px] p-4 sm:p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <h3 className="font-semibold flex items-center gap-2 text-gray-900 dark:text-white">
                <MessageCircle size={16} /> Comments
              </h3>
              <span className="text-xs bg-gray-100 px-2 py-0.5 rounded-full">{commentCount}</span>
            </div>

            {comments.length === 0 ? (
              <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                No comments yet. Be the first to comment!
              </div>
            ) : (
              comments.map((comment, idx) => (
                <div key={comment.id || idx} className="flex items-start gap-2 sm:gap-3 mb-5 w-full min-w-0">
                  {/* ✅ Comment avatar with fallback */}
                  <div className="flex-shrink-0">
                    {comment.user_image ? (
                      <img
                        src={comment.user_image}
                        className="w-[45px] h-[45px] rounded-[14px] object-cover"
                        alt={comment.user_name || "User"}
                        onError={(e) => {
                          e.target.style.display = 'none';
                          const parent = e.target.parentElement;
                          const initials = getUserInitials(comment.user_name);
                          const fallbackDiv = document.createElement('div');
                          fallbackDiv.className = 'w-[45px] h-[45px] rounded-[14px] bg-gradient-to-r from-blue-500 to-indigo-500 flex items-center justify-center text-white font-semibold text-sm';
                          fallbackDiv.textContent = initials;
                          parent.appendChild(fallbackDiv);
                        }}
                      />
                    ) : (
                      <div className="w-[45px] h-[45px] rounded-[14px] bg-gradient-to-r from-blue-500 to-indigo-500 flex items-center justify-center text-white font-semibold text-sm">
                        {getUserInitials(comment.user_name)}
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2 min-w-0 mb-2">
                      <p className="text-sm font-semibold text-gray-900 dark:text-[#F3F4F6]">
                        {comment.user_name || "Unknown User"}
                      </p>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs text-gray-400 dark:text-gray-400">
                          {formatCommentTime(comment.created_at)}
                        </span>

                        <button
                          type="button"
                          title="Edit comment"
                          onClick={() => {
                            setEditingCommentId(comment.id);
                            setEditingCommentText(comment.comment || "");
                          }}
                          className="text-blue-600 hover:text-blue-800 dark:text-blue-400"
                        >
                          <Pencil size={15} />
                        </button>

                        <button
                          type="button"
                          title="Delete comment"
                          onClick={(e) => handleDeleteComment(comment.id, e)}
                          className="text-red-600 hover:text-red-800 dark:text-red-400"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                    {editingCommentId === comment.id ? (
                      <>
                        <textarea
                          value={editingCommentText}
                          onChange={(e) => setEditingCommentText(e.target.value)}
                          rows={3}
                          maxLength={5000}
                          className="w-full p-3 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#111827] text-gray-900 dark:text-white resize-none"
                        />

                        <div className="flex justify-end gap-2 mt-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCommentId(null);
                              setEditingCommentText("");
                            }}
                            className="px-3 py-1.5 text-xs rounded-lg border border-gray-300"
                          >
                            Cancel
                          </button>

                          <button
                            type="button"
                            onClick={() => handleEditComment(comment.id)}
                            className="px-3 py-1.5 text-xs rounded-lg bg-blue-600 text-white"
                          >
                            Save
                          </button>
                        </div>
                      </>
                    ) : (
                      <div
                        className="bg-gray-100 dark:bg-[#1F2937] text-gray-800 dark:text-[#99A1AF] p-4 rounded-xl text-sm mt-2 whitespace-pre-wrap break-words"
                        style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}
                      >
                        {comment.comment?.split(
                          /(@[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g
                        ).map((part, index) =>
                          part.startsWith("@") ? (
                            <span
                              key={index}
                              className="text-xs text-blue-600 break-all"
                            >
                              {part}
                            </span>
                          ) : (
                            part
                          )
                        )}
                      </div>
                    )}
                    {showDeleteConfirm && (
                      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
                        <div
                          ref={deleteModalRef}
                          role="dialog"
                          aria-modal="true"
                          className="w-[calc(100vw-2rem)] max-w-[380px] rounded-xl bg-white p-6 shadow-xl dark:bg-[#1F2937] sm:w-[380px]"
                        >
                          <h3 className="text-base font-semibold text-gray-900 dark:text-white">
                            Delete Comment
                          </h3>

                          <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
                            Are you sure you want to delete this comment?
                          </p>

                          <div className="flex justify-end gap-3 mt-5">
                            <button
                              type="button"
                              onClick={() => {
                                setShowDeleteConfirm(false);
                                setDeleteCommentId(null);
                              }}
                              className="px-4 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300"
                            >
                              Cancel
                            </button>

                            <button
                              type="button"
                              onClick={confirmDeleteComment}
                              className="px-4 py-2 text-sm rounded-lg bg-red-600 text-white hover:bg-red-700"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                    {comment.attachment && (
                      <a
                        href={`${uploadsBaseUrl}/ticket_uploads/${encodeURIComponent(comment.attachment)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex max-w-full items-start gap-1 text-xs text-blue-600 hover:underline"
                      >
                        <Paperclip size={13} className="mt-0.5 shrink-0" />
                        <span className="break-all [overflow-wrap:anywhere]">{comment.attachment}</span>
                      </a>
                    )}
                  </div>
                </div>
              ))
            )}

            {/* ADD COMMENT INPUT */}
            <div className="flex w-full min-w-0 flex-col items-start gap-3 mt-5 sm:flex-row sm:gap-4">
              {ticket?.created_by?.profile_picture ? (
                <img
                  src={`${uploadsBaseUrl}/profilepic_uploads/${ticket.created_by.profile_picture}`}
                  className="h-10 w-10 rounded-full object-cover sm:mt-1 sm:h-12 sm:w-12"
                  alt={ticket.created_by?.full_name || "User"}
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                    e.currentTarget.nextElementSibling.style.display = "flex";
                  }}
                />
              ) : (
                <div className="h-10 w-10 rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 flex items-center justify-center text-white font-semibold text-sm sm:mt-1 sm:h-12 sm:w-12">
                  {getUserInitials(
                    ticket?.created_by?.full_name || ticket?.created_by?.email
                  )}
                </div>
              )}

              {ticket?.created_by?.profile_picture && (
                <div
                  className="h-10 w-10 rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 items-center justify-center text-white font-semibold text-sm sm:mt-1 sm:h-12 sm:w-12"
                  style={{ display: "none" }}
                >
                  {getUserInitials(
                    ticket?.created_by?.full_name || ticket?.created_by?.email
                  )}
                </div>
              )}
              <div className="flex w-full min-w-0 flex-1 flex-col gap-3 sm:w-auto">
                <textarea
                  ref={commentInputRef}
                  onClick={(e) => updateMentionQuery(e.currentTarget)}
                  onKeyDown={(e) => { if (e.key === "Escape") setMentionQuery(null); }}
                  value={newComment}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value.length <= 5000) {
                      setNewComment(value);
                      updateMentionQuery(e.target);
                    }
                  }}
                  placeholder="Add a comment... Type @ to tag a user"
                  maxLength={5000}
                  className="w-full min-w-0 bg-[#F3F4F6] dark:bg-[#1F2937] text-gray-700 dark:text-white placeholder:text-gray-400 rounded-[20px] px-4 sm:px-6 py-4 sm:py-5 text-sm resize-none min-h-[110px] border border-gray-200 dark:border-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />

                {mentionQuery !== null && (
                  <div className="max-h-48 overflow-y-auto rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-2" aria-label="Users to mention">
                    {mentionOptions.map((user) => (
                      <button key={user.id} type="button" onClick={() => selectMention(user)}
                        className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-blue-50 dark:hover:bg-gray-700 dark:text-white">
                        <span className="font-medium">{user.full_name || user.email}</span>
                        <span className="block text-xs text-gray-500">{user.email} ? {user.role}</span>
                      </button>
                    ))}
                    {!mentionOptions.length && <p className="p-2 text-sm text-gray-500">{mentionError || "Searching users..."}</p>}
                  </div>
                )}
                {/* Character counter - Add this right after the textarea */}
                <div className="flex justify-end text-xs text-gray-400 mt-1">
                  <span>{newComment.length} / 5000 characters</span>
                  {newComment.length > 4000 && (
                    <span className="text-yellow-500 ml-2">⚠️ Approaching limit</span>
                  )}
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex flex-col gap-1">
                    <div className="flex min-w-0 items-center gap-2">
                      <button
                        type="button"
                        title="Attach file"
                        aria-label="Attach file"
                        disabled={submitting}
                        onClick={() => commentFileInputRef.current?.click()}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-blue-200 text-blue-600 hover:bg-blue-50 dark:hover:bg-gray-700"
                      >
                        <Plus size={20} />
                      </button>

                      <span
                        className="min-w-0 flex-1 truncate text-sm text-gray-500"
                        title={commentAttachment?.name}
                      >
                        {commentAttachment?.name || "Attach file"}
                      </span>

                      {commentAttachment && (
                        <button
                          type="button"
                          aria-label="Remove attachment"
                          disabled={submitting}
                          onClick={() => {
                            setCommentAttachment(null);
                            setSelectionProgress(0);
                          }}
                          className="shrink-0 text-gray-500"
                        >
                          <X size={16} />
                        </button>
                      )}

                      <input
                        type="file"
                        ref={commentFileInputRef}
                        className="hidden"
                        accept=".jpg,.jpeg,.png,.pdf,.mp4"
                        onChange={(e) => {
                          const file = e.target.files?.[0];

                          if (file?.size > 50 * 1024 * 1024) {
                            toast.error("Attachment must be 50MB or smaller");
                          } else if (file) {
                            setCommentAttachment(file);
                            setSelectionProgress(0);
                          }

                          e.target.value = "";
                        }}
                      />
                    </div>

                    {/* 🆕 File upload percentage bar — only visible while the attached file is uploading */}
                    {commentAttachment && (
                      <div className="mt-2 w-full">
                        <div className="flex justify-between text-xs text-gray-500 mb-1">
                          <span className="truncate max-w-[70%]">
                            {submitting
                              ? `Uploading ${commentAttachment.name}...`
                              : ``}
                          </span>
                          <span className="font-medium text-blue-600">
                            {submitting ? uploadProgress : selectionProgress}%
                          </span>
                        </div>
                        <div
                          role="progressbar"
                          aria-label={submitting
                            ? `Uploading ${commentAttachment.name}`
                            : `Simulated progress for ${commentAttachment.name}`}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={submitting ? uploadProgress : selectionProgress}
                          className="w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden"
                        >
                          <div
                            className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-300 ease-out"
                            style={{ width: `${submitting ? uploadProgress : selectionProgress}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <p className="text-xs text-gray-500 dark:text-gray-400 ml-1">
                      JPEG, PNG, PDF, and MP4 formats, up to 50 MB per file
                    </p>
                  </div>

                  <button
                    onClick={handleAddComment}
                    disabled={submitting || !newComment.trim()}
                    className="flex w-full items-center justify-center gap-2 bg-gradient-to-r from-blue-500 to-indigo-500 text-white px-6 py-3 rounded-full shadow-md hover:shadow-lg transition-all duration-300 disabled:opacity-50 sm:w-auto"
                  >
                    <Send size={18} strokeWidth={2.5} />
                    <span className="text-sm font-medium">Post Comment</span>
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* ================= RIGHT ================= */}
        <div className="w-full xl:w-[32%] flex flex-col gap-4">
          {/* STATUS & ACTIONS */}
          <motion.div className="bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700 rounded-[16px] p-5 shadow-sm">
            <h3 className="text-sm font-semibold mb-3 text-gray-900 dark:text-[#99A1AF]">STATUS & ACTIONS</h3>

            <div className="flex justify-between text-xs mb-2 text-gray-900 dark:text-[#F3F4F6]">
              <span>Progress</span>
              <span className="font-semibold">
                {getTicketProgressStr(ticket)}
              </span>
            </div>
            <div className="w-full h-2 bg-gray-100 dark:bg-gray-700 rounded-full mb-4">
              <div
                className="h-full bg-blue-500 rounded-full"
                style={{ width: getTicketProgressStr(ticket) }}
              ></div>
            </div>

            <div className="flex items-center justify-between px-4 py-3 rounded-[18px] bg-gray-100 dark:bg-[#EFF6FF] border border-gray-200 dark:border-[#BEDBFF]">
              <div className="flex items-center gap-2 text-blue-600 dark:text-blue-800 font-medium">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="16" x2="12" y2="12" />
                  <line x1="12" y1="8" x2="12.01" y2="8" />
                </svg>
                <span className="text-sm">{statusStyle.label}</span>
              </div>
              {/* <ChevronDown size={18} className="text-blue-600 dark:text-blue-800" /> */}
            </div>
          </motion.div>

          {/* TICKET DETAILS */}
          <motion.div className="bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700 rounded-[16px] p-5 shadow-sm text-sm">
            <h3 className="font-semibold mb-4 text-gray-900 dark:text-[#99A1AF]">TICKET DETAILS</h3>
            <div className="flex justify-between mb-3">
              <span className="text-gray-700 dark:text-[#99A1AF]">Created</span>
              <span className="text-gray-900 dark:text-white">{formatDate(ticket.created_at)}</span>
            </div>
            <div className="flex justify-between mb-3 items-center">
              <span className="text-gray-700 dark:text-[#99A1AF]">Priority</span>
              <span className={`flex items-center gap-2 ${priorityStyle.bg} ${priorityStyle.text} border px-3 py-1 rounded-full text-xs font-medium`}>
                <span className={`w-2 h-2 ${priorityStyle.dot} rounded-full`}></span>
                {priorityStyle.label}
              </span>
            </div>
            <div className="flex justify-between mb-3">
              <span className="text-gray-700 dark:text-[#99A1AF]">
                Department
              </span>

              <span className="text-gray-900 dark:text-white">
                {ticket.department}
              </span>
            </div>

            <div className="flex justify-between mb-3">
              <span className="text-gray-700 dark:text-[#99A1AF]">
                Project
              </span>

              <span className="text-gray-900 dark:text-white">
                {ticket.project}
              </span>
            </div>
            <div className="flex justify-between mb-3 items-center">
              <span className="text-gray-700 dark:text-[#99A1AF]">Comments</span>
              <span className="flex items-center gap-2 text-gray-700 dark:text-[#99A1AF]">
                <MessageCircle size={16} />
                {commentCount}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-700 dark:text-[#99A1AF]">Attachments</span>
              <span className="flex items-center gap-2 text-gray-700 dark:text-[#99A1AF]">
                <Paperclip size={16} />
                {attachmentCount}
              </span>
            </div>
          </motion.div>

          {/* ✅ ASSIGNED TO - Fixed with better fallback */}
          <motion.div className="bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700 rounded-[16px] p-5 shadow-sm">
            <h3 className="text-sm font-semibold mb-3 text-gray-700 dark:text-[#99A1AF]">ASSIGNED TO</h3>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="relative flex-shrink-0">
                  {ticket.assigned_engineer?.profile_picture ? (
                    <img
                      src={`${uploadsBaseUrl}/profilepic_uploads/${ticket.assigned_engineer.profile_picture}`}
                      className="w-10 h-10 rounded-full object-cover"
                      alt={ticket.assigned_engineer.full_name || "Engineer"}
                      onError={(e) => {
                        e.target.style.display = 'none';
                        const parent = e.target.parentElement;
                        const initials = getUserInitials(ticket.assigned_engineer?.full_name);
                        const fallbackDiv = document.createElement('div');
                        fallbackDiv.className = 'w-10 h-10 rounded-full bg-gradient-to-r from-green-400 to-green-600 flex items-center justify-center text-white font-semibold text-sm';
                        fallbackDiv.textContent = initials || 'U';
                        parent.appendChild(fallbackDiv);
                      }}
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-gradient-to-r from-green-400 to-green-600 flex items-center justify-center text-white font-semibold text-sm">
                      {ticket.assigned_engineer ? getUserInitials(ticket.assigned_engineer.full_name) : 'U'}
                    </div>
                  )}
                  {ticket.assigned_engineer && (
                    <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full"></span>
                  )}
                </div>
                <div>
                  {ticket.assigned_engineer ? (
                    <>
                      <p className="text-sm font-semibold text-gray-700 dark:text-white">
                        {ticket.assigned_engineer.full_name}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {ticket.assigned_engineer.role}
                      </p>
                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
                        {ticket.assigned_engineer.email}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-semibold text-gray-700 dark:text-white">Unassigned</p>
                      <p className="text-xs text-gray-400">Not assigned yet</p>
                    </>
                  )}
                </div>
              </div>
            </div>
          </motion.div>

          {/* ✅ REPORTED BY - Fixed with better fallback */}
          <motion.div className="bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-700 rounded-[16px] p-5 shadow-sm">
            <h3 className="text-sm font-semibold mb-3 text-gray-700 dark:text-[#99A1AF]">REPORTED BY</h3>
            <div className="flex items-center gap-3">
              {ticket.created_by?.profile_picture ? (
                <img
                  src={`${uploadsBaseUrl}/profilepic_uploads/${ticket.created_by.profile_picture}`}
                  className="w-10 h-10 rounded-full object-cover flex-shrink-0"
                  alt={ticket.created_by.full_name || "User"}
                  onError={(e) => {
                    e.target.style.display = 'none';
                    const parent = e.target.parentElement;
                    const initials = getUserInitials(ticket.created_by?.full_name);
                    const fallbackDiv = document.createElement('div');
                    fallbackDiv.className = 'w-10 h-10 rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 flex items-center justify-center text-white font-semibold text-sm flex-shrink-0';
                    fallbackDiv.textContent = initials || 'U';
                    parent.appendChild(fallbackDiv);
                  }}
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 flex items-center justify-center text-white font-semibold text-sm flex-shrink-0">
                  {getUserInitials(ticket.created_by?.full_name)}
                </div>
              )}
              <div>
                <p className="text-sm font-semibold text-gray-700 dark:text-white">
                  {ticket.created_by?.full_name || "Unknown User"}
                </p>
                <p className="text-xs text-gray-400 dark:text-gray-400">
                  {ticket.created_by?.role || "User"}
                </p>
                <p className="text-xs text-gray-400 dark:text-gray-400">
                  {formatDate(ticket.created_at)}
                </p>
              </div>
            </div>
          </motion.div>

          {/* TICKET STATuS */}
          <motion.div className="bg-gradient-to-r from-blue-500 to-indigo-500 text-white rounded-[16px] p-6">
            <h3 className="text-sm mb-4">TICKET STATUS</h3>
            <div className="grid grid-cols-2 gap-4 text-center">
              <div className="bg-white/10 rounded-xl p-4">
                <p className="text-xl font-semibold">{commentCount}</p>
                <p className="text-xs">Comments</p>
              </div>
              <div className="bg-white/10 rounded-xl p-4">
                <p className="text-xl font-semibold">{attachmentCount}</p>
                <p className="text-xs">Attachments</p>
              </div>
            </div>
            <div className="mt-6 text-center bg-white/10 p-4 rounded-xl">
              <p className="text-xl font-semibold">
                {getTicketProgressStr(ticket)}
              </p>
              <p className="text-xs">Completion</p>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
