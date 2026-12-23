import { useState, useEffect, useCallback, useRef } from "react";
import api from "../../utils/axiosConfig";
import {
  Users,
  Search,
  UserCog,
  Crown,
  Trash2,
  ChevronRight,
  UserPlus,
  Shield,
  Settings,
  Sparkles,
  Rocket,
  Check,
  UserCheck,
  ChevronLeft,
  ChevronRight as ChevronRightIcon,
  MoreVertical,
  Edit,
} from "lucide-react";
import toast from "../../components/toast";

const COLOR_OPTIONS = ["blue", "purple", "pink", "orange", "green", "red"];

const COLOR_GRADIENTS = {
  blue: "linear-gradient(to right, #3b82f6, #06b6d4)",
  purple: "linear-gradient(to right, #9333ea, #ec4899)",
  pink: "linear-gradient(to right, #ec4899, #f97316)",
  orange: "linear-gradient(to right, #f97316, #ef4444)",
  green: "linear-gradient(to right, #22c55e, #06b6d4)",
  red: "linear-gradient(to right, #ef4444, #f97316)",
};

const getGradient = (teamColor, teamId) => {
  if (COLOR_GRADIENTS[teamColor]) return COLOR_GRADIENTS[teamColor];

  const fallbackKey = COLOR_OPTIONS[(teamId ?? 0) % COLOR_OPTIONS.length];
  return COLOR_GRADIENTS[fallbackKey];
};

const COLOR_CLASSES = [
  "bg-blue-500",
  "bg-purple-500",
  "bg-pink-500",
  "bg-orange-500",
  "bg-green-500",
  "bg-red-500",
];

const TEAM_ICONS = [
  <Shield size={18} />,
  <Settings size={18} />,
  <Sparkles size={18} />,
  <Rocket size={18} />,
];

// ─── Pagination Constants ──────────────────────────────────────────────
const ITEMS_PER_PAGE = 6;

// ─── User display helpers ──────────────────────────────────────────────
const formatRole = (role) =>
  String(role ?? "")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

const formatUserMeta = (user) =>
  [formatRole(user.role), user.department, user.email].filter(Boolean).join(" · ");

// ─── Modal Focus Trap Component ──────────────────────────────────────
const ModalFocusTrap = ({ children, isOpen }) => {
  const modalRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;

    const getFocusableElements = () => {
      if (!modalRef.current) return [];

      return Array.from(
        modalRef.current.querySelectorAll(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => {
        return (
          element.offsetParent !== null &&
          !element.hasAttribute("disabled") &&
          element.getAttribute("aria-hidden") !== "true"
        );
      });
    };

    const handleKeyDown = (event) => {
      if (event.key !== "Tab") return;

      const elements = getFocusableElements();

      if (elements.length === 0) {
        event.preventDefault();
        return;
      }

      const firstElement = elements[0];
      const lastElement = elements[elements.length - 1];
      const activeElement = document.activeElement;

      // If focus moved outside popup
      if (!modalRef.current.contains(activeElement)) {
        event.preventDefault();

        if (event.shiftKey) {
          lastElement.focus();
        } else {
          firstElement.focus();
        }

        return;
      }

      // Shift + Tab from first → last
      if (event.shiftKey && activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
        return;
      }

      // Tab from last → first
      if (!event.shiftKey && activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    const handleFocusIn = (event) => {
      if (
        modalRef.current &&
        !modalRef.current.contains(event.target)
      ) {
        const elements = getFocusableElements();

        if (elements.length > 0) {
          elements[0].focus();
        }
      }
    };

    const timer = setTimeout(() => {
      const elements = getFocusableElements();

      if (elements.length > 0) {
        elements[0].focus();
      }
    }, 50);

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("focusin", handleFocusIn);

    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("focusin", handleFocusIn);
    };
  }, [isOpen]);

  return (
    <div
      ref={modalRef}
      role="dialog"
      aria-modal="true"
    >
      {children}
    </div>
  );
};

export default function TeamManagement() {

  const [openModal, setOpenModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");


  const [teamList, setTeamList] = useState([]);
  const [loadingTeams, setLoadingTeams] = useState(false);


  const [teamName, setTeamName] = useState("");
  const [description, setDescription] = useState("");
  const [project, setProject] = useState("");
  const [department, setDepartment] = useState("");
  const [teamType, setTeamType] = useState("project"); // "project" | "department"
  const [selectedColor, setSelectedColor] = useState(0);
  const [errors, setErrors] = useState({});
  const [creating, setCreating] = useState(false);
  const [createMemberIds, setCreateMemberIds] = useState([]);
  const [createMemberSearch, setCreateMemberSearch] = useState("");

  // ─── Permission States (matching Department pattern) ──────────────────
  const [permissions, setPermissions] = useState({
    can_view: true,
    can_create: false,
    can_edit: false,
    can_delete: false,
  });

  const canCreate = Boolean(permissions.can_create);
  const canEdit = Boolean(permissions.can_edit);
  const canDelete = Boolean(permissions.can_delete);
  const canManageTeam = canEdit || canDelete;

  const resetCreateTeamForm = () => {
    setTeamName("");
    setDescription("");
    setProject("");
    setDepartment("");
    setTeamType("project");
    setSelectedColor(0);
    setCreateMemberIds([]);
    setCreateMemberSearch("");
    setErrors({});
  };

  const openCreateTeamModal = () => {
    if (!canCreate) {
      toast.error("You do not have create permission for Team Management");
      return;
    }
    resetCreateTeamForm();
    setOpenModal(true);
  };

  const closeCreateTeamModal = () => {
    resetCreateTeamForm();
    setOpenModal(false);
  };


  const [projects, setProjects] = useState([]);
  const [departments, setDepartments] = useState([]);


  const [onlineCount, setOnlineCount] = useState(0);
  const [totalTickets, setTotalTickets] = useState(0);


  const [deleteTarget, setDeleteTarget] = useState(null);
  const [openDeleteModal, setOpenDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteSuccess, setShowDeleteSuccess] = useState(false);


  const [members, setMembers] = useState([]);
  const [openMembersModal, setOpenMembersModal] = useState(false);
  const [activeTeam, setActiveTeam] = useState(null);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [savingMembers, setSavingMembers] = useState(false);
  const [selectedMemberIds, setSelectedMemberIds] = useState([]);
  const [allUsers, setAllUsers] = useState([]);


  const [openLeaderModal, setOpenLeaderModal] = useState(false);
  const [selectedLeaderMemberId, setSelectedLeaderMemberId] = useState(null);
  const [assigningLeader, setAssigningLeader] = useState(false);


  const [openViewMembersModal, setOpenViewMembersModal] = useState(false);
  const [viewMembersList, setViewMembersList] = useState([]);
  const [loadingViewMembers, setLoadingViewMembers] = useState(false);
  const [viewMembersTeam, setViewMembersTeam] = useState(null);


  const [openAssignModal, setOpenAssignModal] = useState(false);
  const [assignProjectId, setAssignProjectId] = useState("");
  const [assigningProject, setAssigningProject] = useState(false);

  // ─── Dropdown menu state ──────────────────────────────────────────────
  const [openMenu, setOpenMenu] = useState(null);

  useEffect(() => {
    const closeOpenModalOnEscape = (event) => {
      if (event.key !== "Escape") return;
      setOpenMenu(null);
      closeCreateTeamModal();
      setOpenDeleteModal(false);
      setOpenMembersModal(false);
      setOpenLeaderModal(false);
      setOpenViewMembersModal(false);
      setOpenAssignModal(false);
    };
    window.addEventListener("keydown", closeOpenModalOnEscape);
    return () => window.removeEventListener("keydown", closeOpenModalOnEscape);
  }, []);

  // ─── Pagination States ──────────────────────────────────────────────────
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(ITEMS_PER_PAGE);


  // ─── Load Permissions (matching Department pattern) ────────────────────
  const loadPermissions = async () => {
    try {
      const response = await api.get("/teams/permissions");
      setPermissions(response.data);
    } catch (error) {
      console.error("Failed to load team permissions:", error);
      setPermissions({
        can_view: true,
        can_create: false,
        can_edit: false,
        can_delete: false,
      });
    }
  };


  const fetchTeams = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoadingTeams(true);
    try {
      const response = await api.get("/teams");
      setTeamList(response.data);
      return response.data;
    } catch (error) {
      console.error("Fetch Teams Error:", error);
      toast.error("Error", "Unable to load teams.");
    } finally {
      if (!silent) setLoadingTeams(false);
    }
  }, []);


  const fetchProjects = useCallback(async () => {
    try {
      const response = await api.get("/projects", {
        params: { status: "Active" },
      });

      let projectsData = [];
      if (Array.isArray(response.data)) {
        projectsData = response.data;
      } else if (response.data?.data && Array.isArray(response.data.data)) {
        projectsData = response.data.data;
      } else if (response.data?.projects && Array.isArray(response.data.projects)) {
        projectsData = response.data.projects;
      } else {
        const values = Object.values(response.data || {});
        const arrayValue = values.find(v => Array.isArray(v));
        if (arrayValue) {
          projectsData = arrayValue;
        }
      }

      console.log("Fetched projects:", projectsData);
      setProjects(projectsData);
    } catch (error) {
      console.error("Fetch Projects Error:", error);
      setProjects([]);
    }
  }, []);


  const fetchDepartments = useCallback(async () => {
    try {
      const response = await api.get("/departments/active");
      const data = response.data;

      let list = [];
      if (Array.isArray(data)) list = data;
      else if (Array.isArray(data?.data)) list = data.data;
      else if (Array.isArray(data?.departments)) list = data.departments;
      else {
        const arrayValue = Object.values(data || {}).find((v) => Array.isArray(v));
        if (arrayValue) list = arrayValue;
      }

      setDepartments(
        list
          .map((d) => ({
            id: d.id ?? d.department_id,
            name: d.name ?? d.department_name ?? d.department,
          }))
          .filter((d) => d.name)
      );
    } catch (error) {
      console.error("Fetch Departments Error:", error);
      setDepartments([]);
    }
  }, []);

  const fetchAllUsers = useCallback(async () => {
    try {
      let response;
      try {
        // Returns every user, including Super Admin and Admin
        response = await api.get("/teams/assignable-users");
      } catch (e) {
        try {
          response = await api.get("/admin/users", { params: { limit: 1000 } });
        } catch (e2) {
          response = await api.get("/users");
        }
      }

      let users = [];

      if (response?.data) {
        if (Array.isArray(response.data)) {
          users = response.data;
        } else if (response.data.users && Array.isArray(response.data.users)) {
          users = response.data.users;
        } else if (response.data.data && Array.isArray(response.data.data)) {
          users = response.data.data;
        } else {
          users = Object.values(response.data).flat().filter(item =>
            item && typeof item === 'object' && (item.id || item.user_id)
          );
        }
      }

      console.log("Fetched users:", users);
      // BUG_TM_022: No limitation - store all users
      setAllUsers(Array.isArray(users) ? users : []);
    } catch (error) {
      console.error("Fetch Users Error:", error);
      setAllUsers([]);
    }
  }, []);

  const fetchOnlineCount = useCallback(async (teams) => {
    if (!teams || teams.length === 0) {
      setOnlineCount(0);
      return;
    }
    try {
      const results = await Promise.all(
        teams.map((t) => api.get(`/teams/${t.team_id}/online-count`))
      );
      const total = results.reduce(
        (acc, r) => acc + (r.data?.online_members ?? 0),
        0
      );
      setOnlineCount(total);
    } catch (error) {
      console.error("Fetch Online Count Error:", error);
    }
  }, []);

  const fetchActiveTicketCount = useCallback(async () => {
    try {
      const response = await api.get("/teams/active-ticket-total");

      setTotalTickets(
        Number(response.data?.total_active_tickets ?? 0)
      );
    } catch (error) {
      console.error(
        "Fetch Active Ticket Count Error:",
        error
      );

      setTotalTickets(0);
    }
  }, []);

  // ─── Load data on mount (matching Department pattern) ─────────────────
  useEffect(() => {
    fetchTeams();
    fetchProjects();
    fetchDepartments();
    fetchAllUsers();
    loadPermissions();
    fetchActiveTicketCount();
  }, [fetchTeams, fetchProjects, fetchDepartments, fetchAllUsers, fetchActiveTicketCount]);

  // Ticket assignments and statuses can change outside this page. Refresh the
  // derived team workloads periodically so the cards and dashboard total stay current.
  useEffect(() => {
    const interval = setInterval(() => {
      fetchTeams({ silent: true });
      fetchActiveTicketCount();
    }, 10000);

    return () => clearInterval(interval);
  }, [fetchTeams, fetchActiveTicketCount]);

  // Re-fetch online count whenever teamList changes
  useEffect(() => {
    if (!teamList.length) {
      setOnlineCount(0);
      return;
    }

    // Fetch immediately
    fetchOnlineCount(teamList);

    // Refresh every 10 seconds
    const interval = setInterval(() => {
      fetchOnlineCount(teamList);
    }, 10000);

    return () => clearInterval(interval);
  }, [teamList, fetchOnlineCount]);

  // Reset to first page when search term changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);


  const departmentOptions =
    departments.length > 0
      ? departments
      : [...new Set(allUsers.map((u) => u.department).filter(Boolean))].map((name) => ({
        id: name,
        name,
      }));

  const totalTeams = teamList.length;
  const totalMembers = new Set(
    teamList.flatMap((team) => team.member_ids ?? [])
  ).size;

  const normalizedSearch = searchTerm.trim().toLowerCase();

  const filteredTeams = teamList.filter((team) => {
    const teamName = String(team?.team_name ?? "").toLowerCase();
    const projectName = String(team?.project ?? "").toLowerCase();
    const departmentName = String(team?.department ?? "").toLowerCase();
    const description = String(team?.description ?? "").toLowerCase();

    return (
      teamName.includes(normalizedSearch) ||
      projectName.includes(normalizedSearch) ||
      departmentName.includes(normalizedSearch) ||
      description.includes(normalizedSearch)
    );
  });

  const hasSearchText = normalizedSearch.length > 0;

  // ─── Pagination Calculations ────────────────────────────────────────────
  const totalFilteredItems = filteredTeams.length;
  const totalPages = Math.ceil(totalFilteredItems / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, totalFilteredItems);
  const currentTeams = filteredTeams.slice(startIndex, endIndex);

  const hasSearchResults = currentTeams.length > 0;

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

  const handleCreateTeam = async () => {
    const newErrors = {};
    const trimmedTeamName = teamName.trim();

    if (!trimmedTeamName) {
      newErrors.teamName = "Team name is required";
    }

    if (teamType === "project" && !project) {
      newErrors.project = "Project is required";
    }

    if (teamType === "department" && !department) {
      newErrors.department = "Department is required";
    }

    if (trimmedTeamName.length > 50) {
      newErrors.teamName = "Team name must not exceed 50 characters";
    }

    if (description.trim().length > 500) {
      newErrors.description = "Description must not exceed 500 characters";
    }

    const duplicateTeam = teamList.some(
      (team) =>
        team.team_name?.trim().toLowerCase() ===
        trimmedTeamName.toLowerCase()
    );

    if (trimmedTeamName && duplicateTeam) {
      newErrors.teamName = "A team with this name already exists";
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      return;
    }

    setCreating(true);

    try {
      await api.post("/teams", {
        team_name: trimmedTeamName,
        project: teamType === "project" ? project : "",
        department: teamType === "department" ? department : "",
        description: description.trim(),
        team_color: COLOR_OPTIONS[selectedColor],
        member_ids: createMemberIds,
      });

      toast.success(
        "Team Created",
        "The team has been created successfully."
      );

      await fetchTeams();

      closeCreateTeamModal();
    } catch (error) {
      console.error("Create Team Error:", error);

      toast.error(
        "Team Creation Failed",
        error.response?.data?.detail || "Something went wrong."
      );
    } finally {
      setCreating(false);
    }
  };

  const openDeleteFor = (team) => {
    if (!canDelete) {
      toast.error("You do not have delete permission for Team Management");
      return;
    }
    setDeleteTarget(team);
    setOpenDeleteModal(true);
    // BUG_TM_021: Close the dropdown menu when opening delete modal
    setOpenMenu(null);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/teams/${deleteTarget.team_id}`);
      const refreshedTeams = await fetchTeams();
      await fetchActiveTicketCount();
      if (refreshedTeams?.some((team) => team.team_id === deleteTarget.team_id)) {
        throw new Error("The team is still present after deletion");
      }
      toast.success("Team Deleted", "The team has been removed.");
      setOpenDeleteModal(false);
      setDeleteTarget(null);
      setShowDeleteSuccess(true);
      setTimeout(() => setShowDeleteSuccess(false), 2000);
    } catch (error) {
      console.error("Delete Team Error:", error);
      toast.error("Delete Failed", error.response?.data?.detail || "Something went wrong.");
    } finally {
      setDeleting(false);
    }
  };


  const loadMembers = async (team) => {
    if (!canEdit) {
      toast.error("You do not have edit permission for Team Management");
      return;
    }
    setActiveTeam(team);
    setOpenMenu(null);
    setLoadingMembers(true);
    setOpenMembersModal(true);
    try {
      const response = await api.get(`/teams/${team.team_id}/members`);
      setMembers(response.data);
      setSelectedMemberIds(response.data.map((m) => m.user_id));
    } catch (err) {
      console.error("Load Members Error:", err);
      toast.error("Error", "Unable to load team members.");
      setOpenMembersModal(false);
    } finally {
      setLoadingMembers(false);
    }
  };

  const addMemberToTeam = async (userId) => {
    try {
      await api.post("/team-members", {
        team_id: activeTeam.team_id,
        user_id: userId,
        is_team_lead: false,
      });
    } catch (error) {
      if (error.response?.status === 400) return;
      throw error;
    }
  };

  const removeMemberFromTeam = async (teamMemberId) => {
    await api.delete(`/team-members/${teamMemberId}`);
  };


  const handleSaveMembers = async () => {
    setSavingMembers(true);
    try {
      const currentIds = members.map((m) => m.user_id);
      const toAdd = selectedMemberIds.filter((id) => !currentIds.includes(id));
      const toRemove = members.filter((m) => !selectedMemberIds.includes(m.user_id));

      await Promise.all([
        ...toAdd.map((uid) => addMemberToTeam(uid)),
        ...toRemove.map((m) => removeMemberFromTeam(m.team_member_id)),
      ]);

      toast.success("Members Updated", "Team members have been saved successfully.");
      await fetchTeams();
      await fetchActiveTicketCount();
      setOpenMembersModal(false);
    } catch (error) {
      console.error("Save Members Error:", error);
      toast.error(
        "Update Failed",
        error.response?.data?.detail || "Could not update members."
      );
    } finally {
      setSavingMembers(false);
    }
  };


  const toggleMember = (userId, isCurrentLead) => {
    if (isCurrentLead && selectedMemberIds.includes(userId)) return;
    setSelectedMemberIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const openViewMembersFor = async (team) => {
    setOpenMenu(null);
    setViewMembersTeam(team);
    setLoadingViewMembers(true);
    setOpenViewMembersModal(true);
    try {
      const response = await api.get(`/teams/${team.team_id}/members`);
      setViewMembersList(response.data);
    } catch (error) {
      console.error("View Members Error:", error);
      toast.error("Error", "Unable to load team members.");
      setOpenViewMembersModal(false);
    } finally {
      setLoadingViewMembers(false);
    }
  };


  const openLeaderFor = async (team) => {
    if (!canEdit) {
      toast.error("You do not have edit permission for Team Management");
      return;
    }
    setActiveTeam(team);
    setOpenMenu(null);
    setSelectedLeaderMemberId(null);
    setOpenLeaderModal(true);

    setOpenMenu(null);
    try {
      const response = await api.get(`/teams/${team.team_id}/members`);
      setMembers(response.data);
      const lead = response.data.find((m) => m.is_team_lead);
      if (lead) setSelectedLeaderMemberId(lead.team_member_id);
    } catch (error) {
      console.error("Open Leader Modal Error:", error);
      toast.error("Error", "Unable to load team members.");
      setOpenLeaderModal(false);
    }
  };


  const handleAssignLeader = async () => {
    if (!selectedLeaderMemberId) {
      toast.info("Select Leader", "Please select a member to assign as leader.");
      return;
    }

    if (!activeTeam) {
      toast.error("Error", "No team selected.");
      return;
    }

    setAssigningLeader(true);

    try {
      const selectedMember = members.find(
        (m) => m.team_member_id === selectedLeaderMemberId
      );

      if (!selectedMember) {
        toast.error("Error", "Selected member not found.");
        return;
      }

      await api.put(`/teams/${activeTeam.team_id}/set-lead`, {
        user_id: selectedMember.user_id,
      });

      toast.success("Leader Assigned", "Team leader has been updated.");

      const response = await api.get(`/teams/${activeTeam.team_id}/members`);
      setMembers(response.data);

      await fetchTeams();

      setOpenLeaderModal(false);
    } catch (error) {
      console.error("Assign Leader Error:", error);

      toast.error(
        "Assignment Failed",
        error.response?.data?.detail || "Could not assign leader."
      );
    } finally {
      setAssigningLeader(false);
    }
  };

  const handleAssignToProject = async () => {
    if (!assignProjectId) {
      toast.info("Select Project", "Please select a project first.");
      return;
    }
    if (!activeTeam) return;
    setAssigningProject(true);
    try {
      await api.post("/project-teams", {
        project_id: parseInt(assignProjectId, 10),
        team_id: activeTeam.team_id,
      });
      toast.success("Assigned", "Team has been assigned to the project.");
      await fetchTeams();
      setOpenAssignModal(false);
      setAssignProjectId("");
    } catch (error) {
      console.error("Assign to Project Error:", error);
      toast.error(
        "Assignment Failed",
        error.response?.data?.detail || "Could not assign team to project."
      );
    } finally {
      setAssigningProject(false);
    }
  };


  const getCurrentLead = () => members.find((m) => m.is_team_lead) ?? null;
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestionId, setActiveSuggestionId] = useState(null);
  const suggestionsRef = useRef(null);
  const suggestions = filteredTeams.slice(0, 8);
  const suggestionsOpen = showSuggestions && hasSearchText;
  const activeSuggestion = suggestions.find((team) => team.team_id === activeSuggestionId);

  useEffect(() => {
    if (suggestionsOpen) {
      suggestionsRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
    }
  }, [activeSuggestionId, suggestionsOpen]);

  const selectSuggestion = (team) => {
    setSearchTerm(team.team_name);
    setShowSuggestions(false);
    setActiveSuggestionId(null);
    setCurrentPage(1);
  };

  const handleSearchKeyDown = (event) => {
    if (event.nativeEvent?.isComposing) return;
    if (event.key === "Escape") {
      if (suggestionsOpen) {
        event.preventDefault();
        event.stopPropagation();
      }
      setShowSuggestions(false);
      setActiveSuggestionId(null);
      return;
    }
    if (!hasSearchText || suggestions.length === 0) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const index = suggestionsOpen
        ? suggestions.findIndex((team) => team.team_id === activeSuggestionId)
        : -1;
      const nextIndex = event.key === "ArrowDown"
        ? (index + 1) % suggestions.length
        : (index <= 0 ? suggestions.length - 1 : index - 1);
      setShowSuggestions(true);
      setActiveSuggestionId(suggestions[nextIndex].team_id);
    } else if (event.key === "Enter" && suggestionsOpen && activeSuggestion) {
      event.preventDefault();
      selectSuggestion(activeSuggestion);
    }
  };

  // Show loading state
  if (loadingTeams) {
    return (
      <div className="w-full min-h-[400px] flex items-center justify-center bg-[#f6f7fb] dark:bg-[#0F172A]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  // The page is always visible (like Department Management)
  // Only actions are hidden based on permissions

  return (
    <div
      className="w-full min-h-0 bg-[#f6f7fb] dark:bg-[#0F172A] text-gray-900 dark:text-gray-100 flex justify-center transition-colors duration-300 animate-[fadeIn_.6s_ease]"
      // BUG_TM_017: Keyboard navigation for Team Management - Enter key navigation
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target === e.currentTarget) {
          // Page already loaded, but we could trigger a refresh if needed
          fetchTeams();
        }
      }}
      tabIndex={0}
      role="main"
      aria-label="Team Management"
    >

      {/* MAIN WRAPPER */}
      <div className="w-full max-w-[2200px] mx-auto px-2 sm:px-3 md:px-2 lg:px-2 xl:px-2 2xl:px-2 pt-2 sm:pt-2 lg:pt-2 2xl:pt-2 pb-4 sm:pb-4 lg:pb-4 2xl:pb-6 space-y-6 md:space-y-7">

        {/* ═══════════════════════ HEADER ═══════════════════════ */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between min-h-[68px] gap-4 animate-[fadeUp_.6s_ease]">

          {/* LEFT — icon + title + subtitle */}
          <div className="flex flex-col">
            <div className="flex items-center gap-3">
              <div className="w-[40px] h-[40px] shrink-0 flex items-center justify-center rounded-lg">
                <Users className="text-blue-600 dark:text-blue-400" size={30} />
              </div>
              <h1 className="text-2xl md:text-3xl xl:text-4xl 2xl:text-5xl font-bold leading-[40px] tracking-[0px] text-gray-900 dark:text-white transition-colors">
                Team Management
              </h1>
            </div>
            <p className="text-[13px] text-gray-500 dark:text-gray-400 leading-[20px] mt-1 w-full max-w-[420px]">
              Create teams, assign leaders, and manage member workloads
            </p>
          </div>

          {/* RIGHT — create button - HIDDEN if no create permission */}
          {canCreate && (
            <button
              onClick={openCreateTeamModal}
              className="w-[156px] h-[40px] shrink-0 rounded-[14px] bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 text-white border border-blue-600 dark:border-blue-400/30 shadow-[0_10px_25px_rgba(59,130,246,0.35)] hover:shadow-[0_12px_30px_rgba(59,130,246,0.55)] hover:-translate-y-1 hover:scale-[1.03] active:scale-95 transition-all duration-300 text-sm font-medium"
            >
              + Create Team
            </button>
          )}
        </div>

        {/* ═══════════════════════ STAT CARDS ═══════════════════════ */}
        <div className="grid grid-cols-2 md:grid-cols-4 2xl:grid-cols-4 gap-4 md:gap-5 2xl:gap-6">
          {[
            { label: "Total Teams", value: totalTeams, color: "text-purple-500" },
            { label: "Team Members", value: totalMembers, color: "text-blue-500" },
            { label: "Online Now", value: onlineCount, color: "text-green-500" },
            { label: "Active Tickets", value: totalTickets, color: "text-orange-500" },
          ].map((item, i) => (
            <div
              key={i}
              style={{ animationDelay: `${i * 120}ms` }}
              className="h-[98px] bg-white dark:bg-[#111827] border border-gray-200 dark:border-[#1E293B] rounded-[16px] px-[21px] py-[21px] shadow-sm flex flex-col items-center justify-center text-center transition-all duration-500 hover:-translate-y-2 hover:scale-[1.03] hover:shadow-2xl animate-[fadeIn_.7s_ease]"
            >
              <p className={`text-xl md:text-2xl 2xl:text-3xl font-semibold ${item.color} transition-all duration-500 group-hover:scale-110`}>
                {item.value}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                {item.label}
              </p>
            </div>
          ))}
        </div>

        {/* ═══════════════════════ SEARCH ═══════════════════════ */}
        <div className="w-full max-w-[420px] relative">
          <div className="flex items-center gap-2 bg-white dark:bg-[#111827] border border-gray-200 dark:border-[#263244] focus-within:border-blue-400 dark:focus-within:border-blue-500/70 focus-within:ring-2 focus-within:ring-blue-500/10 rounded-xl px-3 h-[42px] shadow-sm transition-all duration-200">
            <Search size={16} className="text-purple-400" />
            <input
              type="text"
              placeholder="Search teams..."
              role="combobox"
              aria-label="Search teams"
              aria-autocomplete="list"
              aria-expanded={suggestionsOpen}
              aria-controls={suggestionsOpen ? "team-search-suggestions" : undefined}
              aria-activedescendant={suggestionsOpen && activeSuggestion ? `team-suggestion-${activeSuggestionId}` : undefined}
              onKeyDown={handleSearchKeyDown}
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setActiveSuggestionId(null);
                setShowSuggestions(true);
              }}
              onFocus={() => {
                if (searchTerm.trim().length > 0) setShowSuggestions(true);
              }}
              onBlur={() => {
                setShowSuggestions(false);
                setActiveSuggestionId(null);
              }}
              className="w-full text-sm outline-none bg-transparent text-gray-900 dark:text-gray-200 placeholder:text-gray-400 dark:placeholder:text-gray-500"
            />
          </div>

          {/* ── LIVE SUGGESTIONS DROPDOWN ── */}
          {suggestionsOpen && (
            <div ref={suggestionsRef} id="team-search-suggestions" role="listbox" aria-label="Matching teams" className="absolute top-full left-0 right-0 mt-2 w-full bg-white dark:bg-[#111827] border border-gray-200 dark:border-[#263244] rounded-xl shadow-[0_15px_35px_rgba(0,0,0,0.15)] max-h-[280px] overflow-y-auto z-40 animate-[fadeIn_.15s_ease]">
              {filteredTeams.length > 0 ? (
                suggestions.map((team) => (
                  <div
                    key={team.team_id}
                    id={`team-suggestion-${team.team_id}`}
                    role="option"
                    aria-selected={activeSuggestionId === team.team_id}
                    onMouseEnter={() => setActiveSuggestionId(team.team_id)}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => selectSuggestion(team)}
                    className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-gray-50 dark:hover:bg-[#1E293B] border-b border-gray-100 dark:border-[#1E293B] last:border-b-0 transition-colors ${activeSuggestionId === team.team_id ? "bg-purple-100 dark:bg-purple-900/40" : ""}`}
                  >
                    <div
                      className="w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-white text-[10px] font-bold"
                      style={{ background: getGradient(team.team_color, team.team_id) }}
                    >
                      {(team.team_name?.[0] ?? "?").toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-gray-900 dark:text-white truncate">
                        {team.team_name}
                      </p>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                        {team.project || team.department} · {team.members_count ?? 0} members
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="px-3 py-4 text-center text-xs text-gray-500 dark:text-gray-400">
                  No records found for "{searchTerm}".
                </div>
              )}
            </div>
          )}
        </div>

        {/* ═══════════════════════ TEAM GRID WITH PAGINATION ═══════════════════════ */}
        <div className="w-full">
          {loadingTeams ? (
            <div className="flex flex-col items-center justify-center gap-3 text-center h-[300px]">
              <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
              <p className="text-sm text-gray-500 dark:text-gray-400">Loading teams...</p>
            </div>

          ) : teamList.length === 0 ? (

            /* NO TEAMS EXIST */
            <div className="flex flex-col items-center justify-center gap-3 text-center h-[300px]">
              <div className="w-[48px] h-[48px] flex items-center justify-center rounded-full bg-gray-100 dark:bg-[#111827]">
                <UserCog className="text-gray-400" size={35} />
              </div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-300">No Teams Found</p>
              <p className="text-xs text-gray-400 dark:text-gray-500">No teams have been created yet.</p>
            </div>

          ) : hasSearchText && !hasSearchResults ? (

            /* SEARCH NO RESULTS */
            <div className="flex flex-col items-center justify-center gap-3 text-center h-[300px]">
              <div className="w-[48px] h-[48px] flex items-center justify-center rounded-full bg-gray-100 dark:bg-[#111827] border border-gray-200 dark:border-[#263244]">
                <Search className="text-gray-400" size={28} />
              </div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-300">No Records Found</p>
              <p className="text-xs text-gray-400 dark:text-gray-500">No teams found matching "{searchTerm}".</p>
            </div>

          ) : (
            <>
              {/* TEAM CARDS GRID */}
              <div
                className="grid gap-5 lg:gap-6"
                style={{
                  gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
                }}
              >
                {currentTeams.map((team, i) => (
                  <div
                    key={team.team_id ?? i}
                    style={{ animationDelay: `${i * 150}ms` }}
                    className="group w-full min-h-[300px] rounded-[16px] border border-gray-200 dark:border-[#263244] bg-white dark:bg-[#111827] overflow-hidden shadow-sm transition-all duration-500 ease-out hover:-translate-y-3 hover:scale-[1.015] hover:shadow-[0_25px_50px_rgba(0,0,0,0.12)] hover:border-blue-200 dark:hover:border-blue-500/40 animate-[fadeIn_.7s_ease]"
                  >
                    {/* ── CARD HEADER GRADIENT ── */}
                    <div
                      className="h-[90px] p-4 text-white flex flex-col justify-between"
                      style={{ background: getGradient(team.team_color, team.team_id) }}
                    >
                      <div className="flex justify-between items-center gap-2 min-w-0">
                        {/* Title + icon */}
                        <div className="flex items-center gap-2 min-w-0">
                          {TEAM_ICONS[i % TEAM_ICONS.length]}
                          <h3 title={team.team_name} className="min-w-0 truncate font-semibold text-[16px]">{team.team_name}</h3>
                        </div>

                        {/* Menu button - only show if user has any action access */}
                        {canManageTeam && (
                          <div
                            className="relative"
                            onKeyDown={(event) => {
                              if (event.key === "Escape" && openMenu === team.team_id) {
                                event.preventDefault();
                                event.stopPropagation();
                                setOpenMenu(null);
                                event.currentTarget.querySelector("button")?.focus();
                              }
                            }}
                          >
                            <button
                              type="button"
                              aria-label={`Team actions for ${team.team_name}`}
                              aria-expanded={openMenu === team.team_id}
                              onClick={() => setOpenMenu(openMenu === team.team_id ? null : team.team_id)}
                              className="w-[26px] h-[26px] shrink-0 flex items-center justify-center rounded-[10px] bg-white/10 backdrop-blur-sm hover:bg-white/20 transition-all duration-300 cursor-pointer"
                            >
                              <MoreVertical size={14} className="text-white" />
                            </button>

                            {openMenu === team.team_id && (
                              <div
                                className="absolute right-0 top-full mt-2 w-44 max-w-[calc(100vw-32px)] bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-gray-200 dark:border-slate-700 z-50 overflow-hidden"
                              >
                                {canEdit && (
                                  <button
                                    onClick={() => {
                                      // Open edit modal or assign leader
                                      openLeaderFor(team);
                                    }}
                                    className="w-full px-4 py-2.5 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center gap-2 text-slate-700 dark:text-slate-200 transition-colors"
                                  >
                                    <Edit size={15} />
                                    Assign Leader
                                  </button>
                                )}
                                {canDelete && (
                                  <button
                                    onClick={() => openDeleteFor(team)}
                                    className="w-full px-4 py-2.5 text-left text-sm hover:bg-red-50 dark:hover:bg-red-900/20 flex items-center gap-2 text-red-600 dark:text-red-400 transition-colors border-t border-gray-100 dark:border-slate-700"
                                  >
                                    <Trash2 size={15} />
                                    Delete Team
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <p className="text-xs opacity-90">
                        {team.members_count ?? 0} members · {team.active_tickets_count ?? 0} active tickets
                      </p>
                    </div>

                    {/* ── CARD BODY ── */}
                    <div className="p-4 space-y-3 transition-all duration-500">

                      {/* Description */}
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {team.description}
                      </p>

                      {/* Project / Department badge */}
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                          {team.project ? "Project:" : "Department:"}
                        </span>
                        <span className="px-2 py-1 text-xs rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
                          {team.project || team.department}
                        </span>
                      </div>

                      {/* Leader row */}
                      <div className="flex items-center gap-3 border border-yellow-300 dark:border-yellow-900/50 bg-yellow-50 dark:bg-yellow-950/20 rounded-xl px-4 py-3 transition-all duration-500 hover:scale-[1.02] hover:shadow-lg">
                        <Crown size={18} className="text-orange-500" />
                        <div className="w-10 h-10 rounded-full border-2 border-white dark:border-[#334155] bg-gray-200 dark:bg-[#334155] flex items-center justify-center">
                          <Crown size={14} className="text-orange-400" />
                        </div>
                        <div className="flex flex-col">
                          <p className="text-sm font-semibold text-gray-800 dark:text-white">
                            {team.team_lead_name ?? "No Leader Assigned"}
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            Team Leader
                          </p>
                        </div>
                      </div>

                      {/* Members avatars + View Members */}
                      <div className="flex items-center justify-between">
                        <div className="flex -space-x-2">
                          {Array.from({ length: Math.min(team.members_count ?? 0, 5) }).map((_, idx) => (
                            <div
                              key={idx}
                              className="w-6 h-6 rounded-full border border-white dark:border-[#263244] bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-white text-[9px] font-bold transition-all duration-300 hover:scale-125 hover:-translate-y-1 hover:z-20"
                            >
                              {idx + 1}
                            </div>
                          ))}
                          {(team.members_count ?? 0) > 5 && (
                            <div className="w-6 h-6 rounded-full border border-white dark:border-[#263244] bg-gray-600 flex items-center justify-center text-white text-[9px] font-bold">
                              +{team.members_count - 5}
                            </div>
                          )}
                        </div>

                        <button
                          onClick={() => openViewMembersFor(team)}
                          className="flex items-center gap-1 text-xs font-medium text-purple-600 dark:text-purple-400 hover:underline"
                        >
                          <span>View Members</span>
                          <ChevronRight size={14} />
                        </button>
                      </div>

                      {/* Action buttons - only show if user has edit permission */}
                      {canEdit && (
                        <div className="flex flex-col-reverse sm:flex-row gap-2 pt-2">
                          <button
                            onClick={() => openLeaderFor(team)}
                            className="flex-1 flex items-center justify-center gap-2 text-xs rounded-lg py-2 border border-purple-200 dark:border-purple-900/60 text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/20 transition-all duration-300 hover:bg-purple-100 hover:scale-[1.03] hover:-translate-y-1 hover:shadow-lg"
                          >
                            <Crown size={14} />
                            Assign Leader
                          </button>

                          <button
                            onClick={() => loadMembers(team)}
                            className="flex-1 flex items-center justify-center gap-2 text-xs rounded-lg py-2 border border-blue-200 dark:border-blue-900/60 text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/20 transition-all duration-300 hover:bg-blue-100 hover:scale-[1.03] hover:-translate-y-1 hover:shadow-lg"
                          >
                            <UserPlus size={14} />
                            Add Members
                          </button>
                        </div>

                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* ═══════════════════ PAGINATION CONTROLS ═══════════════════ */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between mt-6 px-4 py-3 bg-white dark:bg-[#111827] rounded-xl border border-gray-200 dark:border-[#263244] shadow-sm">
                  <div className="text-sm text-gray-500 dark:text-gray-400">
                    Showing <span className="font-semibold text-gray-700 dark:text-white">{startIndex + 1}</span> to{' '}
                    <span className="font-semibold text-gray-700 dark:text-white">{Math.min(endIndex, totalFilteredItems)}</span> of{' '}
                    <span className="font-semibold text-gray-700 dark:text-white">{totalFilteredItems}</span> teams
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={goToPreviousPage}
                      disabled={currentPage === 1}
                      className={`p-2 rounded-lg border border-gray-200 dark:border-[#263244] transition ${currentPage === 1
                        ? 'text-gray-300 dark:text-gray-600 cursor-not-allowed'
                        : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E293B]'
                        }`}
                    >
                      <ChevronLeft size={18} />
                    </button>

                    {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                      let pageNumber;
                      if (totalPages <= 5) {
                        pageNumber = i + 1;
                      } else if (currentPage <= 3) {
                        pageNumber = i + 1;
                      } else if (currentPage >= totalPages - 2) {
                        pageNumber = totalPages - 4 + i;
                      } else {
                        pageNumber = currentPage - 2 + i;
                      }

                      return (
                        <button
                          key={pageNumber}
                          onClick={() => goToPage(pageNumber)}
                          className={`w-9 h-9 rounded-lg text-sm font-medium transition ${currentPage === pageNumber
                            ? 'bg-blue-600 text-white'
                            : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E293B]'
                            }`}
                        >
                          {pageNumber}
                        </button>
                      );
                    })}

                    <button
                      onClick={goToNextPage}
                      disabled={currentPage === totalPages}
                      className={`p-2 rounded-lg border border-gray-200 dark:border-[#263244] transition ${currentPage === totalPages
                        ? 'text-gray-300 dark:text-gray-600 cursor-not-allowed'
                        : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E293B]'
                        }`}
                    >
                      <ChevronRightIcon size={18} />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

      </div>

      {/* ══════════════════ CREATE TEAM MODAL ══════════════════ */}
      {openModal && (
        // BUG_TM_018: Modal keyboard focus trap
        <ModalFocusTrap isOpen={openModal} onClose={closeCreateTeamModal}>
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-3 sm:p-4 md:p-6 overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div
              className="w-full max-w-[700px] max-h-[calc(100vh-24px)] sm:max-h-[calc(100vh-32px)] md:max-h-[90vh] overflow-y-auto overscroll-contain scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden bg-white dark:bg-[#111827] rounded-[16px] border border-gray-200 dark:border-[#263244] shadow-2xl p-4 sm:p-5 md:p-6 lg:p-7 space-y-4 sm:space-y-5"
              style={{ scrollBehavior: "smooth", WebkitOverflowScrolling: "touch" }}
            >
              {/* Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-lg">
                    <Users className="text-purple-600 dark:text-purple-400" size={18} />
                  </div>
                  <h2 className="text-[18px] font-semibold text-gray-900 dark:text-white">
                    Create New Team
                  </h2>
                </div>
                <button
                  onClick={closeCreateTeamModal}
                  className="text-gray-900 dark:text-gray-300 hover:text-gray-600 dark:hover:text-white"
                >
                  ✕
                </button>
              </div>

              {/* Form */}
              <div className="space-y-4">

                {/* Team scope: Project or Department */}
                <div>
                  <label className="text-sm text-gray-600 dark:text-gray-400">Create team for *</label>
                  <div className="mt-1 grid grid-cols-2 gap-1 p-1 rounded-xl bg-gray-100 dark:bg-[#0F172A] border border-gray-200 dark:border-[#263244]">
                    {[
                      { key: "project", label: "Project" },
                      { key: "department", label: "Department" },
                    ].map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => {
                          setTeamType(opt.key);
                          setProject("");
                          setDepartment("");
                          setErrors((prev) => ({ ...prev, project: "", department: "" }));
                        }}
                        className={`h-[34px] rounded-lg text-sm font-medium transition-all ${teamType === opt.key
                          ? "bg-white dark:bg-[#1A2942] text-blue-600 dark:text-blue-400 shadow-sm"
                          : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                          }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {teamType === "project" ? (
                  <div>
                    <label className="text-sm text-gray-600 dark:text-gray-400">Project *</label>
                    <select
                      value={project}
                      onChange={(e) => {
                        setProject(e.target.value);
                        setErrors({ ...errors, project: "" });
                      }}
                      className={`mt-1 w-full h-[42px] px-3 sm:px-4 rounded-xl border ${errors.project ? "border-red-500" : "border-gray-200 dark:border-[#263244]"
                        } bg-gray-50 dark:bg-[#0F172A] text-sm text-gray-900 dark:text-white outline-none focus:border-blue-400 dark:focus:border-blue-500/70 focus:ring-2 focus:ring-blue-500/10 transition-all`}
                    >
                      <option value="">Select Project</option>
                      {projects.map((item) => (
                        <option key={item.id} value={item.name}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                    {errors.project && (
                      <p className="text-xs text-red-500 mt-1">{errors.project}</p>
                    )}
                  </div>
                ) : (
                  <div>
                    <label className="text-sm text-gray-600 dark:text-gray-400">Department *</label>
                    <select
                      value={department}
                      onChange={(e) => {
                        setDepartment(e.target.value);
                        setErrors({ ...errors, department: "" });
                      }}
                      className={`mt-1 w-full h-[42px] px-3 sm:px-4 rounded-xl border ${errors.department ? "border-red-500" : "border-gray-200 dark:border-[#263244]"
                        } bg-gray-50 dark:bg-[#0F172A] text-sm text-gray-900 dark:text-white outline-none focus:border-blue-400 dark:focus:border-blue-500/70 focus:ring-2 focus:ring-blue-500/10 transition-all`}
                    >
                      <option value="">Select Department</option>
                      {departmentOptions.map((item) => (
                        <option key={item.id} value={item.name}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                    {errors.department && (
                      <p className="text-xs text-red-500 mt-1">{errors.department}</p>
                    )}
                  </div>
                )}

                {/* Team Name */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-sm text-gray-600 dark:text-gray-400">Team Name *</label>
                    <span className={`text-[11px] font-mono ${teamName.length >= 50 ? "text-red-500 font-bold" : "text-gray-400"}`}>
                      {teamName.length}/50
                    </span>
                  </div>
                  <input
                    value={teamName}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val.length <= 50) {
                        setTeamName(val);

                        if (val.length === 50) {
                          setErrors((prev) => ({
                            ...prev,
                            teamName: "Team name must be under 50 characters",
                          }));
                        } else {
                          setErrors((prev) => ({ ...prev, teamName: "" }));
                        }
                      }
                    }}
                    maxLength={50}
                    placeholder="e.g. Support Alpha"
                    className={`w-full h-[42px] px-3 sm:px-4 rounded-xl border ${errors.teamName ? "border-red-500 ring-2 ring-red-500/10" : "border-gray-200 dark:border-[#263244]"
                      } bg-gray-50 dark:bg-[#0F172A] text-sm text-gray-900 dark:text-white outline-none focus:border-blue-400 dark:focus:border-blue-500/70 transition-all`}
                  />
                  {errors.teamName && (
                    <p className="text-xs text-red-500 mt-1 font-medium">{errors.teamName}</p>
                  )}
                </div>

                {/* Description */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-sm text-gray-600 dark:text-gray-400">Description</label>
                    <span className={`text-[11px] font-mono ${description.length >= 500 ? "text-red-500 font-bold" : "text-gray-400"}`}>
                      {description.length}/500
                    </span>
                  </div>
                  <input
                    value={description}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val.length <= 500) {
                        setDescription(val);

                        if (val.length === 500) {
                          setErrors((prev) => ({
                            ...prev,
                            description: "Description must be under 500 characters",
                          }));
                        } else {
                          setErrors((prev) => ({ ...prev, description: "" }));
                        }
                      }
                    }}
                    maxLength={500}
                    placeholder="What does this team handle?"
                    className={`w-full h-[42px] px-3 sm:px-4 rounded-xl border ${errors.description ? "border-red-500 ring-2 ring-red-500/10" : "border-gray-200 dark:border-[#1E293B]"
                      } bg-gray-50 dark:bg-[#0F172A] text-sm text-gray-900 dark:text-white placeholder:text-gray-400 outline-none focus:border-blue-400 dark:focus:border-blue-500/70 transition-all`}
                  />
                  {errors.description && (
                    <p className="text-xs text-red-500 mt-1 font-medium">{errors.description}</p>
                  )}
                </div>
                {/* Team Color */}
                <div>
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Team Color</label>
                  <div className="flex gap-3 mt-2">
                    {COLOR_CLASSES.map((c, i) => (
                      <div
                        key={i}
                        onClick={() => setSelectedColor(i)}
                        className={`w-8 h-8 rounded-full cursor-pointer transition-all duration-200 ${c} ${selectedColor === i
                          ? "ring-4 ring-offset-2 dark:ring-offset-[#111827] ring-blue-400 scale-110"
                          : "hover:scale-105"
                          }`}
                      />
                    ))}
                  </div>
                </div>

                {/* Team Members */}
                <div>
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Team Members <span className="text-xs text-gray-500 font-normal ml-2">({createMemberIds.length} selected)</span>
                  </label>
                  <div className="mt-2 flex items-center gap-2 bg-white dark:bg-[#0F172A] border border-gray-200 dark:border-[#263244] focus-within:border-blue-400 dark:focus-within:border-blue-500/70 rounded-xl px-3 h-[38px] shadow-sm transition-all">
                    <Search size={14} className="text-purple-400" />
                    <input
                      type="text"
                      placeholder="Search users..."
                      value={createMemberSearch}
                      onChange={(e) => setCreateMemberSearch(e.target.value)}
                      className="w-full text-xs outline-none bg-transparent text-gray-900 dark:text-gray-200 placeholder:text-gray-400"
                    />
                  </div>
                  <div className="mt-3 space-y-2 pr-1">
                    {allUsers && allUsers.length > 0 ? (
                      allUsers
                        .filter((user) => {
                          const search = createMemberSearch.toLowerCase();
                          const name = (user.full_name || user.name || "").toLowerCase();
                          const email = (user.email || "").toLowerCase();
                          return name.includes(search) || email.includes(search);
                        })
                        .map((user, i) => {
                          const userId = user.id ?? user.user_id;
                          const isSelected = createMemberIds.includes(userId);
                          const displayName = user.full_name || user.name || "Unknown User";
                          return (
                            <button
                              key={userId ?? i}
                              type="button"
                              role="checkbox"
                              aria-checked={isSelected}
                              onClick={() => {
                                setCreateMemberIds((prev) =>
                                  prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
                                );
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  setCreateMemberIds((prev) =>
                                    prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
                                  );
                                }
                              }}
                              className={`w-full flex items-center justify-between gap-2 p-2.5 rounded-xl border cursor-pointer transition text-left ${isSelected
                                ? "border-blue-500 bg-blue-50 dark:bg-[#1A2942]"
                                : "border-gray-200 dark:border-[#1E293B] bg-gray-50 dark:bg-[#172033]"
                                }`}
                            >
                              <div className="flex items-center gap-3">
                                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-white text-[10px] font-bold">
                                  {displayName[0].toUpperCase()}
                                </div>
                                <div>
                                  <p className="text-xs font-medium text-gray-900 dark:text-white">
                                    {displayName}
                                  </p>
                                  <p className="text-[10px] text-gray-500 dark:text-gray-400">
                                    {formatUserMeta(user)}
                                  </p>
                                </div>
                              </div>
                              {isSelected && (
                                <div className="w-5 h-5 bg-blue-500 text-white flex items-center justify-center rounded-full">
                                  <Check size={12} strokeWidth={3} />
                                </div>
                              )}
                            </button>
                          );
                        })
                    ) : (
                      <div className="text-center py-4 text-sm text-gray-500 dark:text-gray-400">
                        No users found. Please add users first.
                      </div>
                    )}
                  </div>
                </div>

                {/* Leader note */}
                <div>
                  <label className="text-sm text-gray-600 dark:text-gray-400">
                    Team Leader (optional — assign after creation)
                  </label>
                  <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                    You can assign a leader from the team card after creating the team.
                  </p>
                </div>
              </div>

              {/* Footer */}
              <div className="flex flex-col-reverse sm:flex-row justify-between gap-2 sm:gap-3 pt-4 border-t border-gray-200 dark:border-[#263244]">
                <button
                  onClick={closeCreateTeamModal}
                  className="flex-1 h-[42px] rounded-xl border border-gray-200 dark:border-[#1E293B] bg-white dark:bg-[#172033] text-sm text-gray-600 dark:text-gray-300"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateTeam}
                  disabled={creating}
                  className="flex-1 h-[42px] rounded-xl bg-gradient-to-r from-blue-500 to-indigo-500 text-white text-sm font-medium shadow-[0_10px_25px_rgba(59,130,246,0.45)] hover:shadow-[0_12px_30px_rgba(59,130,246,0.55)] hover:-translate-y-[1px] transition-all duration-300 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {creating ? "Creating..." : "+ Create Team"}
                </button>
              </div>
            </div>
          </div>
        </ModalFocusTrap>
      )}

      {/* ══════════════════ DELETE MODAL ══════════════════ */}
      {openDeleteModal && (
        // BUG_TM_018: Modal keyboard focus trap
        <ModalFocusTrap isOpen={openDeleteModal} onClose={() => setOpenDeleteModal(false)}>
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-3 sm:p-4 md:p-6 overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="w-full max-w-[500px] max-h-[calc(100vh-24px)] sm:max-h-[calc(100vh-32px)] md:max-h-[90vh] overflow-y-auto overscroll-contain scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden bg-white dark:bg-[#111827] rounded-2xl shadow-xl p-4 sm:p-5 md:p-6 lg:p-7" style={{ scrollBehavior: "smooth", WebkitOverflowScrolling: "touch" }}>

              {/* Header */}
              <div className="flex justify-between items-start">
                <h2 className="text-red-500 dark:text-red-400 text-xl font-semibold">
                  Delete Team
                </h2>
                <button
                  onClick={() => setOpenDeleteModal(false)}
                  className="text-gray-400 hover:text-gray-700 dark:hover:text-white transition-colors"
                >
                  ✕
                </button>
              </div>

              {/* Subtext */}
              <p className="text-gray-500 dark:text-gray-400 mt-2 text-sm">
                Are you sure you want to delete the team{" "}
                <span className="font-semibold text-gray-900 dark:text-white">
                  "{deleteTarget?.team_name}"
                </span>
                ? This action cannot be undone.
              </p>

              {/* Actions */}
              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 sm:gap-3 mt-5 sm:mt-6">
                <button
                  onClick={() => setOpenDeleteModal(false)}
                  className="px-5 py-2 rounded-lg border border-gray-200 dark:border-[#1E293B] bg-white dark:bg-[#172033] text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E293B]"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteConfirm}
                  disabled={deleting}
                  className="px-5 py-2 rounded-lg bg-red-500 text-white hover:bg-red-600 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {deleting ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>
          </div>
        </ModalFocusTrap>
      )}

      {/* ══════════════════ DELETE SUCCESS BADGE ══════════════════ */}
      {showDeleteSuccess && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50">
          <div className="flex items-center gap-3 bg-white dark:bg-[#111827] border border-gray-200 dark:border-[#1E293B] shadow-[0_20px_40px_rgba(0,0,0,0.12)] rounded-xl px-5 py-3 min-w-[280px] animate-[popup_.4s_cubic-bezier(0.16,1,0.3,1)] transition-all duration-300 hover:scale-[1.02]">
            <div className="w-8 h-8 flex items-center justify-center rounded-full bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 font-bold">
              ✓
            </div>
            <p className="text-sm font-medium text-gray-800 dark:text-white">
              Team deleted successfully
            </p>
          </div>
        </div>
      )}

      {/* ══════════════════ MANAGE MEMBERS MODAL ══════════════════ */}
      {openMembersModal && (
        // BUG_TM_018: Modal keyboard focus trap
        <ModalFocusTrap isOpen={openMembersModal} onClose={() => setOpenMembersModal(false)}>
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-3 sm:p-4 md:p-6 overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="w-full max-w-[560px] max-h-[calc(100vh-24px)] sm:max-h-[calc(100vh-32px)] md:max-h-[90vh] overflow-y-auto overscroll-contain scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden bg-white dark:bg-[#111827] rounded-2xl shadow-xl p-4 sm:p-5 md:p-6 lg:p-7 space-y-4" style={{ scrollBehavior: "smooth", WebkitOverflowScrolling: "touch" }}>

              {/* Header */}
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-blue-100 dark:bg-blue-900/30">
                    <UserPlus className="text-blue-600" size={18} />
                  </div>
                  <div>
                    <h2 className="text-[15px] font-semibold text-gray-900 dark:text-white">
                      Manage Members
                    </h2>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">
                      {activeTeam?.team_name}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setOpenMembersModal(false)}
                  className="text-gray-400 hover:text-gray-600 text-lg"
                >
                  ✕
                </button>
              </div>

              {/* Info */}
              <div className="text-xs text-gray-500 dark:text-gray-400">
                Toggle members on or off. The team leader is always included and cannot be removed here.
              </div>

              {loadingMembers ? (
                <div className="flex items-center justify-center h-[120px]">
                  <div className="w-6 h-6 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
                </div>
              ) : (
                <>
                  {/* Count bar */}
                  <div className="flex justify-between items-center bg-blue-50 dark:bg-[#1A2942] border border-blue-200 dark:border-[#1E293B] px-4 py-2 rounded-xl text-sm">
                    <span>{selectedMemberIds.length} members selected</span>
                    <div className="flex gap-3 text-blue-600 dark:text-blue-400 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedMemberIds(allUsers.map((u) => u.id ?? u.user_id))
                        }
                        className="hover:underline focus:outline-none focus:ring-2 focus:ring-blue-400 rounded px-1"
                      >
                        All
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const lead = members.find((m) => m.is_team_lead);
                          setSelectedMemberIds(lead ? [lead.user_id] : []);
                        }}
                        className="hover:underline focus:outline-none focus:ring-2 focus:ring-blue-400 rounded px-1"
                      >
                        None
                      </button>
                    </div>
                  </div>

                  {/* Users list */}
                  <div className="space-y-3 pr-1">
                    {allUsers && allUsers.length > 0 ? (
                      // BUG_TM_019: Keyboard accessibility for member selection
                      // BUG_TM_022: No limitation - all users are displayed
                      allUsers.map((user, i) => {
                        const userId = user.id ?? user.user_id;
                        const isSelected = selectedMemberIds.includes(userId);
                        const memberRecord = members.find((m) => m.user_id === userId);
                        const isLead = memberRecord?.is_team_lead ?? false;
                        const displayName = user.full_name || user.name || "Unknown User";

                        return (
                          <button
                            key={userId ?? i}
                            type="button"
                            role="checkbox"
                            aria-checked={isSelected}
                            onClick={() => toggleMember(userId, isLead)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                toggleMember(userId, isLead);
                              }
                            }}
                            className={`w-full flex items-center justify-between p-3 rounded-xl border cursor-pointer transition text-left ${isSelected
                              ? "border-blue-500 bg-blue-50 dark:bg-[#1A2942]"
                              : "border-gray-200 dark:border-[#1E293B] bg-gray-50 dark:bg-[#172033]"
                              }`}
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-white text-xs font-bold">
                                {displayName[0].toUpperCase()}
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <p className="text-[13px] font-medium text-gray-900 dark:text-white">
                                    {displayName}
                                  </p>
                                  {isLead && (
                                    <span className="flex items-center gap-1 text-[10px] px-2 py-[2px] rounded-full bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400 font-medium">
                                      <Crown size={10} />
                                      Leader
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-gray-500 dark:text-gray-400">
                                  {formatUserMeta(user)}
                                </p>
                              </div>
                            </div>

                            {isSelected && (
                              <div className="w-6 h-6 bg-blue-500 text-white flex items-center justify-center rounded-full">
                                <Check size={14} strokeWidth={3} />
                              </div>
                            )}
                          </button>
                        );
                      })
                    ) : (
                      <div className="text-center py-4 text-sm text-gray-500 dark:text-gray-400">
                        No users available.
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* Footer */}
              <div className="flex flex-col-reverse sm:flex-row gap-3 pt-3">
                <button
                  onClick={() => setOpenMembersModal(false)}
                  className="flex-1 h-[42px] rounded-xl border border-gray-200 dark:border-[#1E293B] bg-white dark:bg-[#172033] text-gray-600 dark:text-gray-300"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveMembers}
                  disabled={savingMembers || loadingMembers || !canEdit}
                  className="flex-1 h-[42px] rounded-xl bg-blue-500 text-white shadow-[0_10px_25px_rgba(59,130,246,0.45)] hover:shadow-[0_12px_30px_rgba(59,130,246,0.55)] hover:-translate-y-[1px] transition-all duration-300 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <div className="flex items-center justify-center gap-2">
                    <UserCheck size={16} />
                    {savingMembers ? "Saving..." : "Save Members"}
                  </div>
                </button>
              </div>
            </div>
          </div>
        </ModalFocusTrap>
      )}

      {/* ══════════════════ ASSIGN LEADER MODAL ══════════════════ */}
      {openLeaderModal && (
        // BUG_TM_018: Modal keyboard focus trap
        <ModalFocusTrap isOpen={openLeaderModal} onClose={() => setOpenLeaderModal(false)}>
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4 overflow-y-auto">
            <div className="w-full max-w-[520px] max-h-[90vh] bg-white dark:bg-[#111827] rounded-2xl shadow-xl p-5 sm:p-6 space-y-4 flex flex-col overflow-hidden">
              {/* Header */}
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-orange-100 dark:bg-orange-900/30">
                    <Crown className="text-orange-500" size={16} />
                  </div>
                  <div>
                    <h2 className="text-[15px] font-semibold text-gray-900 dark:text-white">
                      Assign Team Leader
                    </h2>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">
                      {activeTeam?.team_name}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setOpenLeaderModal(false)}
                  className="text-gray-400 hover:text-gray-600 text-sm"
                >
                  ✕
                </button>
              </div>

              {/* Info */}
              <p className="text-[11px] text-gray-500 dark:text-gray-400">
                Select a member to become the new team leader. The previous leader remains a member.
              </p>

              {/* Current leader badge */}
              {(() => {
                const lead = getCurrentLead();
                return lead ? (
                  <div className="border border-orange-300 dark:border-orange-900 bg-orange-50 dark:bg-orange-900/20 rounded-lg p-2.5 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-gradient-to-br from-orange-400 to-red-500 flex items-center justify-center text-white text-xs font-bold">
                        {(lead.full_name ?? "?")[0].toUpperCase()}
                      </div>
                      <div>
                        <p className="text-[10px] text-orange-600 dark:text-orange-400 font-medium">
                          CURRENT LEADER
                        </p>
                        <p className="text-[13px] font-medium text-gray-500 dark:text-gray-400">
                          {lead.full_name}
                        </p>
                      </div>
                    </div>
                    <Crown size={14} className="text-orange-500" />
                  </div>
                ) : null;
              })()}

              {/* Select new leader */}
              <div className="space-y-2 min-h-0">
                <p className="text-[10px] text-gray-500 dark:text-gray-400 font-medium">
                  SELECT NEW LEADER
                </p>

                {members.length === 0 ? (
                  <p className="text-xs text-gray-400 text-center py-4">
                    No members in this team yet.
                  </p>
                ) : (
                  <div className="pr-1 space-y-2 max-h-[45vh] overflow-y-auto overscroll-contain">
                    {members.map((member) => {
                      const isSelected =
                        selectedLeaderMemberId === member.team_member_id;

                      return (
                        <button
                          key={member.team_member_id}
                          type="button"
                          onClick={() =>
                            setSelectedLeaderMemberId(member.team_member_id)
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedLeaderMemberId(member.team_member_id);
                            }
                          }}
                          className={`w-full flex items-center justify-between p-2.5 rounded-lg border cursor-pointer transition text-left ${isSelected
                            ? "border-orange-500 dark:border-orange-400 bg-orange-50 dark:bg-orange-900/20"
                            : "border-gray-200 dark:border-[#1E293B] bg-gray-50 dark:bg-[#172033]"
                            }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-7 h-7 shrink-0 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-white text-xs font-bold">
                              {(member.full_name ?? "?")[0].toUpperCase()}
                            </div>

                            <div className="min-w-0">
                              <p className="text-[13px] font-medium text-gray-800 dark:text-white truncate">
                                {member.full_name}
                              </p>

                              <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                                {member.department ?? member.role ?? ""}
                              </p>
                            </div>
                          </div>

                          {isSelected ? (
                            <Crown
                              size={14}
                              className="text-orange-500 shrink-0"
                            />
                          ) : (
                            <div className="w-4 h-4 border rounded-full shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="flex flex-col-reverse sm:flex-row gap-2 pt-2 shrink-0 bg-white dark:bg-[#111827]">
                <button
                  onClick={() => setOpenLeaderModal(false)}
                  className="flex-1 h-[36px] rounded-lg border border-gray-200 dark:border-[#1E293B] bg-white dark:bg-[#172033] text-gray-700 dark:text-gray-300 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAssignLeader}
                  disabled={assigningLeader || !selectedLeaderMemberId || !canEdit}
                  className="flex-1 h-[36px] rounded-lg bg-gradient-to-r from-orange-400 to-orange-600 text-white text-[13px] font-medium flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <Crown size={14} />
                  {assigningLeader ? "Assigning..." : "Assign Leader"}
                </button>
              </div>
            </div>
          </div>
        </ModalFocusTrap>
      )}

      {/* ══════════════════ VIEW MEMBERS MODAL ══════════════════ */}
      {openViewMembersModal && (
        // BUG_TM_018: Modal keyboard focus trap
        <ModalFocusTrap isOpen={openViewMembersModal} onClose={() => setOpenViewMembersModal(false)}>
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-3 sm:p-4 md:p-6 overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="w-full max-w-[520px] max-h-[90vh] overflow-y-auto overscroll-contain scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden bg-white dark:bg-[#111827] rounded-2xl shadow-xl p-4 sm:p-5 md:p-6 lg:p-7 space-y-4" style={{ scrollBehavior: "smooth", WebkitOverflowScrolling: "touch" }}>

              {/* Header */}
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-purple-100 dark:bg-purple-900/30">
                    <Users className="text-purple-600" size={18} />
                  </div>
                  <div>
                    <h2 className="text-[15px] font-semibold text-gray-900 dark:text-white">
                      Team Members
                    </h2>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">
                      {viewMembersTeam?.team_name}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setOpenViewMembersModal(false)}
                  className="text-gray-400 hover:text-gray-600 text-lg"
                >
                  ✕
                </button>
              </div>

              {/* Count bar */}
              {!loadingViewMembers && (
                <div className="flex items-center bg-purple-50 dark:bg-[#1A2942] border border-purple-200 dark:border-[#1E293B] px-4 py-2 rounded-xl text-sm text-purple-700 dark:text-purple-300">
                  <Users size={14} className="mr-2" />
                  {viewMembersList.length} member{viewMembersList.length !== 1 ? "s" : ""} in this team
                </div>
              )}

              {/* Member list */}
              {loadingViewMembers ? (
                <div className="flex items-center justify-center h-[120px]">
                  <div className="w-6 h-6 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
                </div>
              ) : viewMembersList.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <div className="w-12 h-12 flex items-center justify-center rounded-full bg-gray-100 dark:bg-[#172033] mb-2">
                    <UserCog className="text-gray-400" size={24} />
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">No members in this team yet.</p>
                </div>
              ) : (
                <div className="space-y-2 pr-1">
                  {viewMembersList.map((member, i) => (
                    <div
                      key={member.team_member_id ?? i}
                      className="flex items-center justify-between p-3 rounded-xl border border-gray-200 dark:border-[#1E293B] bg-gray-50 dark:bg-[#172033]"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-white text-xs font-bold">
                          {(member.full_name ?? "?")[0].toUpperCase()}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-[13px] font-medium text-gray-900 dark:text-white">
                              {member.full_name}
                            </p>
                            {member.is_team_lead && (
                              <span className="flex items-center gap-1 text-[10px] px-2 py-[2px] rounded-full bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400 font-medium">
                                <Crown size={10} />
                                Leader
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-gray-500 dark:text-gray-400">
                            {member.department ?? member.role ?? ""}
                            {member.email ? ` · ${member.email}` : ""}
                          </p>
                        </div>
                      </div>
                      <div className={`w-2 h-2 rounded-full ${member.is_team_lead ? "bg-orange-400" : "bg-blue-400"}`} />
                    </div>
                  ))}
                </div>
              )}

              {/* Footer */}
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setOpenViewMembersModal(false)}
                  className="flex-1 h-[42px] rounded-xl border border-gray-200 dark:border-[#1E293B] bg-white dark:bg-[#172033] text-gray-600 dark:text-gray-300 text-sm hover:bg-gray-50 dark:hover:bg-[#1E293B] transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </ModalFocusTrap>
      )}

    </div>

  );
}
