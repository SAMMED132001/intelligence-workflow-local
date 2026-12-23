import React, { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Shield, Users, Briefcase, Eye, Search, RotateCcw,
  ChevronRight, Lock, CheckCircle2, ChevronDown, Save,
  Info, XCircle, Settings, SlidersHorizontal, Loader2,
  Plus, X, AlertCircle, Trash2, ChevronLeft, ChevronRight as ChevronRightIcon,
  Download, Pencil
} from "lucide-react";
import * as XLSX from "xlsx";
import api from "../../utils/axiosConfig";
import toast from "../../components/toast";
import Swal from "sweetalert2";

// ─── Role visual metadata (matching Figma design) ──────────────────────────
const ROLE_META = {
  "Team Leader": {
    icon: Users,
    color: "text-[#F59E0B]",
    bg: "bg-[#FEF3C7]",
    border: "border-[#FDE68A]",
    desc: "Manage team members, delegate tasks, and review workflows",
  },
  "Business User": {
    icon: Briefcase,
    color: "text-[#10B981]",
    bg: "bg-[#D1FAE5]",
    border: "border-[#A7F3D0]",
    desc: "Execute business workflows and generate operational reports",
  },
  "Viewer": {
    icon: Eye,
    color: "text-[#4361EE]",
    bg: "bg-[#EEF2FF]",
    border: "border-[#C7D2FE]",
    desc: "Read-only access reports, workflow status",
  },
};

const DEFAULT_META = {
  icon: Users,
  color: "text-[#4361EE]",
  bg: "bg-[#EEF2FF]",
  border: "border-[#C7D2FE]",
  desc: "Configure module access and permissions",
};

const ITEMS_PER_PAGE = 5;
const roleNameScrollClass = "max-w-full overflow-x-auto whitespace-nowrap pb-1 [scrollbar-width:thin] [scrollbar-color:#1D8FFF_#E2E8F0] [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-track]:bg-[#E2E8F0] [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#1D8FFF] [&::-webkit-scrollbar-thumb]:rounded-full";

const isSuperAdminRole = (role) => {
  if (!role || !role.name) return false;
  return role.name.toLowerCase().replace(/[\s_]+/g, "") === "superadmin";
};

const RolePermissions = () => {
  const [activeTab, setActiveTab] = useState("role");
  const [selectedRole, setSelectedRole] = useState(null);
  const [selectedUser, setSelectedUser] = useState(null);
  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [isModulesOpen, setIsModulesOpen] = useState(true);
  const [isUserModulesOpen, setIsUserModulesOpen] = useState(true);
  const navigate = useNavigate();
  const location = useLocation();

  const [pagePermission, setPagePermission] = useState(null);
  const [permCheckLoading, setPermCheckLoading] = useState(true);
  const user = JSON.parse(localStorage.getItem("user"));

  const isAdmin =
    user?.role === "super_admin" ||
    user?.role === "admin";
  const canCreate = pagePermission?.can_create;
  const canEdit = pagePermission?.can_edit;
  const canDelete = pagePermission?.can_delete;
  const canWrite = isAdmin || Boolean(canCreate);
  const canExport = isAdmin || Boolean(pagePermission?.is_enabled);

  // ── API data ──────────────────────────────────────────────────────────────
  const [roles, setRoles] = useState([]);
  const rolesFetchRequest = useRef(0);
  const [permissions, setPermissions] = useState([]);
  const [userRolePermissions, setUserRolePermissions] = useState([]);
  const [userPermsLoading, setUserPermsLoading] = useState(false);
  const [userHasOverrides, setUserHasOverrides] = useState(false);
  const [userDirty, setUserDirty] = useState(false);
  const [userSaving, setUserSaving] = useState(false);
  const [userResetting, setUserResetting] = useState(false);

  // ── Loading / error states ────────────────────────────────────────────────
  const [rolesLoading, setRolesLoading] = useState(true);
  const [permsLoading, setPermsLoading] = useState(false);
  const [savingId, setSavingId] = useState(null);
  const [resetting, setResetting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // ── Unsaved-changes tracking ────────────────────────────────────────────────
  const [dirty, setDirty] = useState(false);
  const isAnyDirty = dirty || userDirty;

  const confirmIfUnsaved = () => {
    if (!isAnyDirty) return true;

    return window.confirm(
      "Changes are not saved. Are you sure you want to leave this page?"
    );
  };
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (isAnyDirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isAnyDirty]);
  useEffect(() => {
    window.__rolePermissionsDirty = isAnyDirty;
  }, [isAnyDirty]);

  useEffect(() => {
    return () => {
      window.__rolePermissionsDirty = false;
    };
  }, []);

  // Native Browser Back Button protection (React Router v6 compatible without Data Router)
  useEffect(() => {
    const handlePopState = (e) => {
      if (isAnyDirty) {
        const confirmLeave = window.confirm("Are you sure you want to leave this page? You have unsaved changes.");
        if (confirmLeave) {
          window.removeEventListener("popstate", handlePopState);
          window.history.back();
        } else {
          window.history.pushState(null, "", window.location.href);
        }
      }
    };

    if (isAnyDirty) {
      window.history.pushState(null, "", window.location.href);
      window.addEventListener("popstate", handlePopState);
    }

    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [isAnyDirty]);

  // ── Add Role Modal States ──────────────────────────────────────────────────
  const [showAddRoleModal, setShowAddRoleModal] = useState(false);
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleDescription, setNewRoleDescription] = useState("");
  const [addingRole, setAddingRole] = useState(false);
  const [roleError, setRoleError] = useState("");

  // ── Edit Role Modal States ─────────────────────────────────────────────────
  const [showEditRoleModal, setShowEditRoleModal] = useState(false);
  const [editRoleDescription, setEditRoleDescription] = useState("");
  const [updatingRole, setUpdatingRole] = useState(false);
  const [editRoleError, setEditRoleError] = useState("");

  // ── Delete Role Modal States ────────────────────────────────────────────────
  const [showDeleteRoleModal, setShowDeleteRoleModal] = useState(false);
  const [roleToDelete, setRoleToDelete] = useState(null);
  const [isDeletingRole, setIsDeletingRole] = useState(false);
  const [deleteRoleError, setDeleteRoleError] = useState("");

  // ── Reset Role Modal State ──────────────────────────────────────────────────
  const [showResetModal, setShowResetModal] = useState(false);

  // ── Pagination state for left panel ──────────────────────────────────────
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(ITEMS_PER_PAGE);

  // ── Role search state ─────────────────────────────────────────────────────
  const [roleSearchInput, setRoleSearchInput] = useState("");
  const [roleSearchQuery, setRoleSearchQuery] = useState("");
  const [roleSearchValidationMsg, setRoleSearchValidationMsg] = useState("");

  // ── Export state ──────────────────────────────────────────────────────────
  const [isExporting, setIsExporting] = useState(false);

  const handleExportReport = () => {
    if (activeTab === 'role' && (!selectedRole || !permissions || permissions.length === 0)) {
      toast.error("No permission data available to export.");
      return;
    }
    if (activeTab === 'user' && (!selectedUser || !userRolePermissions || userRolePermissions.length === 0)) {
      toast.error("No user permission data available to export.");
      return;
    }

    setIsExporting(true);
    try {
      let dataToExport = [];

      if (activeTab === 'role') {
        dataToExport = permissions.map(p => ({
          "Role Name": selectedRole.name,
          "Module Name": p.module_name,
          "Enabled": p.is_enabled ? "Yes" : "No",
          "View": p.can_view ? "Yes" : "No",
          "Create": p.can_create ? "Yes" : "No",
          "Edit": p.can_edit ? "Yes" : "No",
          "Delete": p.can_delete ? "Yes" : "No"
        }));
      } else {
        dataToExport = userRolePermissions.map(p => ({
          "User": selectedUser.full_name || selectedUser.email,
          "Role Name": selectedUser.role || "No Role",
          "Module Name": p.module_name,
          "Enabled": p.is_enabled ? "Yes" : "No",
          "View": p.can_view ? "Yes" : "No",
          "Create": p.can_create ? "Yes" : "No",
          "Edit": p.can_edit ? "Yes" : "No",
          "Delete": p.can_delete ? "Yes" : "No"
        }));
      }

      const worksheet = XLSX.utils.json_to_sheet(dataToExport);
      const csvOutput = XLSX.utils.sheet_to_csv(worksheet);

      const blob = new Blob([csvOutput], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "role_permissions_report.csv";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      toast.success("Permission report exported successfully");
    } catch (err) {
      console.error("Export error:", err);
      toast.error("Failed to export report");
    } finally {
      setIsExporting(false);
    }
  };

  // ── Users state from API ──────────────────────────────────────────────────
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);

  const figmaScrollbar = `
    [&::-webkit-scrollbar]:w-[17px]
    [&::-webkit-scrollbar-track]:bg-[#6A7282]
    [&::-webkit-scrollbar-track]:rounded-[30px]
    [&::-webkit-scrollbar-thumb]:bg-[#1D8FFF]
    [&::-webkit-scrollbar-thumb]:rounded-[30px]
    [&::-webkit-scrollbar-thumb]:border-[2px]
    [&::-webkit-scrollbar-thumb]:border-solid
    [&::-webkit-scrollbar-thumb]:border-[#6A7282]
    [&::-webkit-scrollbar-thumb]:min-h-[47px]
    hover:[&::-webkit-scrollbar-thumb]:bg-[#0F7AE5]
  `;

  // ── Fetch all roles on mount or when route navigation state changes ───────
  useEffect(() => {
    fetchRoles();
    fetchUsers();
  }, [location.state]);

  const fetchRoles = async (preferredRoleName = null) => {
    const requestId = ++rolesFetchRequest.current;
    setRolesLoading(true);
    setError(null);
    try {
      const res = await api.get("/roles");
      if (requestId !== rolesFetchRequest.current) return;

      const rawRoles = res.data || [];
      const roleList = rawRoles.filter((r) => !isSuperAdminRole(r));
      setRoles(roleList);

      const targetRoleName = preferredRoleName || location.state?.roleName || location.state?.role;
      let matchedRole = null;
      let targetIndex = -1;

      if (targetRoleName && roleList.length > 0) {
        const isTargetSuperAdmin = targetRoleName.trim().toLowerCase().replace(/[\s_]+/g, "") === "superadmin";
        if (!isTargetSuperAdmin) {
          targetIndex = roleList.findIndex(
            (r) => r.name?.trim().toLowerCase() === targetRoleName.trim().toLowerCase()
          );
          if (targetIndex !== -1) {
            matchedRole = roleList[targetIndex];
          }
        }
      }

      const defaultAdmin = roleList.find(
        (r) => r.name?.trim().toLowerCase() === "admin"
      ) || roleList[0] || null;

      if (matchedRole) {
        setSelectedRole(matchedRole);
        setActiveTab("role");
        const targetPage = Math.floor(targetIndex / itemsPerPage) + 1;
        setCurrentPage(targetPage);
      } else {
        setSelectedRole((prev) => {
          if (prev && !isSuperAdminRole(prev)) {
            const foundPrev = roleList.find((r) => r.id === prev.id);
            if (foundPrev) return foundPrev;
          }
          return defaultAdmin;
        });
        const defaultIndex = defaultAdmin ? roleList.findIndex((r) => r.id === defaultAdmin.id) : 0;
        setCurrentPage(defaultIndex >= 0 ? Math.floor(defaultIndex / itemsPerPage) + 1 : 1);
      }
    } catch (err) {
      if (requestId === rolesFetchRequest.current) {
        setError("Failed to load roles. Please try again.");
        toast.error("Failed to load roles");
      }
    } finally {
      if (requestId === rolesFetchRequest.current) {
        setRolesLoading(false);
      }
    }
  };
  useEffect(() => {
    fetchPermission();
  }, []);

  const fetchPermission = async () => {
    try {
      const res = await api.get("/admin/auth/my-permissions");
      const permissionList = Array.isArray(res.data)
        ? res.data
        : Object.values(res.data || {});
      const rolePerms = permissionList.find(
        (permission) => permission.module_name === "Role Permissions"
      );

      setPagePermission(rolePerms);

      // If user is not admin and has no view permission for this page, redirect them
      const isSuperAdminOrAdmin = user?.role === "super_admin" || user?.role === "admin";
      if (!isSuperAdminOrAdmin && !rolePerms?.can_view) {
        navigate("/dashboard");
        return;
      }
    } catch (err) {
      console.error("Error fetching page permissions", err);
      if (user?.role !== "super_admin" && user?.role !== "admin") {
        navigate("/dashboard");
        return;
      }
    } finally {
      setPermCheckLoading(false);
    }
  };
  const fetchUsers = async () => {
    setUsersLoading(true);
    try {
      const response = await api.get("/admin/users/", {
        withCredentials: true
      });
      const usersData = response.data.users || response.data || [];
      setUsers(usersData);
    } catch (error) {
      console.error("Error fetching users:", error);
    } finally {
      setUsersLoading(false);
    }
  };

  // ── Fetch permissions whenever selected role changes ─────────────────────
  useEffect(() => {
    if (selectedRole) {
      fetchPermissions(selectedRole.id);
    }
  }, [selectedRole]);

  const fetchPermissions = async (roleId) => {
    setPermsLoading(true);
    setPermissions([]);
    setIsModulesOpen(true);
    setDirty(false);
    setError(null);
    try {
      const res = await api.get(`/roles/${roleId}/permissions`);
      setPermissions(res.data.permissions || []);
    } catch (err) {
      console.error("Error fetching permissions:", err);
      setError("Failed to load permissions. Please try again.");
      toast.error("Failed to load permissions");
    } finally {
      setPermsLoading(false);
    }
  };

  // ── Fetch permissions whenever selected user changes ───────────────────────
  useEffect(() => {
    if (selectedUser) {
      fetchUserPermissions(selectedUser.id);
    } else {
      setUserRolePermissions([]);
      setUserDirty(false);
      setUserHasOverrides(false);
    }
  }, [selectedUser]);

  const fetchUserPermissions = async (userId) => {
    setUserPermsLoading(true);
    setUserDirty(false);
    try {
      const res = await api.get(`/users/${userId}/permissions`);
      setUserRolePermissions(res.data.permissions || []);
      setUserHasOverrides(Boolean(res.data.has_overrides));
    } catch (err) {
      console.error("Error fetching user permissions:", err);
      setError("Failed to load user permissions.");
      toast.error("Failed to load user permissions");
    } finally {
      setUserPermsLoading(false);
    }
  };

  // ── User Permission Toggle, Save & Reset Handlers ─────────────────────────
  const handleUserToggle = useCallback((perm) => {
    if (!selectedUser) return;
    const isTargetAdmin = selectedUser.role?.toLowerCase() === "admin" || selectedUser.role?.toLowerCase() === "super_admin";
    if (isTargetAdmin) return;

    setUserRolePermissions(prev =>
      prev.map(p => {
        if (p.module_id === perm.module_id) {
          const newEnabled = !p.is_enabled;
          return {
            ...p,
            is_enabled: newEnabled,
            can_view: newEnabled,
            can_create: newEnabled,
            can_edit: newEnabled,
            can_delete: newEnabled,
            is_overridden: true,
          };
        }
        return p;
      })
    );
    setUserDirty(true);
  }, [selectedUser]);

  const handleUserBulkSave = async () => {
    if (!selectedUser || !userDirty) return;
    setUserSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const permissionsPayload = userRolePermissions.map(p => ({
        module_id: p.module_id,
        is_enabled: p.is_enabled || false,
        can_view: p.can_view || false,
        can_create: p.can_create || false,
        can_edit: p.can_edit || false,
        can_delete: p.can_delete || false,
      }));

      await api.put(`/users/${selectedUser.id}/permissions`, {
        permissions: permissionsPayload,
      });

      setUserDirty(false);
      setUserHasOverrides(true);
      setSuccessMsg("User permissions saved successfully.");
      toast.success("User permissions saved successfully");
      setTimeout(() => setSuccessMsg(null), 3000);
      fetchUserPermissions(selectedUser.id);
    } catch (err) {
      console.error("Save user permissions error:", err);
      const errorMsg = err?.response?.data?.detail || "Failed to save user permissions. Please try again.";
      setError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setUserSaving(false);
    }
  };

  const handleUserReset = async () => {
    if (!selectedUser) return;
    const result = await Swal.fire({
      title: "Reset to Role Defaults?",
      text: `Are you sure you want to remove all custom permission overrides for ${selectedUser.full_name || selectedUser.email}? Permissions will revert to ${selectedUser.role || "assigned role"} defaults.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#4361EE",
      cancelButtonColor: "#64748B",
      confirmButtonText: "Yes, Reset",
      cancelButtonText: "Cancel",
    });

    if (!result.isConfirmed) return;

    setUserResetting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await api.post(`/users/${selectedUser.id}/permissions/reset`);
      setUserDirty(false);
      setUserHasOverrides(false);
      setSuccessMsg("User permissions reset to role defaults successfully.");
      toast.success("User permissions reset to role defaults");
      setTimeout(() => setSuccessMsg(null), 3000);
      fetchUserPermissions(selectedUser.id);
    } catch (err) {
      console.error("Reset user error:", err);
      const errorMsg = err?.response?.data?.detail || "Failed to reset user permissions. Please try again.";
      setError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setUserResetting(false);
    }
  };


  // ── Toggle a single permission ─────────────────────────────────────────────
  const handleRoleToggle = useCallback((perm) => {
    if (!selectedRole) return;
    if (selectedRole.name === "Business User" && perm.is_core) return;

    setPermissions(prev =>
      prev.map(p => {
        if (p.id === perm.id) {
          // Toggle all permissions when clicking the switch
          const newEnabled = !p.is_enabled;
          return {
            ...p,
            is_enabled: newEnabled,
            can_view: newEnabled,
            can_create: newEnabled,
            can_edit: newEnabled,
            can_delete: newEnabled
          };
        }
        return p;
      })
    );
    setDirty(true);
  }, [selectedRole]);

  // ── Bulk Save ──────────────────────────────────────────────────────────────
  const handleBulkSave = async () => {
    if (!selectedRole || !dirty) return;
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      // Send ALL permission fields
      const permissionsPayload = permissions.map(p => ({
        permission_id: p.id,
        is_enabled: p.is_enabled || false,
        can_view: p.can_view || false,
        can_create: p.can_create || false,
        can_edit: p.can_edit || false,
        can_delete: p.can_delete || false
      }));

      await api.put(`/roles/${selectedRole.id}/permissions`, {
        permissions: permissionsPayload,
      });
      setDirty(false);
      const rolesRes = await api.get("/roles");
      const filteredRoles = (rolesRes.data || []).filter((r) => !isSuperAdminRole(r));
      setRoles(filteredRoles);
      setSelectedRole(prev => {
        const stillExists = filteredRoles.find(r => r.id === prev?.id);
        if (stillExists) return stillExists;
        return filteredRoles.find(r => r.name?.trim().toLowerCase() === "admin") || filteredRoles[0] || null;
      });

      setSuccessMsg("Permissions saved successfully.");
      toast.success("Permissions saved successfully");
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err) {
      console.error("Save error:", err);
      const errorMsg = err?.response?.data?.detail || "Failed to save permissions. Please try again.";
      setError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setSaving(false);
    }
  };

  // ── Reset ──────────────────────────────────────────────────────────────────
  const handleReset = async () => {
    if (!selectedRole) return;
    setShowResetModal(true);
  };

  const confirmReset = async () => {
    setShowResetModal(false);
    setResetting(true);
    setError(null);
    try {
      await api.post(`/roles/${selectedRole.id}/permissions/reset`);
      await fetchPermissions(selectedRole.id);
      const rolesRes = await api.get("/roles");
      const filteredRoles = (rolesRes.data || []).filter((r) => !isSuperAdminRole(r));
      setRoles(filteredRoles);
      setSelectedRole(prev => {
        const stillExists = filteredRoles.find(r => r.id === prev?.id);
        if (stillExists) return stillExists;
        return filteredRoles.find(r => r.name?.trim().toLowerCase() === "admin") || filteredRoles[0] || null;
      });
      toast.success("Permissions reset successfully");
    } catch (err) {
      console.error("Reset error:", err);
      const errorMsg = err?.response?.data?.detail || "Failed to reset permissions. Please try again.";
      setError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setResetting(false);
    }
  };

  // ── Add New Role ────────────────────────────────────────────────────────────
  const handleAddRole = async () => {
    if (!newRoleName.trim()) {
      setRoleError("Role name is required");
      return;
    }

    if (!/[\p{L}\p{N}]/u.test(newRoleName.trim())) {
      setRoleError("Role name must contain at least one letter or number.");
      return;
    }

    if (roles.some(r => r.name.toLowerCase() === newRoleName.trim().toLowerCase())) {
      setRoleError("Role already exists");
      return;
    }

    if (newRoleDescription.trim().length > 20) {
      setRoleError("Role description cannot exceed 20 characters.");
      return;
    }

    setAddingRole(true);
    setRoleError("");
    try {
      const payload = {
        name: newRoleName.trim(),
        description: newRoleDescription.trim() || null
      };

      await api.post("/roles", payload);

      toast.success("Role created successfully");
      setShowAddRoleModal(false);
      setNewRoleName("");
      setNewRoleDescription("");
      setRoleSearchInput("");
      setRoleSearchQuery("");
      setRoleSearchValidationMsg("");

      await fetchRoles(payload.name);
      setIsModulesOpen(true);

    } catch (err) {
      console.error("Create role error:", err);
      const errorMsg = err?.response?.data?.detail || "Failed to create role";
      setRoleError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setAddingRole(false);
    }
  };

  // ── Update Role Description ──────────────────────────────────────────────────
  const handleUpdateRoleDescription = async () => {
    if (!selectedRole) return;

    if (editRoleDescription.trim().length > 20) {
      setEditRoleError("Role description cannot exceed 20 characters.");
      return;
    }

    setUpdatingRole(true);
    setEditRoleError("");
    try {
      const payload = {
        description: editRoleDescription.trim() || null
      };

      const response = await api.put(`/roles/${selectedRole.id}`, payload);

      toast.success("Role description updated successfully");
      setShowEditRoleModal(false);
      setEditRoleError("");

      const updatedDesc = response.data?.description !== undefined ? response.data.description : (editRoleDescription.trim() || null);
      setSelectedRole(prev => prev ? { ...prev, description: updatedDesc } : prev);
      await fetchRoles();

    } catch (err) {
      console.error("Update role description error:", err);
      const errorMsg = err?.response?.data?.detail || "Failed to update role description";
      setEditRoleError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setUpdatingRole(false);
    }
  };

  // ── Delete Role with Custom Modal ─────────────────────────────
  const handleDeleteRole = (role) => {
    const predefinedRoles = ["Team Leader", "Business User", "Viewer"];
    if (predefinedRoles.includes(role.name)) {
      toast.error(`Cannot delete predefined role "${role.name}"`);
      return;
    }

    setRoleToDelete(role);
    setDeleteRoleError("");
    setShowDeleteRoleModal(true);
  };

  const confirmDeleteRole = async () => {
    if (!roleToDelete) return;
    setIsDeletingRole(true);
    setDeleteRoleError("");
    try {
      await api.delete(`/roles/${roleToDelete.id}`);

      setShowDeleteRoleModal(false);
      setRoleToDelete(null);

      await fetchRoles();

      if (selectedRole?.id === roleToDelete.id) {
        setSelectedRole(null);
      }

      toast.success(`Role "${roleToDelete.name}" deleted successfully`);
    } catch (error) {
      console.error("Error deleting role:", error);
      const errMsg =
        error?.response?.data?.detail ||
        "You cannot delete this role because it is currently assigned to one or more users.";
      setDeleteRoleError(errMsg);
    } finally {
      setIsDeletingRole(false);
    }
  };

  // ── Derived values ────────────────────────────────────────────────────────
  const currentMeta = selectedRole
    ? (ROLE_META[selectedRole.name] || DEFAULT_META)
    : DEFAULT_META;

  const filteredPermissions = permissions.filter(p =>
    p.module_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const enabledCount = permissions.filter(p => p.is_enabled).length;

  // ── Role search handlers ───────────────────────────────────────────────────
  const handleRoleSearch = () => {
    const trimmed = roleSearchInput.trim();
    if (!trimmed) {
      setRoleSearchValidationMsg("Please enter a role name to search.");
      return;
    }
    setRoleSearchValidationMsg("");
    setRoleSearchQuery(trimmed);
    setCurrentPage(1);
  };

  const handleRoleClearSearch = () => {
    setRoleSearchInput("");
    setRoleSearchQuery("");
    setRoleSearchValidationMsg("");
    setCurrentPage(1);
  };

  // ── Pagination calculations for left panel ──────────────────────────────────
  // Filter roles client-side by the active search query
  const filteredRolesBySearch = roleSearchQuery
    ? roles.filter(r => r.name.toLowerCase().includes(roleSearchQuery.toLowerCase()))
    : roles;
  const totalRoles = filteredRolesBySearch.length;
  const totalPages = Math.ceil(totalRoles / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, totalRoles);
  const currentRoles = filteredRolesBySearch.slice(startIndex, endIndex);

  const goToPage = (page) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  const goToPreviousPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  const goToNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  if (permCheckLoading) {
    return (
      <div className="flex h-full items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="w-full min-h-screen overflow-x-hidden bg-[#F8F9FD] dark:bg-[#0F172A] px-2 sm:px-2 md:px-2 lg:px-2 xl:px-2 2xl:px-2 pb-8 2xl:pb-12 font-sans text-[#1E293B] dark:text-white transition-colors duration-300">
      {/* HEADER SECTION */}
      <div className="w-full max-w-[2200px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2 lg:mb-2">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-2xl flex-shrink-0">
            <Shield size={32} strokeWidth={2.5} />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
              Role Permissions
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
              Configure module access and granular rights for each role across the platform
            </p>
          </div>
        </div>

        {/* Actions & Tab Switcher */}
        <div className="flex items-center gap-3 self-end sm:self-auto ml-auto flex-shrink-0">
          {canExport && (
            <button
              onClick={handleExportReport}
              disabled={isExporting}
              className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 rounded-xl text-sm font-bold text-[#64748B] dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors shadow-sm disabled:opacity-50"
            >
              {isExporting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
              <span className="hidden sm:inline">Export Report</span>
            </button>
          )}

          {/* Tab Switcher - Pinned to Right Corner */}
          <div className="flex bg-[#F1F5F9] dark:bg-slate-800/80 p-1 rounded-2xl border border-[#E2E8F0] dark:border-slate-700 relative">
            <button
              onClick={() => {
                if (!confirmIfUnsaved()) return;

                setDirty(false);
                setUserDirty(false);
                setActiveTab("role");
                setSelectedUser(null);
              }}
              className={`px-5 py-2 text-xs sm:text-sm font-bold rounded-xl relative z-10 transition-colors duration-300 whitespace-nowrap ${activeTab === 'role' ? 'text-white' : 'text-[#94A3B8] dark:text-slate-400 hover:text-[#64748B] dark:hover:text-slate-300'}`}
            >
              {activeTab === 'role' && (
                <motion.div
                  layoutId="activeTabPill"
                  className="absolute inset-0 bg-[#4361EE] rounded-xl shadow-[0_8px_20px_rgba(67,97,238,0.4)] z-[-1]"
                  transition={{ type: "spring", stiffness: 380, damping: 30 }}
                />
              )}
              Role Access
            </button>
            <button
              onClick={() => {
                if (!confirmIfUnsaved()) return;

                setDirty(false);
                setUserDirty(false);
                setActiveTab("user");
              }}
              className={`px-5 py-2 text-xs sm:text-sm font-bold rounded-xl relative z-10 transition-colors duration-300 whitespace-nowrap ${activeTab === 'user' ? 'text-white' : 'text-[#94A3B8] dark:text-slate-400 hover:text-[#64748B] dark:hover:text-slate-300'}`}
            >
              {activeTab === 'user' && (
                <motion.div
                  layoutId="activeTabPill"
                  className="absolute inset-0 bg-[#4361EE] rounded-xl shadow-[0_8px_20px_rgba(67,97,238,0.4)] z-[-1]"
                  transition={{ type: "spring", stiffness: 380, damping: 30 }}
                />
              )}
              Per-User Override
            </button>
          </div>
        </div>
      </div>

      {/* Error / Success banners */}
      {error && (
        <div className="max-w-screen-2xl mx-auto mb-4 px-4 py-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-red-600 dark:text-red-400 text-sm font-medium">
          {error}
          <button onClick={() => setError(null)} className="ml-3 underline text-xs">Dismiss</button>
        </div>
      )}
      {successMsg && (
        <div className="max-w-screen-2xl mx-auto mb-4 px-4 py-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl text-green-600 dark:text-green-400 text-sm font-medium">
          {successMsg}
          <button onClick={() => setSuccessMsg(null)} className="ml-3 underline text-xs">Dismiss</button>
        </div>
      )}

      <div className="w-full max-w-[2200px] mx-auto bg-white dark:bg-slate-900 rounded-[20px] sm:rounded-[24px] lg:rounded-[28px] 2xl:rounded-[32px] border border-[#E2E8F0] dark:border-slate-700 shadow-sm min-h-[calc(100vh-230px)] 2xl:min-h-[calc(100vh-250px)] flex flex-col lg:flex-row overflow-hidden">
        {/* LEFT SIDEBAR */}
        <div className="w-full lg:w-[280px] xl:w-[320px] 2xl:w-[360px] border-b lg:border-b-0 lg:border-r border-[#F1F5F9] dark:border-slate-700 p-4 sm:p-5 md:p-6 lg:p-7 2xl:p-8 flex flex-col bg-white dark:bg-slate-900 flex-shrink-0">  <div className="flex items-center justify-between mb-4 sm:mb-6">
          <h3 className="text-[11px] sm:text-[12px] font-bold text-[#94A3B8] dark:text-gray-400 tracking-[0.15em]">
            {activeTab === 'role' ? 'SELECT ROLE' : ''}
          </h3>
          {activeTab === "role" && canWrite && (
            <button
              onClick={() => setShowAddRoleModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#4361EE] hover:bg-[#3451d1] text-white text-xs font-bold rounded-lg transition-colors shadow-sm"
            >
              <Plus size={14} />
              Add Role
            </button>
          )}
        </div>

          {/* Role Search */}
          {activeTab === 'role' && (
            <div className="mb-4">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8] dark:text-slate-500" />
                  <input
                    type="text"
                    placeholder="Search roles..."
                    value={roleSearchInput}
                    onChange={(e) => {
                      setRoleSearchInput(e.target.value);
                      if (roleSearchValidationMsg) setRoleSearchValidationMsg("");
                    }}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleRoleSearch(); }}
                    className="w-full pl-8 pr-3 py-2 bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-600 rounded-[14px] text-xs text-[#0F172A] dark:text-white placeholder-[#94A3B8] dark:placeholder-slate-500 outline-none focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900 transition-all"
                  />
                </div>
                <button
                  onClick={handleRoleSearch}
                  className="px-3 py-2 bg-[#4361EE] hover:bg-[#3451d1] text-white text-xs font-bold rounded-[14px] transition-colors flex-shrink-0"
                >
                  Search
                </button>
                {roleSearchQuery && (
                  <button
                    onClick={handleRoleClearSearch}
                    className="p-2 rounded-[14px] border border-[#E2E8F0] dark:border-slate-600 hover:bg-gray-100 dark:hover:bg-slate-700 transition-colors flex-shrink-0"
                    title="Clear search"
                  >
                    <X size={14} className="text-[#64748B] dark:text-slate-400" />
                  </button>
                )}
              </div>
              {roleSearchValidationMsg && (
                <p className="mt-1.5 text-[11px] text-amber-600 dark:text-amber-400 flex items-center gap-1">
                  <AlertCircle size={11} />
                  {roleSearchValidationMsg}
                </p>
              )}
            </div>
          )}

          {/* Roles List with Pagination */}
          <div className={`space-y-3 sm:space-y-4 flex-1 overflow-y-auto pr-1 max-h-[300px] sm:max-h-[400px] lg:max-h-none ${figmaScrollbar}`}>
            <AnimatePresence mode="wait">
              {activeTab === 'role' ? (
                <motion.div
                  key="roles-panel"
                  initial={{ opacity: 0, x: -15 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -15 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-4"
                >
                  {rolesLoading ? (
                    Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="p-4 rounded-[20px] border border-[#F1F5F9] dark:border-slate-700 bg-white dark:bg-slate-800 animate-pulse">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-gray-200 dark:bg-slate-700 flex-shrink-0" />
                          <div className="flex-1 space-y-2">
                            <div className="h-3 bg-gray-200 dark:bg-slate-700 rounded w-3/4" />
                            <div className="h-2 bg-gray-100 dark:bg-slate-700 rounded w-1/2" />
                          </div>
                        </div>
                      </div>
                    ))
                  ) : currentRoles.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-8 text-center">
                      <Search size={28} className="text-[#CBD5E1] dark:text-slate-600 mb-2" />
                      <p className="text-sm font-semibold text-[#94A3B8] dark:text-slate-400">
                        {roleSearchQuery ? "No roles found" : "No roles available"}
                      </p>
                      {roleSearchQuery && (
                        <p className="text-xs text-[#CBD5E1] dark:text-slate-500 mt-1">
                          No match for "{roleSearchQuery}"
                        </p>
                      )}
                    </div>
                  ) : (
                    <>
                      {currentRoles.map(role => {
                        const meta = ROLE_META[role.name] || DEFAULT_META;
                        const RoleIcon = meta.icon;
                        const isSelected = selectedRole?.id === role.id;
                        const isPredefined = ["Team Leader", "Business User", "Viewer"].includes(role.name);

                        return (
                          <motion.div
                            key={role.id}
                            onClick={() => {
                              if (selectedRole?.id === role.id) return;
                              if (!confirmIfUnsaved()) return;

                              setDirty(false);
                              setUserDirty(false);
                              setSelectedRole(role);
                            }}
                            whileHover={{ scale: 1.01 }}
                            whileTap={{ scale: 0.99 }}
                            className={`group p-3.5 sm:p-4 lg:p-4.5 rounded-[20px] cursor-pointer border transition-all flex items-center justify-between gap-3 ${isSelected
                              ? "bg-[#F5F7FF] dark:bg-slate-800 border-[#4361EE] ring-1 ring-[#4361EE] shadow-xs"
                              : "bg-white dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 hover:border-[#CBD5E1] dark:hover:border-slate-600"
                              }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className={`p-2.5 rounded-xl ${meta.bg} flex-shrink-0`}>
                                <RoleIcon size={18} className={meta.color} />
                              </div>
                              <div className="min-w-0">
                                <p className={`${roleNameScrollClass} text-sm font-bold text-[#0F172A] dark:text-white`} title={role.name}>{role.name}</p>
                                {role.description ? (
                                  <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5 truncate" title={role.description}>
                                    {role.description}
                                  </p>
                                ) : (
                                  <p className="text-xs text-[#94A3B8] dark:text-gray-400 mt-0.5 truncate">{role.total_modules || 4} modules • Default</p>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {isSelected && (
                                <motion.div initial={{ opacity: 0, x: -5 }} animate={{ opacity: 1, x: 0 }}>
                                  <ChevronRight size={16} className="text-[#4361EE]" />
                                </motion.div>
                              )}
                              {!isPredefined && !role.is_admin && (isAdmin || canDelete) && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteRole(role);
                                  }}
                                  className="p-1 hover:bg-red-100 dark:hover:bg-red-900/20 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                                >
                                  <Trash2 size={14} className="text-red-500" />
                                </button>
                              )}
                            </div>
                          </motion.div>
                        );
                      })}

                      {totalPages > 1 && (
                        <div className="flex items-center justify-between pt-2 mt-2 border-t border-[#F1F5F9] dark:border-slate-700">
                          <button
                            onClick={goToPreviousPage}
                            disabled={currentPage === 1}
                            className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition"
                          >
                            <ChevronLeft size={16} className="text-[#64748B] dark:text-slate-400" />
                          </button>
                          <span className="text-xs text-[#64748B] dark:text-slate-400">
                            {currentPage} / {totalPages}
                          </span>
                          <button
                            onClick={goToNextPage}
                            disabled={currentPage === totalPages}
                            className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition"
                          >
                            <ChevronRightIcon size={16} className="text-[#64748B] dark:text-slate-400" />
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="users-panel"
                  initial={{ opacity: 0, x: -15 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -15 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="relative mb-4 sm:mb-6">
                    <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8] dark:text-slate-500" />
                    <input
                      type="text"
                      placeholder="Search users..."
                      value={userSearchQuery}
                      onChange={(e) => setUserSearchQuery(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-600 rounded-[18px] text-xs sm:text-sm text-[#0F172A] dark:text-white placeholder-[#94A3B8] dark:placeholder-slate-500 outline-none focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900 transition-all"
                    />
                  </div>
                  <div className="space-y-3">
                    {usersLoading ? (
                      <div className="text-center py-4 text-[#94A3B8] dark:text-slate-400 text-sm">Loading users...</div>
                    ) : users.filter(u => {
                      const search = userSearchQuery.toLowerCase();
                      return (u.full_name || "").toLowerCase().includes(search) ||
                        (u.email || "").toLowerCase().includes(search);
                    }).map(user => {
                      const initials = user.full_name ? user.full_name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) : 'U';

                      const getRolePillStyle = (role) => {
                        switch (role) {
                          case "Team Leader":
                            return "bg-[#FEF3C7] text-[#D97706] dark:bg-amber-900/30 dark:text-amber-400";
                          case "Business User":
                            return "bg-[#D1FAE5] text-[#059669] dark:bg-emerald-900/30 dark:text-emerald-400";
                          case "Viewer":
                            return "bg-[#EEF2FF] text-[#4361EE] dark:bg-blue-900/30 dark:text-blue-400";
                          default:
                            return "bg-[#F1F5F9] text-[#64748B] dark:bg-slate-700 dark:text-slate-300";
                        }
                      };

                      return (
                        <motion.div
                          key={user.id}
                          onClick={() => setSelectedUser(user)}
                          whileHover={{ scale: 1.01 }}
                          whileTap={{ scale: 0.99 }}
                          className={`p-3.5 rounded-[20px] border flex items-center justify-between gap-3 cursor-pointer transition-all ${selectedUser?.id === user.id ? "bg-[#F5F7FF] dark:bg-slate-800 border-[#4361EE] ring-1 ring-[#4361EE] shadow-xs" : "bg-white dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 hover:border-[#CBD5E1] dark:hover:border-slate-600"
                            }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-full bg-[#4361EE] flex items-center justify-center text-white text-xs font-bold flex-shrink-0 shadow-xs">
                              {initials}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[#0F172A] dark:text-white truncate">{user.full_name || user.email}</p>
                              <span className={`text-[10px] px-2 py-0.5 rounded-md font-semibold mt-1 inline-block ${getRolePillStyle(user.role)}`}>
                                {user.role || "No Role"}
                              </span>
                            </div>
                          </div>
                          {selectedUser?.id === user.id && (
                            <motion.div initial={{ opacity: 0, x: -5 }} animate={{ opacity: 1, x: 0 }} className="flex-shrink-0">
                              <ChevronRight size={16} className="text-[#4361EE]" />
                            </motion.div>
                          )}
                        </motion.div>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {activeTab === 'role' && (
            <div className="mt-auto bg-[#FFF1F2] dark:bg-[#0F172A] border border-[#FFE4E6] dark:border-slate-700 rounded-[16px] sm:rounded-[18px] lg:rounded-[20px] p-3 sm:p-4 lg:p-5 text-[12px] sm:text-[13px]">
              <div className="flex items-center gap-2 mb-2">
                <Lock size={12} className="text-[#F43F5E] flex-shrink-0" />
                <p className="font-bold text-[#F43F5E] dark:text-red-400 truncate">Administrator</p>
              </div>
              <p className="text-[11px] sm:text-[12px] text-[#FB7185] dark:text-red-300 leading-relaxed">
                Admins always have full platform access. Permissions cannot be restricted.
              </p>
            </div>
          )}
        </div>

        {/* RIGHT CONTENT AREA */}
        <div className="flex-1 min-w-0 p-4 sm:p-6 md:p-8 lg:p-9 xl:p-10 2xl:p-12 overflow-y-auto bg-[#FCFDFF] dark:bg-[#0F172A] [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">  <AnimatePresence mode="wait">
          {activeTab === 'user' && (
            <motion.div
              initial={{ opacity: 0, y: -15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="bg-[#EEF2FF] dark:bg-[#0F172A] border border-[#E0E7FF] dark:border-blue-900 rounded-2xl px-4 py-3 flex items-center gap-3 mb-6 w-full"
            >
              <div className="flex items-center gap-3 min-w-0 w-full overflow-hidden">
                <div className="p-1.5 bg-[#4361EE] rounded-full text-white flex-shrink-0">
                  <Info size={14} strokeWidth={3} />
                </div>
                <p className="text-[10px] sm:text-xs xl:text-[12px] text-[#4361EE] dark:text-blue-300 font-semibold whitespace-nowrap">
                  Per-user permissions override role defaults. Role-level custom overrides.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

          <AnimatePresence mode="wait">
            {activeTab === 'role' ? (
              <motion.div
                key="role-view"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.2 }}
              >
                {selectedRole ? (
                  <>
                    {/* Role header card - Matching Figma design */}
                    <div className="w-full min-w-0 border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 rounded-[20px] 2xl:rounded-[24px] p-4 sm:p-5 lg:p-6 2xl:p-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6 lg:mb-7 shadow-xs">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="p-2.5 sm:p-3 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 shadow-xs flex-shrink-0">
                          {React.createElement(currentMeta.icon, { size: 22, className: currentMeta.color })}
                        </div>
                        <div className="min-w-0">
                          <h2 className={`${roleNameScrollClass} text-base sm:text-lg font-bold text-[#0F172A] dark:text-white leading-snug`} title={`${selectedRole.name} Permissions`}>{selectedRole.name} Permissions</h2>
                          <p className="text-xs text-[#64748B] dark:text-gray-400 mt-0.5 leading-snug line-clamp-2">
                            {selectedRole.description || currentMeta.desc}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5 flex-shrink-0 ml-auto sm:ml-0">
                        <div className="bg-white dark:bg-slate-900 px-3 py-1.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 flex items-center gap-1.5 shadow-xs">
                          <span className="text-xs font-bold text-gray-900 dark:text-white">{selectedRole.total_modules || permissions.length}</span>
                          <span className="text-xs text-[#94A3B8] dark:text-slate-400 font-medium">total</span>
                        </div>

                        {(isAdmin || canEdit) && (
                          <button
                            onClick={() => {
                              setEditRoleDescription(selectedRole.description || "");
                              setEditRoleError("");
                              setShowEditRoleModal(true);
                            }}
                            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-white dark:bg-slate-900 rounded-xl border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold text-[#64748B] dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800 shadow-xs transition-colors"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                        )}

                        {(isAdmin || canEdit) && (
                          <button
                            onClick={handleReset}
                            disabled={resetting || currentMeta.isViewOnly}
                            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-white dark:bg-slate-900 rounded-xl border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold text-[#64748B] dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800 shadow-xs transition-colors disabled:opacity-50"
                          >
                            {resetting
                              ? <Loader2 className="w-3 h-3 animate-spin" />
                              : <RotateCcw className="w-3 h-3" />}
                            <span>Reset</span>
                          </button>
                        )}

                        {canWrite && (
                          <button
                            onClick={handleBulkSave}
                            disabled={!dirty || saving}
                            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors disabled:opacity-50 ${dirty
                              ? "bg-[#4361EE] border-[#4361EE] text-white hover:bg-[#3451d1] shadow-xs"
                              : "bg-[#F1F5F9] dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 text-[#94A3B8] dark:text-slate-400 cursor-not-allowed"
                              }`}
                          >
                            {saving
                              ? <Loader2 className="w-3 h-3 animate-spin" />
                              : <Save className="w-3 h-3" />}
                            <span>{dirty ? "Save" : "Saved"}</span>
                          </button>
                        )}

                        {selectedRole && canDelete && !selectedRole.is_admin && (
                          <button
                            onClick={() => handleDeleteRole(selectedRole)}
                            className="flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap transition-colors bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-700 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Search */}
                    <div className="relative mb-6 sm:mb-8">
                      <Search size={16} className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 text-[#94A3B8] dark:text-slate-500" />
                      <input
                        type="text"
                        placeholder="Search modules..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 sm:pl-12 pr-3 sm:pr-4 py-3 sm:py-4 bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-600 rounded-[16px] sm:rounded-[18px] md:rounded-[20px] text-xs sm:text-sm text-[#0F172A] dark:text-white placeholder-gray-400 dark:placeholder-slate-500 outline-none shadow-sm focus:border-blue-400 dark:focus:border-blue-500"
                      />
                    </div>

                    {/* Permissions table */}
                    <div className="w-full min-w-0 border border-[#F1F5F9] dark:border-slate-700 rounded-[18px] sm:rounded-[20px] lg:rounded-[24px] 2xl:rounded-[28px] bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
                      <div
                        onClick={() => setIsModulesOpen(prev => !prev)}
                        className="bg-[#F8FAFC] dark:bg-slate-800 px-4 sm:px-6 md:px-8 py-3 sm:py-4 border-b border-[#F1F5F9] dark:border-slate-700 flex justify-between items-center gap-2 cursor-pointer select-none hover:bg-slate-100/70 dark:hover:bg-slate-800/80 transition-colors"
                      >
                        <div className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm font-bold text-[#334155] dark:text-white min-w-0">
                          <Users size={16} className="text-[#64748B] dark:text-gray-400 flex-shrink-0" />
                          <span className={roleNameScrollClass} title={selectedRole.name}>{selectedRole.name}</span>
                        </div>
                        <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0">
                          {selectedRole.name === "Team Leader" && (
                            <span className="text-[9px] sm:text-[10px] px-2 sm:px-2.5 py-0.5 rounded-full font-bold bg-[#EEF2FF] dark:bg-blue-900 text-[#6366F1] dark:text-blue-300 whitespace-nowrap">
                              Core Role
                            </span>
                          )}
                          {selectedRole.name !== "Viewer" && (
                            <span className="text-xs sm:text-sm font-bold text-[#64748B] dark:text-gray-400 whitespace-nowrap">
                              {enabledCount}/{selectedRole.total_modules}
                            </span>
                          )}
                          {selectedRole.name !== "Viewer" && (
                            <ChevronDown
                              size={18}
                              className={`text-[#94A3B8] dark:text-gray-500 flex-shrink-0 transform transition-transform duration-200 ${isModulesOpen ? "rotate-180" : "rotate-0"}`}
                            />
                          )}
                        </div>
                      </div>

                      <AnimatePresence initial={false}>
                        {isModulesOpen && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="divide-y divide-[#F1F5F9] dark:divide-slate-700 overflow-hidden"
                          >
                            {permsLoading ? (
                              Array.from({ length: 4 }).map((_, i) => (
                                <div key={i} className="px-6 md:px-8 py-5 flex justify-between items-center animate-pulse">
                                  <div className="space-y-2 flex-1">
                                    <div className="h-3 bg-gray-200 dark:bg-slate-700 rounded w-1/3" />
                                    <div className="h-2 bg-gray-100 dark:bg-slate-700 rounded w-1/2" />
                                  </div>
                                  <div className="w-12 h-6 bg-gray-200 dark:bg-slate-700 rounded-full" />
                                </div>
                              ))
                            ) : permissions.length === 0 ? (
                              <div className="px-6 py-10 text-center text-[#94A3B8] dark:text-slate-400 text-sm">
                                No modules assigned
                              </div>
                            ) : filteredPermissions.length === 0 ? (
                              <div className="px-6 py-10 text-center text-[#94A3B8] dark:text-slate-400 text-sm">
                                No modules found.
                              </div>
                            ) : (
                              filteredPermissions.map((perm, index) => {
                                const isToggled = perm.is_enabled || false;
                                const isBusy = savingId === perm.id;
                                return (
                                  <React.Fragment key={perm.id}>
                                    {index === 0 && permissions.length > 0 && permissions.every(p => !p.is_enabled) && (
                                      <div className="px-6 py-5 text-center text-[#94A3B8] dark:text-slate-400 text-sm">
                                        No modules assigned
                                      </div>
                                    )}
                                    <div className="px-4 sm:px-6 md:px-8 py-4 sm:py-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4 hover:bg-[#FBFCFF] dark:hover:bg-slate-800 transition-colors">
                                      <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                          {selectedRole.name === "Viewer" && <span className="w-2 h-2 bg-[#3B82F6] rounded-full flex-shrink-0"></span>}
                                          <p className="text-xs sm:text-[15px] font-bold text-[#334155] dark:text-white">{perm.module_name}</p>
                                          {selectedRole.name !== "Business User" && selectedRole.name !== "Viewer" && (
                                            <Lock size={12} className="text-[#CBD5E1] dark:text-gray-600 flex-shrink-0" />
                                          )}
                                          {selectedRole.name === "Viewer" && (
                                            <div className="flex items-center gap-1">
                                              <Lock size={11} className="text-[#94A3B8] dark:text-gray-500 flex-shrink-0" />
                                              <span className="text-[10px] sm:text-[11px] text-[#94A3B8] dark:text-gray-400 font-semibold">Own Role</span>
                                            </div>
                                          )}
                                        </div>
                                        <p className="text-xs sm:text-sm text-[#94A3B8] dark:text-gray-400 mt-1 sm:mt-0.5">{perm.module_description}</p>
                                      </div>
                                      <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0">
                                        {isBusy
                                          ? <Loader2 size={18} className="text-[#4361EE] animate-spin" />
                                          : <CheckCircle2 size={18} className={isToggled ? "text-[#10B981]" : "text-[#CBD5E1] dark:text-gray-600"} />
                                        }
                                        <div
                                          onClick={() => canWrite && !isBusy && handleRoleToggle(perm)}
                                          className={`w-11 sm:w-12 h-5 sm:h-6 rounded-full p-1 relative shadow-inner transition-colors duration-200 flex items-center flex-shrink-0 ${!canWrite || isBusy || (selectedRole.name === "Business User" && perm.is_core) ? "opacity-50 pointer-events-none" : "cursor-pointer"} ${isToggled ? "bg-[#4361EE]" : "bg-[#E2E8F0] dark:bg-slate-700"}`}
                                        >
                                          <motion.div
                                            layout
                                            transition={{ type: "spring", stiffness: 500, damping: 30 }}
                                            className="w-3.5 sm:w-4 h-3.5 sm:h-4 bg-white rounded-full shadow-sm"
                                            style={{ marginLeft: isToggled ? 'auto' : '0' }}
                                          />
                                        </div>
                                      </div>
                                    </div>
                                  </React.Fragment>
                                );
                              })
                            )}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </>
                ) : (
                  <div className="h-[400px] flex items-center justify-center text-[#94A3B8] dark:text-slate-400 text-sm">
                    {rolesLoading ? "Loading roles..." : "Select a role from the sidebar"}
                  </div>
                )}
              </motion.div>
            ) : (
              <motion.div
                key="user-view"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.2 }}
              >
                {selectedUser ? (
                  <>
                    <div className="w-full min-w-0 border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 rounded-[20px] 2xl:rounded-[24px] p-4 sm:p-5 lg:p-6 2xl:p-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6 lg:mb-7 shadow-xs">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-12 h-12 sm:w-14 sm:h-14 lg:w-16 lg:h-16 rounded-[20px] flex items-center justify-center text-white text-lg sm:text-xl lg:text-2xl font-bold shadow-md bg-[#4361EE] flex-shrink-0">
                          {selectedUser.full_name ? selectedUser.full_name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) : (selectedUser.email ? selectedUser.email[0].toUpperCase() : 'U')}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3">
                            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] dark:text-white truncate">{selectedUser.full_name || selectedUser.email}</h2>
                            <span className={`text-[9px] sm:text-[10px] px-2.5 py-1 rounded-full font-bold tracking-wider border whitespace-nowrap ${userHasOverrides
                              ? "bg-amber-50 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800"
                              : "bg-[#F1F5F9] dark:bg-blue-900 text-[#64748B] dark:text-blue-300 border-[#E2E8F0] dark:border-blue-800"
                              }`}>
                              {userHasOverrides ? "Custom Override" : "Role Defaults"}
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm text-[#94A3B8] dark:text-gray-400 font-semibold mt-1 tracking-wide truncate">
                            {selectedUser.full_name && selectedUser.email ? `${selectedUser.email} • ` : ""}{selectedUser.role || "No Role"}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 flex-shrink-0 ml-auto sm:ml-0">
                        {(isAdmin || canEdit) && userHasOverrides && (
                          <button
                            onClick={handleUserReset}
                            disabled={userResetting || userSaving}
                            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-white dark:bg-slate-900 rounded-xl border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold text-[#64748B] dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800 shadow-xs transition-colors disabled:opacity-50"
                          >
                            {userResetting ? <Loader2 className="w-3 h-3 animate-spin" /> : <RotateCcw className="w-3 h-3" />}
                            <span>Reset to Defaults</span>
                          </button>
                        )}

                        {canWrite && (
                          <button
                            onClick={handleUserBulkSave}
                            disabled={!userDirty || userSaving}
                            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors disabled:opacity-50 ${userDirty
                              ? "bg-[#4361EE] border-[#4361EE] text-white hover:bg-[#3451d1] shadow-xs"
                              : "bg-[#F1F5F9] dark:bg-slate-800 border-[#E2E8F0] dark:border-slate-700 text-[#94A3B8] dark:text-slate-400 cursor-not-allowed"
                              }`}
                          >
                            {userSaving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                            <span>{userDirty ? "Save" : "Saved"}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="border border-[#F1F5F9] dark:border-slate-700 bg-white dark:bg-slate-900 rounded-[18px] sm:rounded-[20px] md:rounded-[24px] overflow-hidden shadow-sm">
                      <div
                        onClick={() => setIsUserModulesOpen(prev => !prev)}
                        className="px-4 sm:px-6 md:px-8 py-4 sm:py-5 border-b border-[#F1F5F9] dark:border-slate-700 flex justify-between items-center gap-2 bg-[#F8FAFC] dark:bg-slate-800 cursor-pointer select-none hover:bg-slate-100/70 dark:hover:bg-slate-800/80 transition-colors"
                      >
                        <div className="flex items-center gap-2 sm:gap-3 text-[#334155] dark:text-white text-xs sm:text-sm font-bold min-w-0">
                          <SlidersHorizontal size={16} className="flex-shrink-0" />
                          <span className="truncate">{selectedUser.role || "No Role"} Permissions</span>
                        </div>
                        <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0">
                          <span className="text-xs sm:text-sm font-bold text-[#94A3B8] dark:text-gray-400 whitespace-nowrap">{userRolePermissions.filter(p => p.is_enabled).length}/{userRolePermissions.length}</span>
                          <ChevronDown
                            size={18}
                            className={`text-[#94A3B8] dark:text-gray-500 flex-shrink-0 transform transition-transform duration-200 ${isUserModulesOpen ? "rotate-180" : "rotate-0"}`}
                          />
                        </div>
                      </div>

                      <AnimatePresence initial={false}>
                        {isUserModulesOpen && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className={`max-h-[400px] sm:max-h-[500px] overflow-y-auto divide-y divide-[#F1F5F9] dark:divide-slate-700 ${figmaScrollbar}`}
                          >
                            {userPermsLoading ? (
                              <div className="px-6 md:px-8 py-5 text-[#94A3B8] dark:text-gray-400 text-sm">Loading permissions...</div>
                            ) : userRolePermissions.length === 0 ? (
                              <div className="px-6 md:px-8 py-5 text-[#94A3B8] dark:text-gray-400 text-sm">No permissions found.</div>
                            ) : (
                              userRolePermissions.map(m => {
                                const isToggled = m.is_enabled || false;
                                const isTargetAdmin = selectedUser?.role?.toLowerCase() === "admin" || selectedUser?.role?.toLowerCase() === "super_admin";
                                const canToggle = canWrite && !isTargetAdmin;
                                return (
                                  <div key={m.id || m.module_id} className="px-4 sm:px-6 md:px-8 py-4 sm:py-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4 hover:bg-[#FBFCFF] dark:hover:bg-slate-800 transition-colors">
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-2">
                                        <p className="text-xs sm:text-[15px] font-bold text-[#334155] dark:text-white truncate">{m.module_name}</p>
                                        {m.is_overridden && (
                                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-300 font-semibold">Override</span>
                                        )}
                                        {isTargetAdmin && (
                                          <Lock size={12} className="text-[#CBD5E1] dark:text-gray-600 flex-shrink-0" />
                                        )}
                                      </div>
                                      <p className="text-[11px] sm:text-[13px] text-[#94A3B8] dark:text-gray-400 mt-0.5 line-clamp-2">{m.module_description}</p>
                                    </div>
                                    <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0">
                                      <CheckCircle2 size={18} className={isToggled ? "text-[#10B981]" : "text-[#CBD5E1] dark:text-gray-600"} />
                                      <div
                                        onClick={() => canToggle && handleUserToggle(m)}
                                        className={`w-11 sm:w-12 h-5 sm:h-6 rounded-full p-1 relative shadow-inner transition-colors duration-200 flex items-center flex-shrink-0 ${!canToggle ? "opacity-50 pointer-events-none" : "cursor-pointer"} ${isToggled ? "bg-[#4361EE]" : "bg-[#E2E8F0] dark:bg-slate-700"}`}
                                      >
                                        <motion.div
                                          layout
                                          transition={{ type: "spring", stiffness: 500, damping: 30 }}
                                          className="w-3.5 sm:w-4 h-3.5 sm:h-4 bg-white rounded-full shadow-sm"
                                          style={{ marginLeft: isToggled ? 'auto' : '0' }}
                                        />
                                      </div>
                                    </div>
                                  </div>
                                );
                              })
                            )}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </>
                ) : (
                  <div className="h-[400px] sm:h-[500px] md:h-[600px] flex flex-col items-center justify-center text-center px-4">
                    <div className="relative mb-6 sm:mb-8 w-[40px] h-[40px] sm:w-[48px] sm:h-[48px]">
                      <Users size={40} className="text-[#F1F5F9] dark:text-slate-700" strokeWidth={1} />
                      <Settings size={16} className="text-[#CBD5E1] dark:text-slate-700 absolute bottom-0 right-0 bg-white dark:bg-slate-800 rounded-full p-1 shadow-sm" />
                    </div>
                    <p className="text-[#94A3B8] dark:text-slate-400 text-[14px] sm:text-[16px] md:text-[18px] leading-[20px] font-normal tracking-[0px] text-center max-w-[350px] sm:max-w-[454px]">
                      Select a user to configure their individual permissions
                    </p>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Add Role Modal */}
      <AnimatePresence>
        {showAddRoleModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[99999]"
            onClick={() => {
              setShowAddRoleModal(false);
              setNewRoleName("");
              setNewRoleDescription("");
              setRoleError("");
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-[450px] max-w-[95vw] bg-white dark:bg-[#111827] rounded-2xl shadow-2xl border dark:border-slate-700 p-6"
            >
              <button
                onClick={() => {
                  setShowAddRoleModal(false);
                  setNewRoleName("");
                  setNewRoleDescription("");
                  setRoleError("");
                }}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 dark:hover:text-white transition-colors"
              >
                <X size={20} />
              </button>

              <div className="flex items-center gap-3 mb-4">
                <div className="w-11 h-11 rounded-xl bg-blue-100 dark:bg-blue-500/20 flex items-center justify-center">
                  <Shield size={22} className="text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Add New Role</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Create a new role and configure its permissions</p>
                </div>
              </div>

              <div className="space-y-4">
                {roleError && (
                  <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl flex items-start gap-2 text-red-600 dark:text-red-400 text-sm">
                    <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
                    <span>{roleError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                    Role Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newRoleName}
                    onChange={(e) => {
                      setNewRoleName(e.target.value);
                      setRoleError("");
                    }}
                    placeholder="e.g., Support Agent, QA Engineer"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                    Description (Optional)
                  </label>
                  <textarea
                    value={newRoleDescription}
                    maxLength={20}
                    onChange={(e) => {
                      setNewRoleDescription(e.target.value);
                      if (roleError) setRoleError("");
                    }}
                    rows={3}
                    placeholder="Brief description of this role's purpose"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all resize-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-6 pt-4 border-t dark:border-slate-700">
                <button
                  onClick={() => {
                    setShowAddRoleModal(false);
                    setNewRoleName("");
                    setNewRoleDescription("");
                    setRoleError("");
                  }}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-gray-700 dark:text-gray-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors font-medium text-sm"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddRole}
                  disabled={addingRole || !newRoleName.trim()}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-500 to-indigo-600 text-white font-medium text-sm hover:shadow-lg hover:shadow-blue-200 dark:hover:shadow-blue-900/30 transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {addingRole ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <Plus size={16} />
                      Create Role
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit Role Modal */}
      <AnimatePresence>
        {showEditRoleModal && selectedRole && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[99999]"
            onClick={() => {
              setShowEditRoleModal(false);
              setEditRoleDescription("");
              setEditRoleError("");
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-[450px] max-w-[95vw] bg-white dark:bg-[#111827] rounded-2xl shadow-2xl border dark:border-slate-700 p-6"
            >
              <button
                onClick={() => {
                  setShowEditRoleModal(false);
                  setEditRoleDescription("");
                  setEditRoleError("");
                }}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 dark:hover:text-white transition-colors"
              >
                <X size={20} />
              </button>

              <div className="flex items-center gap-3 mb-4">
                <div className="w-11 h-11 rounded-xl bg-blue-100 dark:bg-blue-500/20 flex items-center justify-center">
                  <Shield size={22} className="text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Edit Role Description</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Update description for {selectedRole.name}</p>
                </div>
              </div>

              <div className="space-y-4">
                {editRoleError && (
                  <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl flex items-start gap-2 text-red-600 dark:text-red-400 text-sm">
                    <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
                    <span>{editRoleError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                    Description
                  </label>
                  <textarea
                    value={editRoleDescription}
                    maxLength={20}
                    onChange={(e) => {
                      setEditRoleDescription(e.target.value);
                      if (editRoleError) setEditRoleError("");
                    }}
                    rows={3}
                    placeholder="Brief description of this role's purpose"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all resize-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-6 pt-4 border-t dark:border-slate-700">
                <button
                  onClick={() => {
                    setShowEditRoleModal(false);
                    setEditRoleDescription("");
                    setEditRoleError("");
                  }}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-gray-700 dark:text-gray-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors font-medium text-sm"
                >
                  Cancel
                </button>
                <button
                  onClick={handleUpdateRoleDescription}
                  disabled={updatingRole}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-500 to-indigo-600 text-white font-medium text-sm hover:shadow-lg hover:shadow-blue-200 dark:hover:shadow-blue-900/30 transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {updatingRole ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Saving...
                    </>
                  ) : (
                    "Save"
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* DELETE CONFIRMATION MODAL - Matches Department Management Design */}
      <AnimatePresence>
        {showDeleteRoleModal && roleToDelete && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[999999] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-[#0F172A] w-[400px] rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl p-6 relative"
            >
              <button
                onClick={() => {
                  if (!isDeletingRole) {
                    setShowDeleteRoleModal(false);
                    setRoleToDelete(null);
                    setDeleteRoleError("");
                  }
                }}
                className="absolute top-4 right-4 p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
              >
                <X size={18} className="text-slate-500 dark:text-slate-400" />
              </button>

              <div className="text-center">
                <div className="w-14 h-14 mx-auto bg-amber-100 dark:bg-amber-900/30 rounded-full flex items-center justify-center mb-4 border-2 border-amber-500/20">
                  <span className="text-amber-500 dark:text-amber-400 text-3xl font-bold">!</span>
                </div>

                <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-4">
                  Delete "{roleToDelete.name}"?
                </h3>

                {/* Inline error banner — visible even when modal is open */}
                {deleteRoleError && (
                  <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl flex items-start gap-2 text-left">
                    <AlertCircle size={16} className="text-red-500 dark:text-red-400 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-red-600 dark:text-red-400 font-medium">{deleteRoleError}</p>
                  </div>
                )}

                <div className="text-left mb-6">
                  <p className="text-sm text-slate-500 dark:text-slate-400 mb-2">
                    This action will permanently delete the role and all its associated permissions.
                  </p>
                  <p className="text-sm font-medium text-red-500 dark:text-red-400 flex items-center gap-1.5 mb-3">
                    <AlertCircle size={14} /> This action cannot be undone.
                  </p>

                  <div className="bg-[#F3F4F6] dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      <strong>Role:</strong> {roleToDelete.name}<br />
                      <strong>Modules:</strong> {roleToDelete.total_modules || 0}<br />
                      <strong>Permissions:</strong> {roleToDelete.core_modules || 0} enabled
                    </p>
                  </div>
                </div>

                <div className="flex gap-3 justify-center">
                  {!deleteRoleError ? (
                    <button
                      onClick={confirmDeleteRole}
                      disabled={isDeletingRole}
                      className="px-6 py-2.5 rounded-full bg-red-500 hover:bg-red-600 text-white font-bold text-sm transition-colors shadow-md hover:shadow-lg disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {isDeletingRole ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          Deleting...
                        </>
                      ) : (
                        "Yes, Delete Role"
                      )}
                    </button>
                  ) : null}
                  <button
                    onClick={() => {
                      setShowDeleteRoleModal(false);
                      setRoleToDelete(null);
                      setDeleteRoleError("");
                    }}
                    disabled={isDeletingRole}
                    className="px-6 py-2.5 rounded-full border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 font-medium text-sm transition-colors disabled:opacity-50"
                  >
                    {deleteRoleError ? "Close" : "Cancel"}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>


      {/* RESET CONFIRMATION MODAL */}
      <AnimatePresence>
        {showResetModal && selectedRole && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[999999] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-[#0F172A] w-[400px] rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl p-6 relative"
            >
              <button
                onClick={() => setShowResetModal(false)}
                className="absolute top-4 right-4 p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
              >
                <X size={18} className="text-slate-500 dark:text-slate-400" />
              </button>

              <div className="text-center">
                <div className="w-14 h-14 mx-auto bg-amber-100 dark:bg-amber-900/30 rounded-full flex items-center justify-center mb-4 border-2 border-amber-500/20">
                  <span className="text-amber-500 dark:text-amber-400 text-3xl font-bold">!</span>
                </div>

                <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
                  Reset Permissions?
                </h3>

                <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
                  This will disable all permissions for <span className="font-semibold text-slate-900 dark:text-white">"{selectedRole.name}"</span>. This action can be undone by re-enabling permissions.
                </p>

                <div className="flex gap-3 justify-center">
                  <button
                    onClick={confirmReset}
                    className="px-6 py-2.5 rounded-full bg-red-500 hover:bg-red-600 text-white font-bold text-sm transition-colors shadow-md hover:shadow-lg"
                  >
                    Yes, Reset All
                  </button>
                  <button
                    onClick={() => setShowResetModal(false)}
                    className="px-6 py-2.5 rounded-full border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 font-medium text-sm transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default RolePermissions;
