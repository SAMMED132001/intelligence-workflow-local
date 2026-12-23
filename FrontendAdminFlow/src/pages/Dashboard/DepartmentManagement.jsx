import React, { useEffect, useRef, useState } from "react";
import api from "../../utils/axiosConfig";
import toast from "../../components/toast";
import useStatusFilter from "../../hooks/useStatusFilter";
import {
  formatProjectDate as formatDate,
  hasProjectUpdate,
  parseProjectDate,
} from "../../utils/projectDates";
import {
  Building2,
  Calendar,
  Search,
  Plus,
  Edit,
  Trash2,
  X,
  ChevronDown,
  Users,
  Shield,
  Save,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

// Updated to match backend routes (without /api prefix)
const departmentService = {
  getDepartments: () => api.get("/departments"),
  getPermissions: () => api.get("/departments/permissions"),
  createDepartment: (data) => api.post("/departments", data),
  updateDepartment: (id, data) => api.put(`/departments/${id}`, data),
  deleteDepartment: (id) => api.delete(`/departments/${id}`),
  getDepartmentCount: () => api.get("/departments/count"),
};

export default function DepartmentManagement() {
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [permissions, setPermissions] = useState({
    can_view: true,
    can_create: false,
    can_edit: false,
    can_delete: false,
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [createdDateFilter, setCreatedDateFilter] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [departmentToDelete, setDepartmentToDelete] = useState(null);
  const [statusFilter, setStatusFilter] = useStatusFilter(
    "iwf_departments_status_filter",
  );
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    inactive: 0,
  });

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(5);

  // Form state - simplified without priority levels
  const [formData, setFormData] = useState({
    user_id: 1,
    department_name: "",
    description: "",
    status: "active",
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const canCreate = Boolean(permissions.can_create);
  const canEdit = Boolean(permissions.can_edit);
  const canDelete = Boolean(permissions.can_delete);
  const hasActionAccess = canEdit || canDelete;

  // Load departments
  useEffect(() => {
    loadPermissions();
    loadDepartments();
  }, []);

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, createdDateFilter]);

  const loadDepartments = async () => {
    try {
      setLoading(true);
      const response = await departmentService.getDepartments();
      const data = response.data;

      const total = data.length;
      const active = data.filter((d) => d.status !== "inactive").length;
      const inactive = data.filter((d) => d.status === "inactive").length;

      setStats({ total, active, inactive });
      setDepartments(data);
    } catch (error) {
      console.error("Failed to load departments:", error);
      toast.error("Failed to load departments");
    } finally {
      setLoading(false);
    }
  };

  const loadPermissions = async () => {
    try {
      const response = await departmentService.getPermissions();
      setPermissions(response.data);
    } catch (error) {
      console.error("Failed to load department permissions:", error);
      setPermissions({
        can_view: true,
        can_create: false,
        can_edit: false,
        can_delete: false,
      });
    }
  };

  const handleCreateDepartment = async () => {
    if (!canCreate && !editingDepartment) {
      toast.error(
        "You do not have create permission for Department Management",
      );
      return;
    }

    if (editingDepartment && !canEdit) {
      toast.error("You do not have edit permission for Department Management");
      return;
    }

    const deptName = formData.department_name.trim();
    if (!deptName) {
      setFormError("Department name is required");
      return;
    }

    if (deptName.length > 50) {
      setFormError("Department name cannot exceed 50 characters.");
      return;
    }

    if (!/^[a-zA-Z\s]+$/.test(deptName)) {
      setFormError(
        "Department name should contain only alphabetic characters and spaces.",
      );
      return;
    }

    const deptDesc = formData.description?.trim() || "";
    if (!deptDesc) {
      setFormError("Description is required");
      return;
    }

    if (deptDesc && deptDesc.length > 100) {
      setFormError("Description cannot exceed 100 characters.");
      return;
    }

    if (deptDesc && !/^[a-zA-Z\s]+$/.test(deptDesc)) {
      setFormError(
        "Description should contain only alphabetic characters and spaces.",
      );
      return;
    }

    try {
      setSubmitting(true);
      setFormError("");

      const payload = {
        user_id: 1,
        department_name: formData.department_name,
        description: formData.description,
        low_priority_level: "Junior",
        medium_priority_level: "Mid",
        high_priority_level: "Senior",
        status: formData.status,
      };

      if (editingDepartment) {
        await departmentService.updateDepartment(editingDepartment.id, payload);
        toast.success("Department updated successfully");
      } else {
        await departmentService.createDepartment(payload);
        toast.success("Department created successfully");
      }

      setShowModal(false);
      resetForm();
      await loadDepartments();
    } catch (error) {
      console.error("Failed to save department:", error);
      setFormError(
        error?.response?.data?.detail || "Failed to save department",
      );
      toast.error(error?.response?.data?.detail || "Failed to save department");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteDepartment = async () => {
    if (!canDelete) {
      toast.error(
        "You do not have delete permission for Department Management",
      );
      return;
    }

    if (!departmentToDelete) return;

    try {
      await departmentService.deleteDepartment(departmentToDelete.id);
      toast.success("Department deleted successfully");
      setShowDeleteModal(false);
      setDepartmentToDelete(null);
      await loadDepartments();
    } catch (error) {
      console.error("Failed to delete department:", error);
      toast.error(
        error?.response?.data?.detail || "Failed to delete department",
      );
    }
  };

  const resetForm = () => {
    setFormData({
      user_id: 1,
      department_name: "",
      description: "",
      status: "active",
    });
    setEditingDepartment(null);
    setFormError("");
  };

  const openEditModal = (department) => {
    if (!canEdit) {
      toast.error("You do not have edit permission for Department Management");
      return;
    }

    setEditingDepartment(department);
    setFormData({
      user_id: department.user_id || 1,
      department_name: department.department_name,
      description: department.description || "",
      status: department.status || "active",
    });
    setShowModal(true);
  };

  const openCreateModal = () => {
    if (!canCreate) {
      toast.error(
        "You do not have create permission for Department Management",
      );
      return;
    }

    resetForm();
    setShowModal(true);
  };

  // Filter departments
  const filteredDepartments = departments.filter((dept) => {
    const matchesSearch =
      dept.department_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      dept.description?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus =
      statusFilter === "All Status" ||
      (statusFilter === "Active" && dept.status !== "inactive") ||
      (statusFilter === "Inactive" && dept.status === "inactive");

    const createdDate = parseProjectDate(dept.created_at || dept.createdAt);
    const localCreatedDate = createdDate
      ? `${createdDate.getFullYear()}-${String(createdDate.getMonth() + 1).padStart(2, "0")}-${String(createdDate.getDate()).padStart(2, "0")}`
      : "";
    const matchesCreatedDate =
      !createdDateFilter || localCreatedDate === createdDateFilter;

    return matchesSearch && matchesStatus && matchesCreatedDate;
  });

  // Pagination logic
  const totalFilteredItems = filteredDepartments.length;
  const totalPages = Math.ceil(totalFilteredItems / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, totalFilteredItems);
  const currentDepartments = filteredDepartments.slice(startIndex, endIndex);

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

  return (
    <div className="w-full min-h-full bg-[#F8F9FC] dark:bg-[#0F172A] p-3 sm:p-4 lg:p-5 overflow-x-hidden">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 sm:mb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Building2 className="text-purple-600 dark:text-purple-400" />
            Department Management
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Manage departments and team organization
          </p>
        </div>
        {canCreate && (
          <button
            onClick={openCreateModal}
            className="w-full sm:w-auto justify-center px-4 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg flex items-center gap-2 transition-colors shrink-0"
          >
            <Plus size={18} />
            New Department
          </button>
        )}
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 mb-5 sm:mb-6">
        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 sm:p-5 border border-slate-200 dark:border-slate-700 shadow-sm transition-colors duration-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Total Departments
              </p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {stats.total}
              </h3>
            </div>
            <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/30 rounded-lg flex items-center justify-center">
              <Building2
                size={20}
                className="text-purple-600 dark:text-purple-400"
              />
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 sm:p-5 border border-slate-200 dark:border-slate-700 shadow-sm transition-colors duration-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Active Departments
              </p>
              <h3 className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                {stats.active}
              </h3>
            </div>
            <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-900/30 rounded-lg flex items-center justify-center">
              <Users
                size={20}
                className="text-emerald-600 dark:text-emerald-400"
              />
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 sm:p-5 border border-slate-200 dark:border-slate-700 shadow-sm transition-colors duration-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Inactive Departments
              </p>
              <h3 className="text-2xl font-bold text-red-500 dark:text-red-400 mt-1">
                {stats.inactive}
              </h3>
            </div>
            <div className="w-10 h-10 bg-red-100 dark:bg-red-900/30 rounded-lg flex items-center justify-center">
              <Shield size={20} className="text-red-500 dark:text-red-400" />
            </div>
          </div>
        </div>
      </div>

      {/* Search and Filter */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-3 sm:p-4 mb-4 sm:mb-5 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3 lg:gap-4">
          {/* Search */}
          <div className="relative flex-1">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500"
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search departments by name, description..."
              className="w-full h-10 pl-10 pr-4 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-all"
            />
          </div>

          {/* Status Filter */}
          <div className="relative w-full lg:w-auto">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full lg:w-auto h-10 pl-4 pr-10 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white appearance-none cursor-pointer focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-all"
            >
              <option value="All Status">All Status</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
            <ChevronDown
              size={16}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 pointer-events-none"
            />
          </div>

          {/* Items Per Page */}
          <div className="relative w-full lg:w-auto">
            <select
              value={itemsPerPage}
              onChange={(e) => {
                setItemsPerPage(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="w-full lg:w-auto h-10 pl-4 pr-10 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white appearance-none cursor-pointer focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-all"
            >
              <option value={5}>5 per page</option>
              <option value={10}>10 per page</option>
              <option value={25}>25 per page</option>
              <option value={50}>50 per page</option>
            </select>
            <ChevronDown
              size={16}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 pointer-events-none"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 mt-3 pt-3 border-t border-slate-100 dark:border-slate-700">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Showing{" "}
            <span className="font-semibold text-purple-600 dark:text-purple-400">
              {totalFilteredItems === 0 ? 0 : startIndex + 1}
            </span>{" "}
            to{" "}
            <span className="font-semibold text-purple-600 dark:text-purple-400">
              {Math.min(endIndex, totalFilteredItems)}
            </span>{" "}
            of{" "}
            <span className="font-semibold text-purple-600 dark:text-purple-400">
              {totalFilteredItems}
            </span>{" "}
            departments
          </p>
          <button
            onClick={() => {
              setSearchTerm("");
              setStatusFilter("All Status");
              setCreatedDateFilter("");
              setItemsPerPage(5);
              setCurrentPage(1);
            }}
            className="text-sm text-purple-600 dark:text-purple-400 hover:text-purple-700 dark:hover:text-purple-300 font-medium"
          >
            Clear Filter
          </button>
        </div>
      </div>

      {/* Table - Removed Priority Levels Column */}
      <div className="w-full bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
        <div className="w-full overflow-x-auto overflow-y-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <table className="w-full min-w-[960px] table-fixed border-collapse">
            <thead className="bg-slate-50 dark:bg-slate-800/50">
              <tr>
                <th className="w-[24%] px-4 sm:px-6 py-3.5 text-left align-top text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider whitespace-nowrap">
                  Department Name
                </th>
                <th className="w-[24%] px-4 sm:px-6 py-3.5 text-left align-top text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider whitespace-nowrap">
                  Description
                </th>
                <th className="w-[16%] px-4 sm:px-6 py-3.5 text-left align-top text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider whitespace-nowrap">
                  Status
                </th>
                <th className="w-[22%] px-4 sm:px-6 py-3.5 text-left align-top text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    <label htmlFor="department-created-date">Created</label>
                    <button
                      type="button"
                      aria-label="Choose created date"
                      onClick={() => {
                        const dateInput = document.getElementById("department-created-date");
                        if (dateInput?.showPicker) dateInput.showPicker();
                        else dateInput?.focus();
                      }}
                      className="flex h-6 w-6 items-center justify-center rounded-md text-purple-600 transition-colors hover:bg-purple-100 focus:outline-none focus:ring-2 focus:ring-purple-500 dark:text-purple-300 dark:hover:bg-purple-900/50"
                      title={createdDateFilter || "Choose created date"}
                    >
                      <Calendar size={16} aria-hidden="true" />
                    </button>
                  </div>
                  <input
                    id="department-created-date"
                    type="date"
                    aria-label="Filter departments by created date"
                    value={createdDateFilter}
                    onChange={(e) => setCreatedDateFilter(e.target.value)}
                    className="sr-only"
                    tabIndex={-1}
                  />
                  <div className="mt-1 h-5 normal-case tracking-normal">
                    {createdDateFilter && (
                    <button
                      type="button"
                      onClick={() => setCreatedDateFilter("")}
                      className="text-xs font-medium normal-case tracking-normal text-purple-600 dark:text-purple-400 hover:underline"
                    >
                      Clear Filter
                    </button>
                    )}
                  </div>
                </th>
                {hasActionAccess && (
                  <th className="w-[14%] px-4 sm:px-6 py-3.5 text-right align-top text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider whitespace-nowrap">
                    Actions
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {currentDepartments.length === 0 ? (
                <tr>
                  <td
                    colSpan={hasActionAccess ? 5 : 4}
                    className="px-6 py-16 text-center align-middle"
                  >
                    <Building2
                      size={48}
                      className="mx-auto text-slate-300 dark:text-slate-600 mb-3"
                    />
                    <p className="text-lg font-medium text-slate-500 dark:text-slate-400">
                      No departments found
                    </p>
                    <p className="text-sm text-slate-400 dark:text-slate-500 mt-1">
                      {searchTerm || statusFilter !== "All Status" || createdDateFilter
                        ? "Try adjusting or clearing your filters"
                        : "Create your first department to get started"}
                    </p>
                  </td>
                </tr>
              ) : (
                currentDepartments.map((department, index) => (
                  <tr
                    key={department.id}
                    className="h-[72px] hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="px-4 sm:px-6 py-4 min-h-[72px] align-middle">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                          <Building2
                            size={16}
                            className="text-purple-600 dark:text-purple-400"
                          />
                        </div>
                        <span className="font-medium text-slate-900 dark:text-white truncate">
                          {department.department_name}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 sm:px-6 py-4 min-h-[72px] align-middle">
                      <p className="text-sm text-slate-600 dark:text-slate-300 truncate max-w-full">
                        {department.description || "No description"}
                      </p>
                    </td>
                    <td className="px-4 sm:px-6 py-4 min-h-[72px] align-middle">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                          department.status !== "inactive"
                            ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300"
                            : "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            department.status !== "inactive"
                              ? "bg-emerald-500"
                              : "bg-red-500"
                          }`}
                        />
                        {department.status !== "inactive"
                          ? "Active"
                          : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 sm:px-6 py-4 min-h-[72px] align-middle">
                      <div className="flex flex-col">
                        <span className="text-sm text-slate-600 dark:text-slate-300 flex items-center gap-1">
                          <Calendar
                            size={14}
                            className="text-slate-400 dark:text-slate-500 flex-shrink-0"
                          />
                          <span className="text-xs">
                            {formatDate(
                              department.created_at || department.createdAt,
                            )}
                          </span>
                        </span>
                        {hasProjectUpdate(department) && (
                          <span className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                            Updated:{" "}
                            {formatDate(
                              department.updated_at || department.updatedAt,
                            )}
                          </span>
                        )}
                      </div>
                    </td>
                    {hasActionAccess && (
                      <td className="px-4 sm:px-6 py-4 min-h-[72px] text-right align-middle">
                        <div className="flex items-center justify-end gap-1">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEditModal(department)}
                              className="text-black dark:text-slate-200 transition p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                              title="Edit"
                              aria-label={`Edit ${department.department_name}`}
                            >
                              <Edit size={16} />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => {
                                setDepartmentToDelete(department);
                                setShowDeleteModal(true);
                              }}
                              className="text-red-600 dark:text-red-400 transition p-1.5 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"
                              title="Delete"
                              aria-label={`Delete ${department.department_name}`}
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between px-4 py-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700">
          <div className="text-sm text-slate-500 dark:text-slate-400">
            Showing{" "}
            <span className="font-semibold text-slate-700 dark:text-white">
              {startIndex + 1}
            </span>{" "}
            to{" "}
            <span className="font-semibold text-slate-700 dark:text-white">
              {Math.min(endIndex, totalFilteredItems)}
            </span>{" "}
            of{" "}
            <span className="font-semibold text-slate-700 dark:text-white">
              {totalFilteredItems}
            </span>{" "}
            departments
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={goToPreviousPage}
              disabled={currentPage === 1}
              className={`p-2 rounded-lg border border-slate-200 dark:border-slate-700 transition ${
                currentPage === 1
                  ? "text-slate-300 dark:text-slate-600 cursor-not-allowed"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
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
                  className={`w-9 h-9 rounded-lg text-sm font-medium transition ${
                    currentPage === pageNumber
                      ? "bg-purple-600 text-white"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  {pageNumber}
                </button>
              );
            })}

            <button
              onClick={goToNextPage}
              disabled={currentPage === totalPages}
              className={`p-2 rounded-lg border border-slate-200 dark:border-slate-700 transition ${
                currentPage === totalPages
                  ? "text-slate-300 dark:text-slate-600 cursor-not-allowed"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      )}

      {/* CREATE/EDIT MODAL - Without Priority Levels */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-y-auto overscroll-contain">
          <div className="bg-white dark:bg-[#0F172A] w-full max-w-[560px] max-h-[calc(100vh-24px)] sm:max-h-[calc(100vh-32px)] md:max-h-[90vh] rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl relative overflow-hidden flex flex-col">
            {/* Header */}
            <div className="px-6 pt-5 pb-3 border-b border-slate-200 dark:border-slate-700">
              <div className="flex justify-between items-start">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    {editingDepartment
                      ? "Edit Department"
                      : "Create New Department"}
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    {editingDepartment
                      ? "Update department details and status"
                      : "Add a new department to your organization"}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setShowModal(false);
                    resetForm();
                  }}
                  className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                >
                  <X size={20} className="text-slate-500 dark:text-slate-400" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="px-4 sm:px-6 py-4 sm:py-5 overflow-y-auto flex-1 overscroll-contain scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {formError && (
                <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex items-center gap-2 text-red-600 dark:text-red-400 text-sm">
                  <AlertCircle size={16} />
                  {formError}
                </div>
              )}

              <div className="space-y-4">
                {/* Department Name */}
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                    Department Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={50}
                    value={formData.department_name}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        department_name: e.target.value,
                      })
                    }
                    className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-all"
                    placeholder="e.g., Engineering, Marketing, Sales"
                  />
                </div>

                {/* Description */}
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                    Description <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    required
                    maxLength={100}
                    value={formData.description}
                    onChange={(e) =>
                      setFormData({ ...formData, description: e.target.value })
                    }
                    rows={3}
                    className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-all resize-none"
                    placeholder="Brief description of the department's purpose"
                  />
                </div>

                {/* Status Dropdown */}
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                    Status
                  </label>
                  <div className="relative">
                    <select
                      value={formData.status}
                      onChange={(e) =>
                        setFormData({ ...formData, status: e.target.value })
                      }
                      className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white appearance-none focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-all cursor-pointer"
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                    <ChevronDown
                      size={18}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 pointer-events-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-4 sm:px-6 py-4 border-t border-slate-200 dark:border-slate-700 flex flex-col-reverse sm:flex-row justify-end gap-2 sm:gap-3 bg-slate-50 dark:bg-slate-800/50">
              <button
                onClick={() => {
                  setShowModal(false);
                  resetForm();
                }}
                className="px-5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors font-medium text-sm"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateDepartment}
                disabled={submitting || !formData.department_name.trim()}
                className="px-5 py-2 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-medium text-sm hover:shadow-lg hover:shadow-purple-200 dark:hover:shadow-purple-900/30 transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                    {editingDepartment ? "Updating..." : "Creating..."}
                  </>
                ) : (
                  <>
                    <Save size={16} />
                    {editingDepartment
                      ? "Update Department"
                      : "Create Department"}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {showDeleteModal && departmentToDelete && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-y-auto overscroll-contain">
          <div className="bg-white dark:bg-[#0F172A] w-full max-w-[440px] max-h-[calc(100vh-32px)] overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl p-6 relative">
            <button
              onClick={() => {
                setShowDeleteModal(false);
                setDepartmentToDelete(null);
              }}
              className="absolute top-4 right-4 p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              <X size={18} className="text-slate-500 dark:text-slate-400" />
            </button>

            <div className="text-center">
              <div className="w-14 h-14 mx-auto bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mb-4">
                <Trash2 size={28} className="text-red-500 dark:text-red-400" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
                Delete Department
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
                Are you sure you want to delete the department{" "}
                <span className="font-semibold text-slate-900 dark:text-white">
                  "{departmentToDelete.department_name}"
                </span>
                ? This action cannot be undone.
              </p>
              <div className="flex gap-3 justify-center">
                <button
                  onClick={() => {
                    setShowDeleteModal(false);
                    setDepartmentToDelete(null);
                  }}
                  className="px-5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors font-medium text-sm"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteDepartment}
                  className="px-5 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white font-medium text-sm transition-colors shadow-lg shadow-red-200 dark:shadow-red-900/30"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
