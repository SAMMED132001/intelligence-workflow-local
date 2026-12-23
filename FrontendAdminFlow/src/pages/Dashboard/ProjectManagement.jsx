import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  FolderOpen,
  Plus,
  Search,
  Edit,
  Trash2,
  CheckCircle2,
  XCircle,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Calendar,
  X,
  AlertCircle
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useSearchParams } from 'react-router-dom';
import api from '../../utils/axiosConfig';
import toast from '../../components/toast';
import useStatusFilter from '../../hooks/useStatusFilter';
import { formatProjectDate, hasProjectUpdate } from '../../utils/projectDates';

const Projects = () => {
  const [projects, setProjects] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [permissions, setPermissions] = useState({
    can_view: true,
    can_create: false,
    can_edit: false,
    can_delete: false,
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useStatusFilter('iwf_projects_status_filter');
  const [showModal, setShowModal] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [isFirstLoad, setIsFirstLoad] = useState(true);

  // Ref for search input to maintain focus
  const searchInputRef = useRef(null);
  // Ref to track if search is being typed
  const isTypingRef = useRef(false);
  // Ref to prevent multiple API calls
  const isMountedRef = useRef(true);
  const requestIdRef = useRef(0);

  // Validation errors state
  const [validationErrors, setValidationErrors] = useState({
    name: '',
    description: '',
  });

  // Pagination state
  // Keep the selected page in the URL so refresh and browser navigation
  // restore the same page before the first project request is made.
  const [searchParams, setSearchParams] = useSearchParams();
  const pageParam = searchParams.get('page');
  const parsedPage = Number(pageParam);
  const currentPage = /^\d+$/.test(pageParam || '') &&
    Number.isSafeInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
  const setCurrentPage = useCallback((page) => {
    setSearchParams((previousParams) => {
      const nextParams = new URLSearchParams(previousParams);
      nextParams.set('page', String(page));
      return nextParams;
    }, { replace: true });
  }, [setSearchParams]);
  const [itemsPerPage] = useState(5);
  const [totalItems, setTotalItems] = useState(0);

  // Search debounce ref
  const searchTimeoutRef = useRef(null);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    department_id: '',
    status: 'Active'
  });

  const getCurrentUserId = () => {
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      return user.id || null;
    } catch (error) {
      console.error('Error getting user:', error);
      return null;
    }
  };

  const canCreate = Boolean(permissions.can_create);
  const canEdit = Boolean(permissions.can_edit);
  const canDelete = Boolean(permissions.can_delete);
  const hasActionAccess = canEdit || canDelete;

  // Enhanced Validation functions
  const validateName = (name) => {
    if (!name || name.trim() === '') {
      return 'Project name is required';
    }
    const trimmed = name.trim();
    if (trimmed.length < 3) {
      return 'Project name must be at least 3 characters';
    }
    if (trimmed.length > 100) {
      return 'Project name must not exceed 100 characters';
    }
    // Allow only letters, spaces, hyphens, and apostrophes (no numbers)
    if (!/^[a-zA-Z\s\-']+$/.test(trimmed)) {
      return 'Project name should only contain letters, spaces, hyphens, and apostrophes';
    }
    return '';
  };

  const validateDescription = (description) => {
    if (!description || description.trim() === '') {
      return ''; // Optional field
    }
    const trimmed = description.trim();
    if (trimmed.length > 500) {
      return 'Description must not exceed 500 characters';
    }
    // Allow letters, numbers, spaces, and common punctuation
    if (!/^[a-zA-Z0-9\s\-',.!?()]+$/.test(trimmed)) {
      return 'Description contains invalid characters';
    }
    // Prevent pure numbers
    if (/^[0-9\s]+$/.test(trimmed)) {
      return 'Description should contain meaningful text, not just numbers';
    }
    return '';
  };

  const validateForm = () => {
    const nameError = validateName(formData.name);
    const descriptionError = validateDescription(formData.description);

    setValidationErrors({
      name: nameError,
      description: descriptionError,
    });

    return !nameError && !descriptionError;
  };

  const handleFormChange = (field, value) => {
    setFormData({ ...formData, [field]: value });

    // Clear validation error on change
    if (field === 'name') {
      setValidationErrors(prev => ({ ...prev, name: '' }));
    }
    if (field === 'description') {
      setValidationErrors(prev => ({ ...prev, description: '' }));
    }
  };

  // Load projects from API with pagination
  const loadProjects = useCallback(async (searchValue = null, page = currentPage, status = statusFilter) => {
    // Skip if component is unmounted
    if (!isMountedRef.current) return;
    const requestId = ++requestIdRef.current;
    let correctingPage = false;

    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.append('page', page);
      params.append('include_total', 'true');
      params.append('limit', itemsPerPage);

      const searchTermToUse = searchValue !== null ? searchValue : searchTerm;
      if (searchTermToUse && searchTermToUse.trim()) {
        params.append('search', searchTermToUse.trim());
      }

      if (status !== 'All Status') {
        params.append('status', status);
      }

      console.log('📡 Fetching projects with params:', params.toString());
      const response = await api.get(`/projects?${params.toString()}`);
      console.log('✅ Projects fetched:', response.data);

      if (isMountedRef.current && requestId === requestIdRef.current) {
        const responseItems = Array.isArray(response.data?.items)
          ? response.data.items
          : Array.isArray(response.data)
            ? response.data
            : [];
        const responseTotal = Number(response.data?.total);
        const total = Number.isFinite(responseTotal)
          ? responseTotal
          : responseItems.length;
        const lastPage = Math.max(1, Math.ceil(total / itemsPerPage));
        if (page > lastPage) {
          // Keep loading until the corrected page has fetched its own records.
          correctingPage = true;
          setCurrentPage(lastPage);
          return;
        }
        setProjects(responseItems);
        setTotalItems(total);
      }
    } catch (error) {
      console.error('❌ Error loading projects:', error);
      if (isMountedRef.current && requestId === requestIdRef.current) {
        toast.error('Failed to load projects');
        setProjects([]);
        setTotalItems(0);
      }
    } finally {
      if (isMountedRef.current && requestId === requestIdRef.current) {
        if (!correctingPage) setLoading(false);
        setIsFirstLoad(false);
        // Restore focus to search input after loading
        if (searchInputRef.current && !isTypingRef.current) {
          searchInputRef.current.focus();
        }
      }
    }
  }, [currentPage, itemsPerPage, searchTerm, statusFilter]);

  // Debounced search handler
  const handleSearchChange = (e) => {
    const value = e.target.value;
    setSearchTerm(value);
    isTypingRef.current = true;

    // Clear previous timeout
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    // Debounce search - wait for user to stop typing (500ms)
    searchTimeoutRef.current = setTimeout(() => {
      isTypingRef.current = false;
      setCurrentPage(1);
      // Only load if component is mounted
      if (isMountedRef.current) {
        loadProjects(value, 1);
      }
    }, 500);
  };

  const loadPermissions = async () => {
    try {
      const response = await api.get('/projects/permissions', { withCredentials: true });
      if (isMountedRef.current) {
        setPermissions(response.data || {
          can_view: true,
          can_create: false,
          can_edit: false,
          can_delete: false,
        });
      }
    } catch (error) {
      console.error('Failed to load project permissions:', error);
      if (isMountedRef.current) {
        setPermissions({
          can_view: true,
          can_create: false,
          can_edit: false,
          can_delete: false,
        });
      }
    }
  };

  const loadDepartments = async () => {
    try {
      const response = await api.get('/departments/active');
      if (isMountedRef.current) {
        setDepartments(Array.isArray(response.data) ? response.data : []);
      }
    } catch (error) {
      console.error('Failed to load departments:', error);
      if (isMountedRef.current) setDepartments([]);
    }
  };

  // Initial load - only once
  useEffect(() => {
    isMountedRef.current = true;
    loadPermissions();
    loadDepartments();

    // Only load projects on initial mount
    if (isFirstLoad) {
      loadProjects();
    }

    return () => {
      isMountedRef.current = false;
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []); // Empty dependency array - only run once on mount

  // Load projects when pagination or status filter changes (but not on initial load)
  useEffect(() => {
    // Skip if it's the first load (already handled above)
    if (isFirstLoad) return;
    // Only load if not typing
    if (!isTypingRef.current) {
      loadProjects();
    }
  }, [currentPage, statusFilter, loadProjects, isFirstLoad]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  // Create project
  const handleCreateProject = async () => {
    if (!canCreate) {
      toast.error('You do not have create permission for Project Management');
      return;
    }

    // Validate form
    if (!validateForm()) {
      toast.error('Please fix validation errors');
      return;
    }

    setSubmitting(true);

    try {
      const userId = getCurrentUserId();

      if (!userId) {
        toast.error('User not logged in. Please login again.');
        setSubmitting(false);
        return;
      }

      const payload = {
        user_id: userId,
        department_id: Number(formData.department_id),
        name: formData.name.trim(),
        description: formData.description.trim(),
        priority: 'Medium',
        status: formData.status || 'Active'
      };

      console.log('📤 Creating project with payload:', payload);

      const response = await api.post('/projects/', payload);

      console.log('✅ Project created:', response.data);

      // Update projects list
      setSearchTerm('');
      setStatusFilter('All Status');
      setCurrentPage(1);
      isTypingRef.current = false;
      clearTimeout(searchTimeoutRef.current);
      await loadProjects('', 1, 'All Status');
      setShowModal(false);
      resetForm();
      toast.success('Project created successfully! 🎉');
    } catch (error) {
      console.error('❌ Error creating project:', error);
      let errorMessage = 'Failed to create project';

      if (error.response) {
        const status = error.response.status;
        const data = error.response.data;

        if (status === 400) {
          errorMessage = data.message || data.detail || 'Invalid project data. Please check your inputs.';
        } else if (status === 401) {
          errorMessage = 'Authentication failed. Please log in again.';
        } else if (status === 403) {
          errorMessage = 'You don\'t have permission to create projects.';
        } else if (status === 409) {
          errorMessage = data?.detail ||
            data?.message ||
            'Project cannot be updated because it is associated with a team.';;
        } else if (status === 500) {
          errorMessage = 'Server error. Please try again later.';
        } else {
          errorMessage = data?.detail || data?.message || 'Failed to create project. Please try again.';
        }
      } else if (error.request) {
        errorMessage = 'Network error. Please check your connection.';
      }

      toast.error(errorMessage);
    } finally {
      setSubmitting(false);
    }
  };

  // Update project
  const handleUpdateProject = async () => {
    if (!canEdit) {
      toast.error('You do not have edit permission for Project Management');
      return;
    }

    // Validate form
    if (!validateForm()) {
      toast.error('Please fix validation errors');
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        department_id: Number(formData.department_id),
        name: formData.name.trim(),
        description: formData.description.trim(),
        priority: 'Medium',
        status: formData.status || 'Active'
      };

      console.log(`📤 Updating project ${editingProject.id} with payload:`, payload);

      const response = await api.put(`/projects/${editingProject.id}`, payload);

      console.log('✅ Project updated:', response.data);

      await loadProjects();
      setShowModal(false);
      setEditingProject(null);
      resetForm();
      toast.success('Project updated successfully! 🎉');
    } catch (error) {
      console.error('❌ Error updating project:', error);
      let errorMessage = 'Failed to update project';

      if (error.response) {
        const status = error.response.status;
        const data = error.response.data;

        if (status === 400) {
          errorMessage = data.message || data.detail || 'Invalid project data. Please check your inputs.';
        } else if (status === 401) {
          errorMessage = 'Authentication failed. Please log in again.';
        } else if (status === 403) {
          errorMessage = 'You don\'t have permission to edit this project.';
        } else if (status === 404) {
          errorMessage = 'Project not found. It may have been deleted.';
        } else if (status === 409) {
          errorMessage = data?.detail ||
            data?.message ||
            'Project cannot be updated because it is associated with a team.';;
        } else if (status === 500) {
          errorMessage = 'Server error. Please try again later.';
        } else {
          errorMessage = data?.detail || data?.message || 'Failed to update project. Please try again.';
        }
      } else if (error.request) {
        errorMessage = 'Network error. Please check your connection.';
      }

      toast.error(errorMessage);
    } finally {
      setSubmitting(false);
    }
  };

  // Delete project
  const handleDeleteClick = (project) => {
    if (!canDelete) {
      toast.error('You do not have delete permission for Project Management');
      return;
    }

    setProjectToDelete(project);
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (!projectToDelete) return;

    setDeleteLoading(true);

    try {
      console.log(`🗑️ Deleting project ${projectToDelete.id}`);

      await api.delete(`/projects/${projectToDelete.id}`);

      console.log('✅ Project deleted successfully');

      await loadProjects();
      toast.success('Project deleted successfully!');
      setShowDeleteModal(false);
      setProjectToDelete(null);
    } catch (error) {
      console.error('❌ Error deleting project:', error);
      let errorMessage = 'Failed to delete project';

      if (error.response) {
        const status = error.response.status;
        const data = error.response.data;

        if (status === 401) {
          errorMessage = 'Authentication failed. Please log in again.';
        } else if (status === 403) {
          errorMessage = 'You don\'t have permission to delete this project.';
        } else if (status === 404) {
          errorMessage = 'Project not found. It may have been already deleted.';
        } else if (status === 500) {
          errorMessage = 'Server error. Please try again later.';
        } else {
          errorMessage = data?.detail || data?.message || 'Failed to delete project. Please try again.';
        }
      } else if (error.request) {
        errorMessage = 'Network error. Please check your connection.';
      }

      toast.error(errorMessage);
    } finally {
      setDeleteLoading(false);
    }
  };

  // Reset form
  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      department_id: '',
      status: 'Active'
    });
    setValidationErrors({
      name: '',
      description: '',
    });
  };

  // Open edit modal
  const openEditModal = (project) => {
    if (!canEdit) {
      toast.error('You do not have edit permission for Project Management');
      return;
    }

    setEditingProject(project);
    setFormData({
      name: project.name || '',
      description: project.description || '',
      department_id: project.department_id ? String(project.department_id) : '',
      status: project.status || 'Active'
    });
    setValidationErrors({
      name: '',
      description: '',
    });
    setShowModal(true);
  };

  // Get status config
  const getStatusConfig = (status) => {
    const configs = {
      'Active': {
        color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
        dotColor: 'bg-green-500',
        icon: CheckCircle2
      },
      'Inactive': {
        color: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400',
        dotColor: 'bg-gray-500',
        icon: XCircle
      },
    };
    return configs[status] || configs['Active'];
  };

  // Get stats
  const getStats = () => {
    const total = totalItems;
    const active = projects.filter(p => p.status === 'Active').length;
    const inactive = projects.filter(p => p.status === 'Inactive').length;
    return { total, active, inactive };
  };

  const stats = getStats();

  // The API already filters and paginates these records.
  const currentItems = projects;
  const totalPages = Math.ceil(totalItems / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + currentItems.length;

  const goToPage = (page) => {
    if (loading || isTypingRef.current || page === currentPage) return;
    if (page >= 1 && page <= totalPages) {
      // Invalidate pending responses before changing the selected page.
      ++requestIdRef.current;
      setLoading(true);
      setCurrentPage(page);
    }
  };

  const goToPreviousPage = () => goToPage(currentPage - 1);

  const goToNextPage = () => goToPage(currentPage + 1);

  // Reset filters
  const handleReset = () => {
    setSearchTerm('');
    setStatusFilter('All Status');
    setCurrentPage(1);
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    isTypingRef.current = false;
    loadProjects('', 1, 'All Status');
    // Focus back on search input
    if (searchInputRef.current) {
      setTimeout(() => searchInputRef.current.focus(), 100);
    }
  };

  if (loading && isFirstLoad) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-500 dark:text-gray-400">Loading projects...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 w-full">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-6"
      >
        <div>
          <h1 className="text-2xl font-semibold text-gray-800 dark:text-white flex items-center gap-2">
            <FolderOpen className="text-blue-500" />
            Project Management
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Manage projects and track progress
          </p>
        </div>
        {canCreate && (
          <button
            onClick={() => {
              resetForm();
              setEditingProject(null);
              setShowModal(true);
            }}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition shadow-sm"
          >
            <Plus size={18} />
            New Project
          </button>
        )}
      </motion.div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {[
          {
            label: 'Total Projects',
            value: stats.total,
            icon: FolderOpen,
            iconBg: 'bg-blue-50 dark:bg-blue-900/20',
            iconColor: 'text-blue-600 dark:text-blue-400'
          },
          {
            label: 'Active on this page',
            value: stats.active,
            icon: CheckCircle2,
            iconBg: 'bg-green-50 dark:bg-green-900/20',
            iconColor: 'text-green-600 dark:text-green-400'
          },
          {
            label: 'Inactive on this page',
            value: stats.inactive,
            icon: XCircle,
            iconBg: 'bg-gray-100 dark:bg-gray-800',
            iconColor: 'text-gray-600 dark:text-gray-400'
          },
        ].map((item, index) => (
          <motion.div
            key={index}
            whileHover={{ scale: 1.02 }}
            className="bg-white dark:bg-[#0F172A] rounded-xl border border-gray-200 dark:border-gray-700 p-4 shadow-sm"
          >
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-lg ${item.iconBg} flex items-center justify-center`}>
                <item.icon size={20} className={item.iconColor} />
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">{item.label}</p>
                <p className="text-2xl font-bold text-gray-800 dark:text-white">{item.value}</p>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Search and Filters */}
      <div className="bg-white dark:bg-[#0F172A] rounded-xl border border-gray-200 dark:border-gray-700 p-4 mb-6 shadow-sm">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchTerm}
              onChange={handleSearchChange}
              placeholder="Search projects or departments..."
              className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-[#1E293B] text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 outline-none focus:ring-2 focus:ring-blue-500 transition"
            />
            {isTypingRef.current && (
              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-blue-500 border-t-transparent"></div>
              </div>
            )}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-[#1E293B] text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition"
          >
            <option value="All Status" className="bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white">All Status</option>
            <option value="Active" className="bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white">Active</option>
            <option value="Inactive" className="bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white">Inactive</option>
          </select>

          <button
            onClick={handleReset}
            className="px-4 py-2 text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 font-medium transition"
          >
            Clear Filter
          </button>

          <button
            onClick={() => loadProjects()}
            className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200 transition flex items-center gap-1"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        <div className="mt-3 text-sm text-gray-500 dark:text-gray-400">
          {loading ? 'Loading projects...' : currentItems.length === 0 ? 'No Projects Found' : `Showing ${currentItems.length} of ${totalItems} projects`}
        </div>
      </div>

      {/* Projects Table */}
      <div className="bg-white dark:bg-[#0F172A] rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-[#1E293B] border-b border-gray-200 dark:border-gray-700">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Project</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Department</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Created</th>
                {hasActionAccess && (
                  <th className="px-6 py-3 text-right text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Actions</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {loading ? (
                <tr><td colSpan={hasActionAccess ? 5 : 4} className="px-6 py-12 text-center">Loading projects...</td></tr>
              ) : currentItems.length === 0 ? (
                <tr>
                  <td colSpan={hasActionAccess ? 5 : 4} className="px-6 py-12 text-center text-gray-500 dark:text-gray-400">
                    <FolderOpen size={48} className="mx-auto mb-3 text-gray-300 dark:text-gray-600" />
                    <p className="text-lg font-medium">No Projects Found</p>
                    <p className="text-sm">Create your first project to get started</p>
                  </td>
                </tr>
              ) : (
                currentItems.map((project) => {
                  const statusConfig = getStatusConfig(project.status);

                  return (
                    <tr key={project.id} className="hover:bg-gray-50 dark:hover:bg-[#1E293B]/50 transition">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-blue-50 dark:bg-blue-900/20 flex-shrink-0">
                            <FolderOpen size={16} className="text-blue-600 dark:text-blue-400" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-800 dark:text-white">
                              {project.name}
                            </p>
                            {project.description && (
                              <p className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-xs">
                                {project.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="text-sm text-gray-700 dark:text-gray-200 font-medium">
                            {project.department_name || 'N/A'}
                          </span>
                          {project.department_description && (
                            <span className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-xs">
                              {project.department_description}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium ${statusConfig.color}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${statusConfig.dotColor}`}></span>
                          {project.status || 'Active'}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="text-sm text-gray-600 dark:text-gray-300 flex items-center gap-1">
                            <Calendar size={14} className="text-gray-400 dark:text-gray-500 flex-shrink-0" />
                            <span className="text-xs">{formatProjectDate(project.created_at || project.createdAt)}</span>
                          </span>
                          {hasProjectUpdate(project) && (
                            <span className="text-xs text-gray-400 dark:text-gray-500 mt-0.5 flex items-center gap-1">
                              <span>Updated: {formatProjectDate(project.updated_at || project.updatedAt)}</span>
                            </span>
                          )}
                        </div>
                      </td>

                      {hasActionAccess && (
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {canEdit && (
                              <button
                                onClick={() => openEditModal(project)}
                                className="text-gray-400 hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400 transition p-1.5 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg"
                                title="Edit"
                              >
                                <Edit size={16} />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                onClick={() => handleDeleteClick(project)}
                                className="text-gray-400 hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400 transition p-1.5 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg"
                                title="Delete"
                              >
                                <Trash2 size={16} />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-4 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0F172A]">
            <div className="text-sm text-gray-500 dark:text-gray-400">
              {loading ? 'Loading projects...' : currentItems.length === 0 ? 'No Projects Found' : `Showing ${startIndex + 1} to ${endIndex} of ${totalItems} projects`}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={goToPreviousPage}
                disabled={loading || isTypingRef.current || currentPage === 1}
                className="p-2 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-[#1E293B] text-gray-600 dark:text-gray-300 disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                <ChevronLeft size={18} />
              </button>

              <div className="flex items-center gap-1">
                {[...Array(totalPages)].map((_, index) => {
                  const page = index + 1;
                  if (
                    page === 1 ||
                    page === totalPages ||
                    Math.abs(page - currentPage) <= 1
                  ) {
                    return (
                      <button
                        key={page}
                        disabled={loading || isTypingRef.current}
                        onClick={() => goToPage(page)}
                        className={`w-9 h-9 rounded-lg text-sm font-medium transition ${currentPage === page
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'hover:bg-gray-100 dark:hover:bg-[#1E293B] text-gray-700 dark:text-gray-300'
                          }`}
                      >
                        {page}
                      </button>
                    );
                  } else if (
                    page === 2 && currentPage > 3 ||
                    page === totalPages - 1 && currentPage < totalPages - 2
                  ) {
                    return (
                      <span key={page} className="px-2 text-gray-400 dark:text-gray-500">...</span>
                    );
                  }
                  return null;
                })}
              </div>

              <button
                onClick={goToNextPage}
                disabled={loading || isTypingRef.current || currentPage === totalPages}
                className="p-2 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-[#1E293B] text-gray-600 dark:text-gray-300 disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-[#0F172A] rounded-xl max-w-md w-full p-6 shadow-2xl border border-gray-200 dark:border-gray-700"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-gray-800 dark:text-white">
                {editingProject ? 'Edit Project' : 'New Project'}
              </h2>
              <button
                onClick={() => {
                  setShowModal(false);
                  setEditingProject(null);
                  resetForm();
                }}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition"
              >
                <X size={24} />
              </button>
            </div>

            <div className="space-y-4">
              {/* Project Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Project Name <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => handleFormChange('name', e.target.value)}
                    onBlur={() => {
                      const error = validateName(formData.name);
                      setValidationErrors(prev => ({ ...prev, name: error }));
                    }}
                    placeholder="Enter project name"
                    className={`w-full px-4 py-2 border rounded-lg bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 outline-none focus:ring-2 focus:ring-blue-500 transition ${validationErrors.name
                        ? 'border-red-500 focus:ring-red-500'
                        : 'border-gray-300 dark:border-gray-600'
                      }`}
                  />
                  {validationErrors.name && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      <AlertCircle size={18} className="text-red-500" />
                    </div>
                  )}
                </div>
                {validationErrors.name && (
                  <p className="mt-1 text-sm text-red-500 dark:text-red-400 flex items-center gap-1">
                    <AlertCircle size={14} />
                    {validationErrors.name}
                  </p>
                )}
                <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">
                  {formData.name.length}/100 characters
                </p>
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Description
                </label>
                <div className="relative">
                  <textarea
                    value={formData.description}
                    onChange={(e) => handleFormChange('description', e.target.value)}
                    onBlur={() => {
                      const error = validateDescription(formData.description);
                      setValidationErrors(prev => ({ ...prev, description: error }));
                    }}
                    placeholder="Enter project description"
                    rows={3}
                    className={`w-full px-4 py-2 border rounded-lg bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 outline-none focus:ring-2 focus:ring-blue-500 resize-none transition ${validationErrors.description
                        ? 'border-red-500 focus:ring-red-500'
                        : 'border-gray-300 dark:border-gray-600'
                      }`}
                  />
                  {validationErrors.description && (
                    <div className="absolute right-3 top-3">
                      <AlertCircle size={18} className="text-red-500" />
                    </div>
                  )}
                </div>
                {validationErrors.description && (
                  <p className="mt-1 text-sm text-red-500 dark:text-red-400 flex items-center gap-1">
                    <AlertCircle size={14} />
                    {validationErrors.description}
                  </p>
                )}
                <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">
                  {formData.description.length}/500 characters
                </p>
              </div>

              {/* Department */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Department <span className="text-red-500">*</span>
                </label>
                <select
                  value={formData.department_id}
                  onChange={(e) => setFormData({ ...formData, department_id: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition"
                  required
                >
                  <option value="" className="bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white">Select Department</option>
                  {departments.map((department) => (
                    <option key={department.id} value={department.id} className="bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white">
                      {department.department_name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Status */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Status
                </label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition"
                >
                  <option value="Active" className="bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white">Active</option>
                  <option value="Inactive" className="bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white">Inactive</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
                <button
                  onClick={() => {
                    setShowModal(false);
                    setEditingProject(null);
                    resetForm();
                  }}
                  disabled={submitting}
                  className="px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={editingProject ? handleUpdateProject : handleCreateProject}
                  disabled={!formData.name || !formData.department_id || submitting || !!validationErrors.name}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 min-w-[120px] justify-center"
                >
                  {submitting ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                      {editingProject ? 'Updating...' : 'Creating...'}
                    </>
                  ) : (
                    editingProject ? 'Update Project' : 'Create Project'
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-[#0F172A] rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-200 dark:border-gray-700"
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-900/20 flex items-center justify-center">
                <Trash2 size={20} className="text-red-600 dark:text-red-400" />
              </div>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Delete Project</h2>
            </div>

            <p className="text-gray-600 dark:text-gray-300 text-sm mb-6">
              Are you sure you want to delete <span className="text-gray-900 dark:text-white font-medium">"{projectToDelete?.name}"</span>?
              <br />
              <span className="text-red-500 dark:text-red-400 text-xs">This action cannot be undone.</span>
            </p>

            <div className="flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowDeleteModal(false);
                  setProjectToDelete(null);
                }}
                disabled={deleteLoading}
                className="px-5 py-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 font-medium transition disabled:opacity-50 border border-gray-200 dark:border-gray-700"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                disabled={deleteLoading}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-medium transition shadow-lg shadow-red-600/30 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 min-w-[100px] justify-center"
              >
                {deleteLoading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                    Deleting...
                  </>
                ) : (
                  'Delete'
                )}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default Projects;
