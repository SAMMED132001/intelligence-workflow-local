import { motion, AnimatePresence } from "framer-motion";
import {
  User,
  Activity,
  Lock,
  Shield,
  Clock,
  CheckCircle,
  Camera,
  Upload,
  X,
  ChevronRight,
  RefreshCw,
  LogOut,
  Eye,
  EyeOff,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Edit2,
  Trash2, 
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import api from "../../utils/axiosConfig";
import { parseProjectDate } from "../../utils/projectDates";
import toast from "../../components/toast";

export default function AdminProfile() {
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    department: "",
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [popup, setPopup] = useState(null);
  const [activeTab, setActiveTab] = useState("profile");
  const [userData, setUserData] = useState(null);
  const [recentActivities, setRecentActivities] = useState([]);
  const [isLoadingActivities, setIsLoadingActivities] = useState(false);
  const [activityError, setActivityError] = useState("");
  const [stats, setStats] = useState({
    totalUsers: 0,
    ticketsResolved: 0,
    totalTickets: 0,
  });
  const [isUpdating, setIsUpdating] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [profileImage, setProfileImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [imageError, setImageError] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);
  const [showPasswordFields, setShowPasswordFields] = useState({
    currentPassword: false,
    newPassword: false,
    confirmPassword: false,
  });
  const [selectedImage, setSelectedImage] = useState(null);
  const [showEmailConfirm, setShowEmailConfirm] = useState(false);
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);

  // ✅ New state for 2FA
  const [twoFactorStatus, setTwoFactorStatus] = useState({
    enabled: false,
    setup_completed: false,
  });
  const [show2FASetup, setShow2FASetup] = useState(false);
  const [twoFactorSecret, setTwoFactorSecret] = useState("");
  const [twoFactorQRCode, setTwoFactorQRCode] = useState("");
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [twoFactorBackupCodes, setTwoFactorBackupCodes] = useState([]);
  const [is2FASetup, setIs2FASetup] = useState(false);
  const [isEnabling2FA, setIsEnabling2FA] = useState(false);
  const [isDisabling2FA, setIsDisabling2FA] = useState(false);
  const [showDisable2FAConfirm, setShowDisable2FAConfirm] = useState(false);

  // ✅ New state for sessions
  const [sessions, setSessions] = useState([]);
  const [loginHistory, setLoginHistory] = useState([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyPage, setHistoryPage] = useState(0);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [sessionTimeoutHours, setSessionTimeoutHours] = useState("8");

  // Get API base URL from environment
 const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

const getImageUrl = (filename) => {
  if (!filename) return null;

  // Already a full URL — return as-is
  if (/^https?:\/\//i.test(filename)) {
    return filename;
  }

  // Remove leading slash
  const cleanFilename = filename.replace(/^\/+/, "");

  // Already has folder prefix
  if (cleanFilename.startsWith("profilepic_uploads/")) {
    return `${API_BASE_URL}/${cleanFilename}`;
  }

  // Just a filename
  return `${API_BASE_URL}/profilepic_uploads/${cleanFilename}`;
};

  // Fetch admin profile on mount
  useEffect(() => {
    fetchAdminProfile(true);
    fetchAdminStats();
    fetchTwoFactorStatus();
    fetchSecuritySettings();
    fetchSessions();
    fetchLoginHistory();
  }, []);

  // Fetch fresh activity whenever the tab opens; keep it current while visible.
  useEffect(() => {
    if (activeTab !== "activity") return;

    let disposed = false;
    let requestId = 0;
    const controller = new AbortController();

    const loadActivities = async () => {
      const currentRequest = ++requestId;
      setIsLoadingActivities(true);
      try {
        const response = await api.get("/activities/recent", {
          signal: controller.signal,
          params: { limit: 100, _t: Date.now() },
        });
        const data = response.data;
        const items = Array.isArray(data) ? data : data?.data ?? data?.activities;
        if (!Array.isArray(items)) throw new Error("Invalid activity response");
        const activities = items
          .filter(item => item && (item.action_type || item.title))
          .map(item => {
            const value = item.created_at ?? item.time;
            const timestamp = parseProjectDate(value);
            const validTime = timestamp && !Number.isNaN(timestamp.getTime());
            return {
              id: item.id,
              title: String(item.action_type ?? item.title)
                .replace(/[_-]+/g, " ")
                .replace(/\b\w/g, character => character.toUpperCase()),
              desc: item.description ?? item.desc ?? "",
              timestamp: validTime ? timestamp.getTime() : 0,
              time: validTime ? timestamp.toLocaleString() : "Time unavailable",
              color: "from-indigo-500 to-purple-500",
            };
          })
          .sort((a, b) => b.timestamp - a.timestamp);
        if (!disposed && currentRequest === requestId) {
          setRecentActivities(activities);
          setActivityError("");
        }
      } catch (error) {
        if (!disposed && currentRequest === requestId) {
          console.error("Error fetching recent admin activity:", error);
          setActivityError("Unable to load recent activity. Please try again.");
        }
      } finally {
        if (!disposed && currentRequest === requestId) setIsLoadingActivities(false);
      }
    };

    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") loadActivities();
    };
    loadActivities();
    const timer = window.setInterval(refreshWhenVisible, 30000);
    window.addEventListener("focus", refreshWhenVisible);
    window.addEventListener("activity:refresh", loadActivities);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      disposed = true;
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshWhenVisible);
      window.removeEventListener("activity:refresh", loadActivities);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [activeTab]);

  // Cleanup object URLs to avoid memory leaks and prevent blinking
  useEffect(() => {
    return () => {
      if (imagePreview && imagePreview.startsWith("blob:")) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  // Fetch admin profile
  const fetchAdminProfile = async (isInitial = true) => {
    try {
      if (isInitial) setLoading(true);
      const response = await api.get("/admin/auth/me");
      const data = response.data;
      setUserData(data);
      setForm({
        ...form,
        full_name: data.full_name || "",
        email: data.email || "",
        department: data.department || "",
      });

      // Handle profile picture URL correctly
      if (data.profile_picture_url) {
        console.log("✅ Profile picture URL from backend:", data.profile_picture_url);
        // If the URL already has the correct format, use it
        if (data.profile_picture_url.includes('/api/') || data.profile_picture_url.startsWith('http://32.186.101.152/api/')) {
          setProfileImage(data.profile_picture_url);
          setImagePreview(data.profile_picture_url);
        } else {
          // Otherwise, construct the URL with /api prefix
          const imageUrl = getImageUrl(data.profile_picture_url);
          console.log("✅ Constructed image URL with /api:", imageUrl);
          setProfileImage(imageUrl);
          setImagePreview(imageUrl);
          setImageError(false);
        }
        
      } else if (data.profile_picture) {
        // If we have just the filename
        const imageUrl = getImageUrl(data.profile_picture);
        console.log("✅ Constructed image URL:", imageUrl);
        setProfileImage(imageUrl);
        setImagePreview(imageUrl);
        setImageError(false);
      } else {
        setProfileImage(null);
        setImagePreview(null);
        setImageError(false);
      }
    } catch (error) {
      console.error("Error fetching admin profile:", error);
      toast.error("Error", "Failed to load profile data");
    } finally {
      if (isInitial) setLoading(false);
    }
  };

  // Fetch admin stats
  const fetchAdminStats = async () => {
    try {
      const response = await api.get("/admin/dashboard/stats");
      const data = response.data;
      setStats({
        totalUsers: data.total_users || 0,
        totalTickets: data.total_tickets || 0,
        ticketsResolved: data.completed_tickets || 0,
      });
    } catch (error) {
      console.error("Error fetching stats:", error);
    }
  };

  // ✅ Fetch 2FA Status
  const fetchTwoFactorStatus = async () => {
    try {
      const response = await api.get("/admin/auth/2fa/status");
      setTwoFactorStatus(response.data);
    } catch (error) {
      console.error("Error fetching 2FA status:", error);
    }
  };

  // ✅ Fetch Security Settings (Session Timeout)
  const fetchSecuritySettings = async () => {
    try {
      const response = await api.get("/admin/settings/security");
      if (response.data && response.data.sessionTimeout) {
        setSessionTimeoutHours(String(response.data.sessionTimeout));
      }
    } catch (error) {
      console.error("Error fetching security settings:", error);
    }
  };

  // ✅ Setup 2FA
  const setupTwoFactor = async () => {
    setIs2FASetup(true);
    try {
      const response = await api.post("/admin/auth/2fa/setup");
      setTwoFactorSecret(response.data.secret);
      setTwoFactorQRCode(response.data.qr_code);
      setTwoFactorBackupCodes(response.data.backup_codes || []);
      setShow2FASetup(true);
      toast.success("Success", "Scan the QR code with Google Authenticator");
    } catch (error) {
      console.error("Error setting up 2FA:", error);
      toast.error("Error", "Failed to setup 2FA");
    } finally {
      setIs2FASetup(false);
    }
  };

  // ✅ Enable 2FA
  const enableTwoFactor = async () => {
    if (!twoFactorCode) {
      toast.error("Error", "Please enter the 6-digit code");
      return;
    }

    setIsEnabling2FA(true);
    try {
      await api.post("/admin/auth/2fa/enable", { code: twoFactorCode });
      toast.success("Success", "2FA enabled successfully");
      setShow2FASetup(false);
      setTwoFactorCode("");
      fetchTwoFactorStatus();
    } catch (error) {
      console.error("Error enabling 2FA:", error);
      toast.error("Error", error.response?.data?.detail || "Failed to enable 2FA");
    } finally {
      setIsEnabling2FA(false);
    }
  };

  // ✅ Disable 2FA
  const disableTwoFactor = () => {
    setShowDisable2FAConfirm(true);
  };

  const handleConfirmDisableTwoFactor = async () => {
    setIsDisabling2FA(true);
    try {
      await api.post("/admin/auth/2fa/disable");
      setTwoFactorStatus({ enabled: false, setup_completed: false });
      setShowDisable2FAConfirm(false);
      toast.success("Success", "2FA disabled successfully");
      fetchTwoFactorStatus();
    } catch (error) {
      console.error("Error disabling 2FA:", error);
      toast.error("Error", error?.response?.data?.detail || "Failed to disable 2FA");
    } finally {
      setIsDisabling2FA(false);
    }
  };

  // ✅ Fetch Sessions
  const fetchSessions = async () => {
    setIsLoadingSessions(true);
    try {
      const response = await api.get("/admin/auth/sessions");
      setSessions(response.data || []);
    } catch (error) {
      console.error("Error fetching sessions:", error);
    } finally {
      setIsLoadingSessions(false);
    }
  };

  // ✅ Fetch Login History
  const fetchLoginHistory = async (page = 0) => {
    setIsLoadingHistory(true);
    try {
      const response = await api.get(`/admin/auth/login-history?limit=10&offset=${page * 10}`);
      setLoginHistory(response.data.history || []);
      setHistoryTotal(response.data.total || 0);
      setHistoryPage(page);
    } catch (error) {
      console.error("Error fetching login history:", error);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  // ✅ Revoke Session
  const revokeSession = async (sessionId) => {
    if (!window.confirm("Are you sure you want to revoke this session?")) return;

    try {
      await api.delete(`/admin/auth/sessions/${sessionId}`);
      toast.success("Success", "Session revoked successfully");
      fetchSessions();
    } catch (error) {
      console.error("Error revoking session:", error);
      toast.error("Error", "Failed to revoke session");
    }
  };

  // ✅ Revoke All Sessions
  const revokeAllSessions = async () => {
    if (!window.confirm("Are you sure you want to revoke all other sessions?")) return;

    try {
      await api.post("/admin/auth/sessions/revoke-all");
      toast.success("Success", "All other sessions revoked");
      fetchSessions();
    } catch (error) {
      console.error("Error revoking all sessions:", error);
      toast.error("Error", "Failed to revoke sessions");
    }
  };

  // Handle image selection
  const handleImageSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Error", "Please select an image file");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Error", "Image size should be less than 5MB");
      return;
    }

    setSelectedImage(file);

    if (imagePreview && imagePreview.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreview);
    }
    const objectUrl = URL.createObjectURL(file);
    setImagePreview(objectUrl);
    setImageError(false);
  };

  // Upload profile image
  const uploadProfileImage = async (file) => {
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('profile_picture', file);

      const response = await api.post('/admin/auth/upload-profile-image', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      console.log("✅ Upload response:", response.data);

      if (response.data.profile_picture) {
        const filename = response.data.profile_picture;
        // Construct URL with /api prefix
        const imageUrl = getImageUrl(filename);

        console.log("✅ New image URL with /api:", imageUrl);

        setProfileImage(imageUrl);
        setImagePreview(imageUrl);
        setImageError(false);

        setUserData(prev => ({
          ...prev,
          profile_picture: filename
        }));

        window.dispatchEvent(new Event("profileUpdated"));
      }
    } catch (error) {
      console.error("❌ Error uploading image:", error);
      throw error;
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  // Remove profile image
  const removeProfileImage = async () => {
    try {
      await api.delete('/admin/auth/remove-profile-image');
      setProfileImage(null);
      setImagePreview(null);
      setImageError(false);
      setUserData(prev => ({
        ...prev,
        profile_picture: null
      }));
      window.dispatchEvent(new Event("profileUpdated"));
      toast.success("Success", "Profile picture removed");
      fetchAdminProfile(false);
    } catch (error) {
      console.error("Error removing image:", error);
      toast.error("Error", "Failed to remove profile picture");
    }
  };

  // Trigger file input
  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const validateEmail = (email) => {
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return regex.test(email);
  };

  const validatePassword = (password) => {
    return /^(?=.*[0-9])(?=.*[!@#$%^&*])[A-Za-z0-9!@#$%^&*]{8,}$/.test(password);
  };

  // Update profile
  const handleUpdateProfile = async () => {
    if (!form.full_name || !form.email) {
      toast.error("Error", "All fields are required");
      return;
    }

    if (form.full_name.trim().length > 25) {
      toast.error("Error", "Full Name must not exceed 25 characters");
      return;
    }

        if (!/^[a-zA-Z\s\-']+$/.test(form.full_name.trim())) {
      toast.error("Error", "Full Name should only contain letters, spaces, hyphens, and apostrophes");
      return;
    }

    // ✋ Confirm before changing email
        // ✋ If email changed, open the styled confirm modal instead of saving
    if (userData?.email && userData.email !== form.email) {
      setShowEmailConfirm(true);
      return;
    }

        // Otherwise save directly
    await saveProfile();
  };

  // Actual save function
  const saveProfile = async () => {
    console.log("🚀 saveProfile START");
    console.log("Sending:", { full_name: form.full_name, email: form.email });

    setIsUpdating(true);
    try {
      const response = await api.put("/admin/auth/profile", {
        full_name: form.full_name,
        email: form.email,
        department: form.department,
      });

      console.log("✅ Profile response:", response.status, response.data);

      if (selectedImage) {
        try {
          await uploadProfileImage(selectedImage);
          setSelectedImage(null);
        } catch (imgError) {
          console.error("Image upload failed:", imgError);
          toast.error("Warning", "Profile updated, but image upload failed.");
          fetchAdminProfile(false);
          return;
        }
      }

      if (userData?.email && userData.email !== form.email) {
        toast.success("Success", "Admin profile updated. Please log in with the new email.");
        setTimeout(() => {
          localStorage.removeItem("iwf_admin_access_token");
          localStorage.removeItem("iwf_admin_refresh_token");
          localStorage.removeItem("user");
          window.location.href = "/admin/login";
        }, 2000);
      } else {
        await fetchAdminProfile(false);
        window.dispatchEvent(new Event("profileUpdated"));
        toast.success("Success", "Admin profile updated successfully.");
      }
      
    } catch (error) {
      console.error("❌ PROFILE UPDATE ERROR:", error);
      console.error("Status:", error.response?.status);
      console.error("Response body:", error.response?.data);

      const detail =
        error.response?.data?.detail ||
        error.response?.data?.message ||
        JSON.stringify(error.response?.data) ||
        "Failed to update admin profile.";

      alert("❌ Update failed!\n\nStatus: " + (error.response?.status || "unknown") + "\n\nReason: " + detail);
      toast.error("Error", detail);
    } finally {
      setIsUpdating(false);
    }
  };

  // ✅ Change Password - Updated to use admin endpoint
  const handleChangePassword = async () => {
    if (!form.currentPassword || !form.newPassword || !form.confirmPassword) {
      toast.error("Error", "Please fill all fields");
      return;
    }

    if (!validatePassword(form.newPassword)) {
      toast.error("Error", "Password must be 8+ chars, include number & special character");
      return;
    }

    if (form.newPassword === form.currentPassword) {
      toast.error("Error", "New password must be different from the current password.");
      return;
    }

    if (form.newPassword !== form.confirmPassword) {
      toast.error("Error", "Passwords do not match");
      return;
    }

    setIsUpdatingPassword(true);
    try {
      // ✅ Use admin change password endpoint
      const response = await api.post("/admin/auth/change-password", {
        current_password: form.currentPassword,
        new_password: form.newPassword,
        confirm_password: form.confirmPassword,
      });

      toast.success("Success", "Password updated successfully 🔐");
      setForm({ ...form, currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (error) {
      console.error("Error changing password:", error);
      const detail = error.response?.data?.detail || "Failed to update password";
      toast.error("Error", detail);
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  // Format date
  const formatDate = (dateString) => {
    if (!dateString) return "Never";
    const date = new Date(dateString);
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatTimeAgo = (dateString) => {
    if (!dateString) return "Recently";
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  const tabClass = (tab) =>
    `flex items-center gap-2 px-4 h-10 rounded-xl transition-all duration-200
    ${activeTab === tab
      ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/20"
      : "bg-white dark:bg-[#111827] border border-gray-200 dark:border-slate-800 text-gray-700 dark:text-gray-200 hover:bg-gradient-to-r hover:from-blue-500 hover:to-indigo-600 hover:text-white hover:shadow-[0_0_20px_rgba(59,130,246,0.5)] hover:scale-[1.03]"
    }`;

  if (loading) {
    return (
      <div className="w-full flex justify-center items-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-500 dark:text-gray-400 font-medium">Loading admin profile...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <style>{`
        .admin-profile { scroll-behavior: smooth; }
        .admin-profile, .admin-profile * { scrollbar-width: none; -ms-overflow-style: none; }
        .admin-profile::-webkit-scrollbar, .admin-profile *::-webkit-scrollbar { width: 0; height: 0; display: none; }
      `}</style>
      <div className="admin-profile w-full space-y-5 sm:space-y-6 min-w-0">

      {/* ================= HEADER ================= */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-2"
      >
        <div className="flex items-center gap-3">
          <User size={24} strokeWidth={2.2} className="text-indigo-500 dark:text-indigo-400" />
          <h2 className="font-bold text-[28px] sm:text-[32px] leading-tight tracking-tight text-gray-900 dark:text-slate-50">
            Admin Profile
          </h2>
        </div>
        <p className="text-sm leading-5 text-gray-500 dark:text-slate-400">
          Manage your administrator account, security settings and activity
        </p>
      </motion.div>

      {/* ================= PROFILE CARD ================= */}
<motion.div
  initial={{ opacity: 0, y: 20 }}
  animate={{ opacity: 1, y: 0 }}
  className="bg-white dark:bg-[#0F172A] rounded-2xl p-5 sm:p-6 flex flex-col xl:flex-row xl:items-center justify-between gap-5
    border border-gray-200 dark:border-slate-800
    shadow-[0_10px_30px_rgba(0,0,0,0.08)] dark:shadow-[0_10px_30px_rgba(0,0,0,0.5)]"
>
  {/* LEFT - Profile Image */}
  <div className="flex min-w-0 gap-4 items-center">
    <div className="relative group shrink-0">
      {imagePreview && !imageError ? (
        <img
          src={imagePreview}
          className="w-[88px] h-[88px] sm:w-[96px] sm:h-[96px] rounded-full object-cover border-2 border-gray-200 dark:border-slate-700"
          alt="Profile"
          onError={() => setImageError(true)}
        />
      ) : (
        /* Blue circle with user's initial */
        <div className="w-[88px] h-[88px] sm:w-[96px] sm:h-[96px] rounded-full bg-blue-600 text-white flex items-center justify-center text-4xl font-semibold border-2 border-gray-200 dark:border-slate-700">
          {(userData?.full_name || "A").charAt(0).toUpperCase()}
        </div>
      )}

      <span className="absolute bottom-1 right-1 w-4 h-4 bg-green-500 border-2 border-white rounded-full"></span>

      <div
        onClick={triggerFileInput}
        className="absolute inset-0 bg-black/50 rounded-full opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer"
      >
        <Camera size={28} className="text-white" />
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageSelect}
        className="hidden"
      />

      {isUploading && (
        <div className="absolute inset-0 bg-black/70 rounded-full flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-white"></div>
        </div>
      )}
    </div>

    <div className="min-w-0 flex-1">
      <h2 className="text-xl sm:text-2xl font-semibold text-gray-900 dark:text-slate-50">
        {userData?.full_name || "Admin"}
      </h2>
      <p className="text-indigo-600 dark:text-indigo-400 text-sm whitespace-normal [overflow-wrap:anywhere]">
        {userData?.email || "admin@system.com"}
      </p>
      <div className="flex gap-2 mt-3 flex-wrap">
        <span className="px-3 py-1 text-sm rounded-full bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 text-white capitalize">
          {userData?.role || "Admin"}
        </span>
        <span className="px-3 py-1 text-sm rounded-full bg-green-50 dark:bg-green-500/10 text-green-700 dark:text-green-400 flex items-center gap-1">
          <span className="w-2 h-2 bg-green-500 rounded-full"></span>
          Online
        </span>
      </div>

      <button
        onClick={triggerFileInput}
        disabled={isUploading || isUpdating}
        className="mt-2 text-xs text-blue-500 hover:text-blue-600 flex items-center gap-1 disabled:opacity-50"
      >
        {isUploading ? (
          <>
            <div className="w-3 h-3 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
            Uploading profile image...
          </>
        ) : (
          <>
            <Upload size={14} />
            Change Profile Picture
          </>
        )}
      </button>

      {imagePreview && (
        <button
          onClick={() => setShowRemoveConfirm(true)}
          className="mt-1 text-xs text-red-500 hover:text-red-600 flex items-center gap-1"
        >
          <X size={14} />
          Remove Picture
        </button>
      )}
    </div>
  </div>

  {/* RIGHT STATS */}
  <div className="flex gap-4 flex-wrap">
    {[
      { value: stats.totalUsers, label: "Total Users" },
      { value: stats.ticketsResolved, label: "Tickets Resolved" },
      { value: stats.totalTickets, label: "Total Tickets" },
    ].map((item, i) => (
      <div
        key={i}
        className="bg-gray-50 dark:bg-[#111827] 
          border border-gray-200 dark:border-slate-800 
          rounded-2xl px-5 py-3.5 text-center min-w-[120px]"
      >
        <p className="text-xl font-semibold text-gray-900 dark:text-slate-50">
          {item.value}
        </p>
        <p className="text-xs text-gray-500 dark:text-slate-400 mt-1">
          {item.label}
        </p>
      </div>
    ))}
  </div>
</motion.div>
      

      {/* ================= TABS ================= */}
      <div className="flex gap-3 flex-wrap">
        <button onClick={() => setActiveTab("profile")} className={tabClass("profile")}>
          <User size={16} />
          Profile Overview
        </button>
        <button onClick={() => setActiveTab("security")} className={tabClass("security")}>
          <Lock size={16} />
          Security
        </button>
        <button onClick={() => setActiveTab("activity")} className={tabClass("activity")}>
          <Activity size={16} />
          Recent Activity
        </button>
      </div>

      {/* ================= PROFILE TAB ================= */}
      {activeTab === "profile" && (
        <div className="grid w-full grid-cols-1 lg:grid-cols-3 gap-5">
          {/* LEFT - PERSONAL INFO */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="lg:col-span-2 bg-white dark:bg-[#0F172A] rounded-2xl p-5 sm:p-6
              border border-gray-200 dark:border-slate-800
              shadow-[0_10px_30px_rgba(0,0,0,0.08)] dark:shadow-[0_10px_30px_rgba(0,0,0,0.5)]"
          >
            <div className="flex items-center gap-2">
              <User size={18} className="text-indigo-500 dark:text-indigo-400" />
              <h3 className="font-semibold text-lg dark:text-white">
                Personal Information
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-5">
              <div>
                <label className="text-sm font-medium text-gray-600 dark:text-slate-400">Full Name</label>
                <input
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="w-full mt-1 p-3 rounded-xl border border-gray-200 dark:border-slate-800 
                    bg-gray-50 dark:bg-[#111827] text-gray-900 dark:text-slate-100 
                    focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none transition"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-gray-600 dark:text-slate-400">Email Address</label>
                <input
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full mt-1 p-3 rounded-xl border border-gray-200 dark:border-slate-800 
                    bg-gray-50 dark:bg-[#111827] text-gray-900 dark:text-slate-100 
                    focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none transition"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-gray-600 dark:text-slate-400">Role</label>
                <input
                  value={userData?.role || "Admin"}
                  className="w-full mt-1 p-3 rounded-xl border border-gray-200 dark:border-slate-800 
                    bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-400 cursor-not-allowed"
                  disabled
                />
              </div>

              <div>
                <label className="text-sm font-medium text-gray-600 dark:text-slate-400">Department</label>
                <input
                  value={form.department}
                  placeholder="Not specified"
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  className="w-full mt-1 p-3 rounded-xl border border-gray-200 dark:border-slate-800 
                    bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-400 cursor-pointer"
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-sm font-medium text-gray-600 dark:text-slate-400">Last Login</label>
                <input
                  value={formatDate(userData?.last_login_at)}
                  className="w-full mt-1 p-3 rounded-xl border border-gray-200 dark:border-slate-800 
                    bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-400 cursor-not-allowed"
                  disabled
                />
              </div>
            </div>

            <div className="flex justify-end mt-5">
              <button
                onClick={handleUpdateProfile}
                disabled={isUpdating}
                className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 text-white shadow-md hover:opacity-95 transition disabled:opacity-50 flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                {isUpdating && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>}
                {isUpdating ? "Updating admin profile..." : "Save Changes"}
              </button>
            </div>
          </motion.div>

          {/* RIGHT - SECURITY STATUS */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white dark:bg-[#0F172A] 
              border border-gray-200 dark:border-slate-800 
              rounded-2xl p-5 sm:p-6 space-y-2.5.5 
              h-fit self-start"
          >
            <div className="flex items-center gap-2 text-indigo-500 dark:text-indigo-400">
              <Shield size={18} />
              <h3 className="font-semibold dark:text-white">
                Security Status
              </h3>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500 dark:text-slate-400">Two-Factor Auth</span>
                <span className={`font-medium ${twoFactorStatus.enabled ? "text-green-500" : "text-red-500"}`}>
                  {twoFactorStatus.enabled ? "Enabled" : "Disabled"}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-gray-500 dark:text-slate-400">Last Login</span>
                <span className="text-green-500">
                  {formatDate(userData?.last_login_at)}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-gray-500 dark:text-slate-400">Session Timeout</span>
                <span className="text-green-500">{sessionTimeoutHours} {sessionTimeoutHours === "1" ? "Hour" : "Hours"}</span>
              </div>

              <div className="flex justify-between">
                <span className="text-gray-500 dark:text-slate-400">Account Status</span>
                <span className="text-green-500 font-medium flex items-center gap-1">
                  <CheckCircle size={14} /> Active
                </span>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* ================= SECURITY TAB ================= */}
      {activeTab === "security" && (
        <div className="grid w-full grid-cols-1 lg:grid-cols-3 gap-5">
          {/* LEFT SECTION */}
          <div className="lg:col-span-2 flex flex-col gap-5">
            {/* CHANGE PASSWORD */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white dark:bg-[#0F172A] border rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm
                border-gray-200 dark:border-white/10"
            >
              <div className="flex items-center gap-3">
                <Lock size={20} className="text-indigo-500 dark:text-indigo-400" />
                <h3 className="font-semibold text-[18px] text-gray-900 dark:text-white">
                  Change Password
                </h3>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-600 dark:text-slate-400">Current Password</label>
                <div className="relative mt-1">
                  <input
                    type={showPasswordFields.currentPassword ? "text" : "password"}
                    placeholder="Enter current password"
                    value={form.currentPassword}
                    onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
                    className="w-full p-3 pr-10 rounded-xl border border-gray-200 dark:border-slate-800 
                      bg-gray-50 dark:bg-[#111827] text-gray-900 dark:text-slate-100 
                      placeholder:text-gray-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasswordFields((prev) => ({ ...prev, currentPassword: !prev.currentPassword }))}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-slate-300 transition"
                    tabIndex={-1}
                    aria-label={showPasswordFields.currentPassword ? "Hide current password" : "Show current password"}
                  >
                    {showPasswordFields.currentPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-600 dark:text-slate-400">New Password</label>
                <div className="relative mt-1">
                  <input
                    type={showPasswordFields.newPassword ? "text" : "password"}
                    placeholder="Enter new password"
                    value={form.newPassword}
                    onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
                    className="w-full p-3 pr-10 rounded-xl border border-gray-200 dark:border-slate-800 
                      bg-gray-50 dark:bg-[#111827] text-gray-900 dark:text-slate-100 
                      placeholder:text-gray-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasswordFields((prev) => ({ ...prev, newPassword: !prev.newPassword }))}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-slate-300 transition"
                    tabIndex={-1}
                    aria-label={showPasswordFields.newPassword ? "Hide new password" : "Show new password"}
                  >
                    {showPasswordFields.newPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-600 dark:text-slate-400">Confirm New Password</label>
                <div className="relative mt-1">
                  <input
                    type={showPasswordFields.confirmPassword ? "text" : "password"}
                    placeholder="Confirm new password"
                    value={form.confirmPassword}
                    onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                    className="w-full p-3 pr-10 rounded-xl border border-gray-200 dark:border-slate-800 
                      bg-gray-50 dark:bg-[#111827] text-gray-900 dark:text-slate-100 
                      placeholder:text-gray-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasswordFields((prev) => ({ ...prev, confirmPassword: !prev.confirmPassword }))}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-slate-300 transition"
                    tabIndex={-1}
                    aria-label={showPasswordFields.confirmPassword ? "Hide confirm password" : "Show confirm password"}
                  >
                    {showPasswordFields.confirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  onClick={handleChangePassword}
                  disabled={isUpdatingPassword}
                  className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 text-white shadow-md hover:opacity-95 transition disabled:opacity-50 flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  {isUpdatingPassword && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>}
                  {isUpdatingPassword ? "Changing password..." : "Update Password"}
                </button>
              </div>
            </motion.div>

            {/* 2FA SECTION */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white dark:bg-[#0F172A] border rounded-2xl p-5 sm:p-6 space-y-2.5.5 shadow-sm
                border-gray-200 dark:border-white/10"
            >
              <div className="flex items-center gap-2 text-indigo-500 dark:text-indigo-400">
                <Shield size={20} />
                <h3 className="font-semibold text-lg dark:text-white">
                  Two-Factor Authentication
                </h3>
              </div>

              <div className={`flex justify-between items-center rounded-xl p-4 ${twoFactorStatus.enabled
                  ? "bg-green-50 dark:bg-green-500/10 border border-green-200 dark:border-green-500/20"
                  : "bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-slate-700"
                }`}>
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 flex items-center justify-center rounded-lg ${twoFactorStatus.enabled
                      ? "bg-green-50 dark:bg-green-500/10 text-green-700 dark:text-green-400"
                      : "bg-gray-200 dark:bg-slate-800 text-gray-500 dark:text-slate-400"
                    }`}>
                    <CheckCircle size={20} />
                  </div>
                  <div>
                    <p className={`font-medium ${twoFactorStatus.enabled ? "text-green-700 dark:text-green-400" : "text-gray-600 dark:text-gray-400"}`}>
                      {twoFactorStatus.enabled ? "2FA is Enabled" : "2FA is Disabled"}
                    </p>
                    <p className="text-sm font-medium text-gray-600 dark:text-slate-400">
                      {twoFactorStatus.enabled
                        ? "Your account is protected with two-factor authentication"
                        : "Enable 2FA for extra security"}
                    </p>
                  </div>
                </div>

                {twoFactorStatus.enabled ? (
                  <button
                    onClick={disableTwoFactor}
                    disabled={isDisabling2FA}
                    className="px-4 py-2 rounded-lg border border-red-300 text-red-500 hover:bg-red-50 transition flex items-center gap-2 disabled:opacity-50"
                  >
                    {isDisabling2FA && <div className="w-3 h-3 border-2 border-red-500 border-t-transparent rounded-full animate-spin"></div>}
                    {isDisabling2FA ? "Disabling..." : "Disable"}
                  </button>
                ) : (
                  <button
                    onClick={setupTwoFactor}
                    disabled={is2FASetup}
                    className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 text-white hover:opacity-90 transition disabled:opacity-50 flex items-center gap-2"
                  >
                    {is2FASetup && <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div>}
                    {is2FASetup ? "Setting up 2FA..." : "Setup 2FA"}
                  </button>
                )}
              </div>

              {/* 2FA Setup Modal */}
              {show2FASetup && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
                  <div className="bg-white dark:bg-[#0F172A] rounded-2xl p-5 sm:p-6 max-w-md w-full mx-4 max-h-[90vh] overflow-y-auto overscroll-contain border border-gray-200 dark:border-slate-700 shadow-2xl">
                    <h3 className="text-xl font-bold dark:text-white mb-4 text-center">
                      Setup Two-Factor Authentication
                    </h3>

                    <div className="space-y-2.5.5">
                      {/* Step 1 */}
                      <div>
                        <p className="text-sm font-medium text-gray-600 dark:text-slate-400">
                          Step 1: Scan QR Code
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">
                          Open Google Authenticator and scan this QR code
                        </p>
                        {twoFactorQRCode && (
                          <div className="flex justify-center">
                            <img src={twoFactorQRCode} alt="QR Code" className="w-40 h-40" />
                          </div>
                        )}
                      </div>

                      {/* Step 2 */}
                      <div>
                        <p className="text-sm font-medium text-gray-600 dark:text-slate-400">
                          Step 2: Enter Verification Code
                        </p>
                        <input
                          type="text"
                          placeholder="Enter 6-digit code"
                          value={twoFactorCode}
                          onChange={(e) => setTwoFactorCode(e.target.value)}
                          maxLength={6}
                          className="w-full mt-1 p-3 rounded-xl border border-gray-200 dark:border-slate-700 
                              bg-gray-50 dark:bg-[#111827] text-gray-900 dark:text-slate-100 text-center text-xl
                              focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none transition"
                        />
                      </div>

                      {/* Backup Codes */}
                      {twoFactorBackupCodes.length > 0 && (
                        <div>
                          <p className="text-sm font-medium text-gray-600 dark:text-slate-400">
                            Step 3: Save Backup Codes
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">
                            Store these codes in a safe place
                          </p>
                          <div className="bg-gray-100 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 p-3 rounded-xl grid grid-cols-2 gap-1">
                            {twoFactorBackupCodes.map((code, idx) => (
                              <code key={idx} className="text-xs font-mono text-gray-700 dark:text-gray-300">
                                {code}
                              </code>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Buttons */}
                      <div className="flex gap-3 mt-4 pt-4 border-t border-gray-200 dark:border-slate-700">
                        <button
                          onClick={() => setShow2FASetup(false)}
                          className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 
                              text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#1F2937] transition"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={enableTwoFactor}
                          disabled={!twoFactorCode || isEnabling2FA}
                          className="flex-1 flex justify-center items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 
                              text-white hover:opacity-90 transition disabled:opacity-50"
                        >
                          {isEnabling2FA && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>}
                          {isEnabling2FA ? "Enabling 2FA..." : "Enable 2FA"}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          </div>

          {/* RIGHT - ACTIVE SESSIONS */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white dark:bg-[#0F172A] border rounded-2xl p-5 sm:p-6 space-y-2.5.5 shadow-sm 
              border-gray-200 dark:border-white/10 h-fit self-start"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-lg dark:text-white">
                Active Sessions
              </h3>
              <div className="flex gap-2">
                <button
                  onClick={fetchSessions}
                  className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-[#1F2937] transition"
                  title="Refresh sessions"
                >
                  <RefreshCw size={16} className="text-gray-500 dark:text-slate-400" />
                </button>
                <button
                  onClick={revokeAllSessions}
                  className="text-xs text-red-500 hover:underline"
                >
                  Revoke All
                </button>
              </div>
            </div>

            {isLoadingSessions ? (
              <div className="flex justify-center py-4">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500"></div>
              </div>
            ) : sessions.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-4">No active sessions</p>
            ) : (
              <div className="space-y-2.5 max-h-[360px] overflow-y-auto overscroll-contain pr-1">
                {sessions.map((session) => (
                  <div
                    key={session.id}
                    className={`flex items-start justify-between p-3 rounded-xl 
                      ${session.current
                        ? "bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/20"
                        : "bg-gray-50 dark:bg-[#111827] border border-gray-200 dark:border-slate-700"
                      }`}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm text-gray-900 dark:text-white truncate">
                        {session.browser || "Unknown Browser"}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-slate-400">{session.device || "Unknown Device"} • {session.os || "Unknown OS"}</p>
                      <p className="text-xs text-gray-500 dark:text-slate-500">IP: {session.ip || "Unknown"}</p>
                      <p className="text-xs text-gray-500 dark:text-slate-500">{formatTimeAgo(session.login_time)}</p>
                    </div>
                    <div className="flex items-center gap-2 ml-2">
                      {session.current && (
                        <span className="text-xs text-green-500 font-medium whitespace-nowrap">Current</span>
                      )}
                      {!session.current && (
                        <button
                          onClick={() => revokeSession(session.id)}
                          className="text-red-500 hover:text-red-700 text-xs whitespace-nowrap"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        </div>
      )}

     {/* ================= ACTIVITY TAB ================= */}
{activeTab === "activity" && (
  <div
    className="
      w-full
      grid
      grid-cols-1
      lg:grid-cols-[minmax(0,1.35fr)_minmax(380px,0.95fr)]
      gap-5
      items-stretch
    "
  >
    {/* ================= RECENT ADMIN ACTIVITY ================= */}
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="
        w-full
        min-w-0
        h-[620px]
        flex
        flex-col
        bg-white
        dark:bg-[#0F172A]
        border
        border-gray-200
        dark:border-slate-700
        rounded-2xl
        shadow-sm
        overflow-hidden
      "
    >
      {/* Recent Activity Header */}
      <div
        className="
          flex
          items-center
          gap-3
          px-6
          py-5
          shrink-0
          border-b
          border-gray-200
          dark:border-slate-700
        "
      >
        <Activity
          size={21}
          strokeWidth={2.2}
          className="
            shrink-0
            text-indigo-600
            dark:text-indigo-400
          "
        />

        <h3
          className="
            text-lg
            font-semibold
            leading-6
            text-gray-900
            dark:text-white
          "
        >
          Recent Admin Activity
        </h3>
      </div>

      {/* Recent Activity List */}
      <div
        className="
          flex-1
          min-h-0
          px-5
          py-3
          overflow-y-auto
          scroll-smooth
          overscroll-contain
          [scrollbar-width:none]
          [-ms-overflow-style:none]
          [&::-webkit-scrollbar]:hidden
        "
      >
        {activityError && (
          <p role="alert" className="py-4 text-sm text-red-600 dark:text-red-400">
            {activityError}
          </p>
        )}
        {isLoadingActivities && recentActivities.length === 0 && (
          <p role="status" className="py-4 text-sm text-gray-500 dark:text-slate-400">
            Loading recent activity...
          </p>
        )}
        {!isLoadingActivities && !activityError && recentActivities.length === 0 && (
          <p className="py-4 text-sm text-gray-500 dark:text-slate-400">
            No recent activity found.
          </p>
        )}
        {recentActivities.map((item, i) => (
          <motion.div
            key={item.id ?? `${item.title}-${item.timestamp}-${i}`}
            initial={{ opacity: 0, x: -15 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{
              duration: 0.3,
              delay: i * 0.05,
            }}
            className="
              flex
              items-start
              gap-4
              w-full
              py-4
              border-b
              border-gray-100
              dark:border-slate-800
              last:border-b-0
            "
          >
            {/* Activity Icon */}
            <div
              className={`
                w-11
                h-11
                min-w-[44px]
                shrink-0
                flex
                items-center
                justify-center
                rounded-xl
                text-white
                bg-gradient-to-r
                ${item.color}
              `}
            >
              <Activity
                size={18}
                strokeWidth={2}
              />
            </div>

            {/* Activity Content */}
            <div
              className="
                flex-1
                min-w-0
                pt-0.5
              "
            >
              <p
                className="
                  text-[15px]
                  font-semibold
                  leading-5
                  text-gray-900
                  dark:text-white
                "
              >
                {item.title}
              </p>

              <p
                className="
                  mt-1
                  text-sm
                  leading-5
                  text-gray-600
                  dark:text-slate-400
                "
              >
                {item.desc}
              </p>

              <div
                className="
                  flex
                  items-center
                  gap-1.5
                  mt-2
                  text-xs
                  leading-4
                  text-gray-500
                  dark:text-slate-500
                "
              >
                <Clock
                  size={13}
                  strokeWidth={2}
                  className="shrink-0"
                />

                <span>{item.time}</span>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </motion.div>

    {/* ================= LOGIN HISTORY ================= */}
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="
        w-full
        min-w-0
        h-[620px]
        flex
        flex-col
        bg-white
        dark:bg-[#0F172A]
        border
        border-gray-200
        dark:border-slate-700
        rounded-2xl
        shadow-sm
        overflow-hidden
      "
    >
      {/* Login History Header */}
      <div
        className="
          flex
          items-center
          justify-between
          px-6
          py-5
          shrink-0
          border-b
          border-gray-200
          dark:border-slate-700
        "
      >
        <div
          className="
            flex
            items-center
            gap-3
            min-w-0
          "
        >
          <Clock
            size={21}
            strokeWidth={2.2}
            className="
              shrink-0
              text-indigo-600
              dark:text-indigo-400
            "
          />

          <h3
            className="
              text-lg
              font-semibold
              leading-6
              text-gray-900
              dark:text-white
            "
          >
            Login History
          </h3>
        </div>

        {/* Refresh Button */}
        <button
          onClick={() => fetchLoginHistory(historyPage)}
          className="
            shrink-0
            p-1.5
            rounded-lg
            text-gray-500
            dark:text-slate-400
            hover:text-indigo-600
            dark:hover:text-indigo-400
            hover:bg-gray-100
            dark:hover:bg-[#1F2937]
            transition-all
            duration-200
          "
          title="Refresh login history"
        >
          <RefreshCw
            size={16}
            strokeWidth={2}
          />
        </button>
      </div>

      {/* Login History Body */}
      <div
        className="
          flex-1
          min-h-0
          px-5
          py-3
        "
      >
        {isLoadingHistory ? (
          <div
            className="
              flex
              h-full
              items-center
              justify-center
            "
          >
            <div
              className="
                animate-spin
                rounded-full
                h-8
                w-8
                border-b-2
                border-indigo-500
              "
            />
          </div>
        ) : loginHistory.length === 0 ? (
          <div
            className="
              flex
              h-full
              items-center
              justify-center
            "
          >
            <p
              className="
                text-sm
                text-gray-500
                dark:text-slate-400
              "
            >
              No login history
            </p>
          </div>
        ) : (
          <div
            className="
              h-full
              space-y-2.5
              overflow-y-auto
              overscroll-contain
              scroll-smooth
              pr-1
              [scrollbar-width:none]
              [-ms-overflow-style:none]
              [&::-webkit-scrollbar]:hidden
            "
          >
            {loginHistory.map((entry) => (
              <div
                key={entry.id}
                className="
                  flex
                  items-start
                  justify-between
                  gap-4
                  w-full
                  p-3
                  rounded-xl
                  bg-gray-50
                  dark:bg-[#111827]
                  border
                  border-gray-200
                  dark:border-slate-700
                "
              >
                {/* Device Information */}
                <div
                  className="
                    flex-1
                    min-w-0
                  "
                >
                  <p
                    className="
                      text-sm
                      font-medium
                      leading-5
                      text-gray-900
                      dark:text-white
                    "
                  >
                    {entry.browser || "Unknown Browser"} •{" "}
                    {entry.device_type || "Unknown Device"}
                  </p>

                  <p
                    className="
                      mt-0.5
                      text-xs
                      leading-4
                      text-gray-500
                      dark:text-slate-400
                    "
                  >
                    {entry.operating_system || "Unknown OS"}
                  </p>

                  <p
                    className="
                      mt-0.5
                      text-xs
                      leading-4
                      text-gray-500
                      dark:text-slate-500
                    "
                  >
                    IP: {entry.ip_address || "Unknown"}
                  </p>
                </div>

                {/* Date + Status */}
                <div
                  className="
                    shrink-0
                    text-right
                    ml-2
                  "
                >
                  <p
                    className="
                      text-xs
                      leading-4
                      text-gray-500
                      dark:text-slate-500
                      whitespace-nowrap
                    "
                  >
                    {formatDate(entry.login_time)}
                  </p>

                  <span
                    className={`
                      inline-block
                      mt-1
                      text-xs
                      font-medium
                      ${
                        entry.login_status === "success"
                          ? "text-green-500"
                          : "text-red-500"
                      }
                    `}
                  >
                    {entry.login_status || "Success"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  </div>
)}
      
      {/* ================= 2FA DISABLE CONFIRMATION MODAL ================= */}
      <AnimatePresence>
        {showDisable2FAConfirm && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/40 backdrop-blur-[2px] z-[100]"
              onClick={() => {
                if (!isDisabling2FA) setShowDisable2FAConfirm(false);
              }}
            />

            {/* Modal */}
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 20 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="fixed inset-0 flex items-center justify-center z-[101] p-4"
            >
              <div className="w-full max-w-[440px] rounded-2xl bg-white dark:bg-[#0F172A] 
                border border-gray-200 dark:border-slate-700 
                shadow-[0_20px_60px_rgba(0,0,0,0.25)] p-6">

                {/* Shield Icon Circle */}
                <div className="flex justify-center mb-4">
                  <div className="w-14 h-14 rounded-full bg-amber-50 dark:bg-amber-500/10 flex items-center justify-center">
                    <Shield size={24} className="text-amber-500" />
                  </div>
                </div>

                {/* Title */}
                <h3 className="text-center text-[18px] font-bold text-gray-900 dark:text-white">
                  Disable Two-Factor Authentication?
                </h3>

                {/* Description */}
                <p className="mt-2 text-center text-sm text-gray-600 dark:text-slate-400 leading-6">
                  Are you sure you want to disable 2FA?
                </p>

                {/* Buttons */}
                <div className="mt-6 flex gap-3">
                  <button
                    onClick={() => setShowDisable2FAConfirm(false)}
                    disabled={isDisabling2FA}
                    className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 
                      text-gray-700 dark:text-slate-200 font-medium
                      hover:bg-gray-50 dark:hover:bg-[#1F2937] transition disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    onClick={handleConfirmDisableTwoFactor}
                    disabled={isDisabling2FA}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 
                      text-white font-medium transition shadow-sm disabled:opacity-50"
                  >
                    {isDisabling2FA && (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    )}
                    {isDisabling2FA ? "Disabling..." : "Yes, Disable"}
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ================= REMOVE PROFILE PICTURE CONFIRMATION ================= */}
<AnimatePresence>
  {showRemoveConfirm && (
    <>
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/40 backdrop-blur-[2px] z-[100]"
        onClick={() => setShowRemoveConfirm(false)}
      />

      {/* Modal */}
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.92, y: 20 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        className="fixed inset-0 flex items-center justify-center z-[101] p-4"
      >
        <div className="w-full max-w-[440px] rounded-2xl bg-white dark:bg-[#0F172A] 
          border border-gray-200 dark:border-slate-700 
          shadow-[0_20px_60px_rgba(0,0,0,0.25)] p-6">

          {/* Trash Icon Circle */}
          <div className="flex justify-center mb-4">
            <div className="w-14 h-14 rounded-full bg-red-50 dark:bg-red-500/10 flex items-center justify-center">
              <Trash2 size={24} className="text-red-500" />
            </div>
          </div>

          {/* Title */}
          <h3 className="text-center text-[18px] font-bold text-gray-900 dark:text-white">
            Remove Profile Picture?
          </h3>

          {/* Description */}
          <p className="mt-2 text-center text-sm text-gray-500 dark:text-slate-400 leading-6">
            Your profile picture will be removed from the page. The change will only be applied after you click{" "}
            <span className="font-semibold text-gray-700 dark:text-slate-200">Save Changes</span>.
          </p>

          {/* Buttons */}
          <div className="mt-6 flex gap-3">
            <button
              onClick={() => setShowRemoveConfirm(false)}
              className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 
                text-gray-700 dark:text-slate-200 font-medium
                hover:bg-gray-50 dark:hover:bg-[#1F2937] transition"
            >
              Cancel
            </button>

            <button
              onClick={async () => {
                setShowRemoveConfirm(false);
                await removeProfileImage();
              }}
              className="flex-1 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 
                text-white font-medium transition shadow-sm"
            >
              Yes, Remove
            </button>
          </div>
        </div>
      </motion.div>
    </>
  )}
</AnimatePresence>

      {/* ================= EMAIL CHANGE CONFIRMATION MODAL ================= */}
      {showEmailConfirm && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] p-6 shadow-2xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-500/20 flex items-center justify-center">
                <Shield size={20} className="text-amber-600 dark:text-amber-400" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                Confirm Email Change
              </h3>
            </div>

            <p className="text-sm text-gray-600 dark:text-slate-400 leading-6">
              You are about to change your email address.
            </p>

            <div className="mt-4 space-y-2.5 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-200 dark:border-slate-700 p-4">
              <div>
                <p className="text-[11px] uppercase tracking-wide text-gray-500 dark:text-slate-500 font-semibold">
                  Old Email
                </p>
                <p className="text-sm text-gray-800 dark:text-slate-200 mt-0.5 break-all">
                  {userData?.email}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wide text-gray-500 dark:text-slate-500 font-semibold">
                  New Email
                </p>
                <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400 mt-0.5 break-all">
                  {form.email}
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 p-3">
              <span className="text-amber-600 dark:text-amber-400 text-sm leading-5">
                ⚠️ After this change, you <strong>must log in with the new email</strong>. You will be logged out of the current session.
              </span>
            </div>

            <div className="mt-6 flex gap-3">
              <button
                onClick={() => setShowEmailConfirm(false)}
                disabled={isUpdating}
                className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 
                  text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-[#1F2937] 
                  transition disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  setShowEmailConfirm(false);
                  await saveProfile();
                }}
                disabled={isUpdating}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl 
                  bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 
                  text-white transition disabled:opacity-50"
              >
                {isUpdating && (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                )}
                {isUpdating ? "Saving..." : "Confirm & Save"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= POPUP MODAL ================= */}
      {popup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-2xl dark:border-slate-700 dark:bg-[#0F172A]">
            <p className="text-lg font-semibold text-gray-900 dark:text-slate-50">{popup}</p>
            <button
              onClick={() => setPopup(null)}
              className="mt-4 px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-medium hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 transition"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
    </>
  );
}
