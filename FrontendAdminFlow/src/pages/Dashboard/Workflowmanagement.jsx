// FrontendAdminFlow/src/pages/Dashboard/Workflowmanagement.jsx

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play, Plus, MoreVertical, Pause, SquarePen,
  CheckCircle2, XCircle, Search, Workflow,
  Copy, Trash2, RefreshCw, AlertCircle,
  Settings, Zap, Clock, Users, Briefcase,
  Download, Filter, ChevronDown, ChevronUp
} from "lucide-react";
import { ArrowUpRight, ArrowDownRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import * as XLSX from "xlsx";
import api from '../../utils/axiosConfig';
import toast from "../../components/toast";

// ============================================================================
// API HELPER FUNCTIONS
// ============================================================================

const workflowAPI = {
  getWorkflows: (search = '', status = '') => {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (status && status !== 'All') params.append('status', status.toLowerCase());
    return api.get(`/workflows?${params.toString()}`);
  },
  getStats: () => api.get('/workflows/stats'),
  createWorkflow: (data) => api.post('/workflows', data),
  updateWorkflow: (id, data) => api.put(`/workflows/${id}`, data),
  deleteWorkflow: (id) => api.delete(`/workflows/${id}`),
  pauseWorkflow: (id) => api.post(`/workflows/${id}/pause`),
  activateWorkflow: (id) => api.post(`/workflows/${id}/activate`),
  runWorkflow: (id, data = {}) => api.post(`/workflows/${id}/run`, data),
  getWorkflowExecutions: (id, limit = 10) => api.get(`/workflows/${id}/executions?limit=${limit}`),
};

// ============================================================================
// ANIMATION VARIANTS
// ============================================================================

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.2,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: "easeOut" },
  },
};

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export default function WorkflowDashboard() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [selectedWorkflow, setSelectedWorkflow] = useState(null);
  const [workflowToDelete, setWorkflowToDelete] = useState(null);
  const [workflows, setWorkflows] = useState([]);
  const [stats, setStats] = useState({
    active: 0,
    total: 0,
    failed: 0,
    successRate: 0,
    total_executions: 0,
  });
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [runningWorkflows, setRunningWorkflows] = useState(new Set());
  const [showExecutions, setShowExecutions] = useState(null);
  const [executionsData, setExecutionsData] = useState({});
  const [loadingExecutions, setLoadingExecutions] = useState({});
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [workflowPermission, setWorkflowPermission] = useState(null);
  const currentUser = JSON.parse(localStorage.getItem("user") || "null");
  const isAdmin = ["admin", "super_admin"].includes(currentUser?.role);
  const moduleEnabled = isAdmin || Boolean(workflowPermission?.is_enabled);
  const canCreate = isAdmin || Boolean(workflowPermission?.is_enabled && workflowPermission?.can_create);
  const canEdit = isAdmin || Boolean(workflowPermission?.is_enabled && workflowPermission?.can_edit);
  const canDelete = isAdmin || Boolean(workflowPermission?.is_enabled && workflowPermission?.can_delete);

  // ==========================================================================
  // DATA FETCHING FUNCTIONS
  // ==========================================================================

  const fetchWorkflows = async (showRefresh = false) => {
    try {
      if (showRefresh) setRefreshing(true);
      setLoading(true);
      setError(null);
      const response = await workflowAPI.getWorkflows(search, filter);

      // Handle different response structures
      let workflowsData = [];
      if (Array.isArray(response.data)) {
        workflowsData = response.data;
      } else if (response.data && Array.isArray(response.data.results)) {
        workflowsData = response.data.results;
      } else if (response.data && Array.isArray(response.data.data)) {
        workflowsData = response.data.data;
      } else if (response.data && typeof response.data === 'object') {
        // If it's an object, try to find an array property
        const possibleArrayProps = ['items', 'workflows', 'data', 'results', 'records'];
        for (const prop of possibleArrayProps) {
          if (response.data[prop] && Array.isArray(response.data[prop])) {
            workflowsData = response.data[prop];
            break;
          }
        }
        // If still empty, and response.data is an object, maybe it's a single workflow or error
        if (workflowsData.length === 0 && Object.keys(response.data).length > 0) {
          // Check if it might be a single item
          if (response.data.id || response.data.name) {
            workflowsData = [response.data];
          }
        }
      }

      // If no data found, use empty array
      if (!Array.isArray(workflowsData)) {
        console.warn('Workflows data is not an array:', workflowsData);
        workflowsData = [];
      }

      const transformed = workflowsData.map(wf => ({
        id: wf.id,
        title: wf.name,
        desc: wf.description || wf.workflow_code || 'No description available',
        status: wf.status_label || wf.status || 'Inactive',
        success: wf.success_rate || 0,
        executions: wf.execution_count || 0,
        triggerType: wf.trigger_type || 'manual',
        ownerTeam: wf.owner_team || 'default',
        nodeCount: wf.node_count || 0,
        lastRun: wf.last_run,
        created_at: wf.created_at,
      }));

      setWorkflows(transformed);
    } catch (err) {
      console.error('Error fetching workflows:', err);
      setError('Failed to load workflows');
      toast.error('Failed to load workflows');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await workflowAPI.getStats();
      setStats({
        active: response.data.active || 0,
        total: response.data.total_workflows || 0,
        failed: response.data.failed || 0,
        successRate: response.data.average_success_rate || 0,
        total_executions: response.data.total_executions || 0,
      });
    } catch (err) {
      console.error('Error fetching stats:', err);
    }
  };

  const fetchExecutions = async (workflowId) => {
    if (loadingExecutions[workflowId]) return;

    setLoadingExecutions(prev => ({ ...prev, [workflowId]: true }));
    try {
      const response = await workflowAPI.getWorkflowExecutions(workflowId, 10);
      setExecutionsData(prev => ({ ...prev, [workflowId]: response.data }));
    } catch (err) {
      console.error('Error fetching executions:', err);
      toast.error('Failed to load executions');
    } finally {
      setLoadingExecutions(prev => ({ ...prev, [workflowId]: false }));
    }
  };

  // Load data on component mount
  useEffect(() => {
    api.get('/workflows/permissions')
      .then((response) => setWorkflowPermission(response.data))
      .catch((err) => console.error('Failed to load workflow permissions:', err));
    fetchWorkflows();
    fetchStats();
  }, []);

  // Auto-refresh every 30 seconds
  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(() => {
      fetchWorkflows();
      fetchStats();
    }, 30000);

    return () => clearInterval(interval);
  }, [autoRefresh]);

  // Reload when search or filter changes
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchWorkflows();
    }, 300);
    return () => clearTimeout(timer);
  }, [search, filter]);

  // ==========================================================================
  // HANDLERS
  // ==========================================================================

  const handleRefresh = () => {
    fetchWorkflows(true);
    fetchStats();
    toast.info('Refreshing workflows...');
  };

  const toggleAutoRefresh = () => {
    setAutoRefresh(!autoRefresh);
    toast.info(autoRefresh ? 'Auto-refresh disabled' : 'Auto-refresh enabled');
  };

  const handleDuplicate = async (workflow) => {
    try {
      const response = await workflowAPI.createWorkflow({
        name: `Copy of ${workflow.title}`,
        description: workflow.desc,
        trigger_type: workflow.triggerType || 'manual',
        owner_team: workflow.ownerTeam || 'default'
      });
      await fetchWorkflows();
      await fetchStats();
      toast.success('Workflow duplicated successfully');
    } catch (err) {
      console.error('Failed to duplicate workflow:', err);
      toast.error('Failed to duplicate workflow');
    }
  };

  const handleDelete = (workflow) => {
    setWorkflowToDelete(workflow);
  };

  const confirmDelete = async () => {
    if (!workflowToDelete) return;
    try {
      await workflowAPI.deleteWorkflow(workflowToDelete.id);
      await fetchWorkflows();
      await fetchStats();
      setWorkflowToDelete(null);
      if (selectedWorkflow?.id === workflowToDelete.id) {
        setSelectedWorkflow(null);
        setIsEditOpen(false);
      }
      toast.success('Workflow deleted successfully');
    } catch (err) {
      console.error('Failed to delete workflow:', err);
      toast.error('Failed to delete workflow');
    }
  };

  const cancelDelete = () => {
    setWorkflowToDelete(null);
  };

  const handleSave = async () => {
    if (!selectedWorkflow) return;
    try {
      await workflowAPI.updateWorkflow(selectedWorkflow.id, {
        name: selectedWorkflow.title,
        description: selectedWorkflow.desc,
        status: selectedWorkflow.status?.toLowerCase() || 'active'
      });
      await fetchWorkflows();
      await fetchStats();
      setIsEditOpen(false);
      setSelectedWorkflow(null);
      toast.success('Workflow updated successfully');
    } catch (err) {
      console.error('Failed to update workflow:', err);
      toast.error('Failed to update workflow');
    }
  };

  const handleRunWorkflow = async (workflowId) => {
    try {
      setRunningWorkflows(prev => new Set(prev).add(workflowId));
      const response = await workflowAPI.runWorkflow(workflowId);
      await fetchWorkflows();
      await fetchStats();
      toast.success(`Workflow executed successfully! Execution ID: ${response.data.execution_id}`);
    } catch (err) {
      console.error('Failed to run workflow:', err);
      toast.error(err.response?.data?.detail || 'Failed to run workflow');
    } finally {
      setRunningWorkflows(prev => {
        const newSet = new Set(prev);
        newSet.delete(workflowId);
        return newSet;
      });
    }
  };

  const handlePauseWorkflow = async (workflowId) => {
    try {
      await workflowAPI.pauseWorkflow(workflowId);
      await fetchWorkflows();
      await fetchStats();
      toast.success('Workflow paused successfully');
    } catch (err) {
      console.error('Failed to pause workflow:', err);
      toast.error('Failed to pause workflow');
    }
  };

  const handleActivateWorkflow = async (workflowId) => {
    try {
      await workflowAPI.activateWorkflow(workflowId);
      await fetchWorkflows();
      await fetchStats();
      toast.success('Workflow activated successfully');
    } catch (err) {
      console.error('Failed to activate workflow:', err);
      toast.error('Failed to activate workflow');
    }
  };

  const toggleExecutions = (workflowId) => {
    if (showExecutions === workflowId) {
      setShowExecutions(null);
    } else {
      setShowExecutions(workflowId);
      if (!executionsData[workflowId]) {
        fetchExecutions(workflowId);
      }
    }
  };

  const handleExportWorkflows = () => {
    try {
      const rows = workflows.map(workflow => ({
        "Workflow ID": workflow.id,
        "Workflow Name": workflow.title,
        "Description": workflow.desc,
        "Status": workflow.status,
        "Success Rate (%)": workflow.success,
        "Executions": workflow.executions,
        "Trigger Type": workflow.triggerType,
        "Owner Team": workflow.ownerTeam,
        "Node Count": workflow.nodeCount,
        "Last Run": workflow.lastRun || "Never",
        "Created At": workflow.created_at || "",
      }));
      const worksheet = XLSX.utils.json_to_sheet(rows);
      worksheet["!cols"] = [
        { wch: 12 }, { wch: 28 }, { wch: 40 }, { wch: 14 },
        { wch: 18 }, { wch: 12 }, { wch: 18 }, { wch: 20 },
        { wch: 12 }, { wch: 22 }, { wch: 22 },
      ];
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Workflows");
      XLSX.writeFile(workbook, `workflows_${new Date().toISOString().split('T')[0]}.xlsx`);
      toast.success('Workflows exported to Excel successfully');
    } catch (err) {
      console.error('Failed to export workflows:', err);
      toast.error('Failed to export workflows');
    }
  };

  const filtered = workflows.filter(w => {
    const matchesFilter = filter === "All" || w.status === filter;
    const matchesSearch = w.title.toLowerCase().includes(search.toLowerCase()) ||
      String(w.id).includes(search);
    return matchesFilter && matchesSearch;
  });

  // ==========================================================================
  // RENDER
  // ==========================================================================

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="min-h-screen w-full overflow-x-hidden space-y-6 px-2 sm:px-2 lg:px-2 xl:px-2 pb-8 pt-4 bg-[#F8FAFC] dark:bg-[#0F172A] transition-all duration-300"
    >
      {/* PAGE HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-2xl flex-shrink-0">
            <Workflow size={32} />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900 dark:text-white">
              Workflow Management
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
              Create, manage, and monitor automated workflows
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 self-end sm:self-auto ml-auto flex-shrink-0">
          {moduleEnabled && <button
            onClick={handleExportWorkflows}
            className="flex items-center gap-2 px-4 py-2 rounded-xl border border-blue-600/40 text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-900/20 hover:bg-blue-100 dark:hover:bg-blue-900/40 font-medium text-sm transition shadow-sm"
          >
            <Download size={17} />
            <span>Export</span>
          </button>}

          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-2 px-4 py-2 rounded-xl border border-emerald-600/40 text-emerald-600 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-900/20 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 font-medium text-sm transition shadow-sm disabled:opacity-50"
          >
            <RefreshCw size={17} className={refreshing ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>

          {canCreate && <button
            onClick={() => navigate("/new-workflow")}
            className="flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white px-5 py-2 rounded-xl shadow-md hover:shadow-lg text-sm font-semibold transition active:scale-95"
          >
            <Plus size={18} />
            <span>New Workflow</span>
          </button>}
        </div>
      </div>

      {/* Stats Cards */}
      <motion.div
        className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-4"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        <motion.div variants={itemVariants}>
          <StatCard
            title="Active"
            value={stats.active}
            icon={<Play size={25} />}
            color="green"
            metaContent={<><ArrowUpRight size={14} /> Running now</>}
          />
        </motion.div>
        <motion.div variants={itemVariants}>
          <StatCard
            title="Total"
            value={stats.total}
            icon={<Workflow size={25} />}
            color="blue"
            metaContent={<><ArrowUpRight size={14} /> All workflows</>}
          />
        </motion.div>
        <motion.div variants={itemVariants}>
          <StatCard
            title="Executions"
            value={stats.total_executions}
            icon={<Play size={25} />}
            color="purple"
            metaContent={<><ArrowUpRight size={14} /> Total runs</>}
          />
        </motion.div>
        <motion.div variants={itemVariants}>
          <StatCard
            title="Success Rate"
            value={`${stats.successRate}%`}
            icon={
              <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 17l6-6 4 4 7-7" />
                <path d="M14 4h7v7" />
              </svg>
            }
            color="purple"
            metaContent={<><ArrowUpRight size={14} /> Success rate</>}
          />
        </motion.div>
      </motion.div>

      {/* Search and Filters */}
      <div className="bg-white dark:bg-slate-900 p-3 sm:p-4 rounded-2xl shadow-sm flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3 border border-slate-200 dark:border-slate-700 transition-colors duration-200 mb-4">
        <div className="flex items-center gap-2 bg-gray-50 dark:bg-[#1F2937] border border-gray-200 dark:border-gray-700/70 text-gray-900 dark:text-white px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl flex-1 min-w-[200px] xl:max-w-[480px]">
          <Search size={16} className="text-gray-400 flex-shrink-0" />
          <input
            type="search"
            placeholder="Search workflows by name or ID..."
            className="bg-transparent outline-none text-xs sm:text-sm w-full text-gray-900 dark:text-white placeholder-gray-400"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 flex-shrink-0">
          <select
            className="h-10 min-w-[110px] px-3 pr-9 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#1F2937] text-sm font-medium text-slate-800 dark:text-white outline-none appearance-auto cursor-pointer transition-all duration-200 hover:border-blue-400 dark:hover:border-blue-500 focus:border-blue-500 dark:focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            {["All", "Active", "Inactive", "Failed", "Draft", "Paused"].map((tab) => (
              <option key={tab} value={tab}>{tab === "All" ? "All Status" : tab}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Workflow Cards Grid */}
      <motion.div
        className={`grid gap-4 w-full ${filter === "All" ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1"
          }`}
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {loading && !refreshing ? (
          <div className="col-span-full flex flex-col items-center justify-center py-20 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-gray-700 rounded-2xl">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
            <p className="text-gray-500 dark:text-gray-300 mt-4">Loading workflows...</p>
          </div>
        ) : error ? (
          <div className="col-span-full flex flex-col items-center justify-center py-20 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-gray-700 rounded-2xl">
            <AlertCircle size={40} className="text-red-500" />
            <p className="text-gray-500 dark:text-gray-300 mt-4">{error}</p>
            <button
              onClick={() => {
                fetchWorkflows();
                fetchStats();
              }}
              className="mt-4 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition"
            >
              Retry
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="col-span-full flex flex-col items-center justify-center py-20 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-gray-700 rounded-2xl">
            <div className="text-purple-400 mb-4">
              <Workflow size={40} />
            </div>
            <p className="text-gray-500 dark:text-gray-300 text-lg font-medium">
              No workflows found
            </p>
            <p className="text-sm text-purple-500 dark:text-purple-400 mt-1">
              Try adjusting your search or filter
            </p>
          </div>
        ) : (
          filtered.map((wf) => (
            <motion.div key={wf.id} variants={itemVariants}>
              <WorkflowCard
                {...wf}
                isRunning={runningWorkflows.has(wf.id)}
                onEdit={() => {
                  setSelectedWorkflow(wf);
                  setIsEditOpen(true);
                }}
                canEdit={canEdit}
                canCreate={canCreate}
                canDelete={canDelete}
                onDuplicate={() => handleDuplicate(wf)}
                onDelete={() => handleDelete(wf)}
                onRun={() => handleRunWorkflow(wf.id)}
                onPause={() => handlePauseWorkflow(wf.id)}
                onActivate={() => handleActivateWorkflow(wf.id)}
                onViewExecutions={() => toggleExecutions(wf.id)}
                showExecutions={showExecutions === wf.id}
                executionsData={executionsData[wf.id]}
                loadingExecutions={loadingExecutions[wf.id]}
              />
            </motion.div>
          ))
        )}
      </motion.div>

      {/* Edit Modal */}
      <AnimatePresence>
        {isEditOpen && (
          <motion.div
            className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <motion.div
              className="bg-white dark:bg-slate-900 w-full max-w-[520px] rounded-2xl shadow-xl p-6 sm:p-8 relative"
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.3 }}
            >
              <button
                onClick={() => setIsEditOpen(false)}
                className="absolute top-4 right-4 text-gray-500 dark:text-gray-300 hover:text-gray-600"
              >
                ✕
              </button>

              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white">
                Edit Workflow
              </h2>
              <p className="text-gray-500 text-sm mt-1 mb-6">
                Update the workflow name and description.
              </p>

              <div className="mb-5">
                <label className="text-sm font-medium text-black dark:text-gray-300">
                  Workflow Name
                </label>
                <input
                  type="text"
                  value={selectedWorkflow?.title || ""}
                  onChange={(e) =>
                    setSelectedWorkflow({
                      ...selectedWorkflow,
                      title: e.target.value,
                    })
                  }
                  className="w-full mt-2 px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-[#1F2937] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div className="mb-8">
                <label className="text-sm font-medium text-black dark:text-gray-300">
                  Description
                </label>
                <textarea
                  rows={4}
                  value={selectedWorkflow?.desc || ""}
                  onChange={(e) =>
                    setSelectedWorkflow({
                      ...selectedWorkflow,
                      desc: e.target.value,
                    })
                  }
                  className="w-full mt-2 px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-[#1F2937] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setIsEditOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-gray-300 dark:border-gray-600 text-black dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  className="px-6 py-2.5 rounded-xl text-white bg-gradient-to-r from-blue-500 to-indigo-600 shadow-md hover:shadow-lg transition"
                >
                  Save Changes
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {workflowToDelete && (
          <motion.div
            className="fixed inset-0 bg-black/30 dark:bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <motion.div
              className="bg-white dark:bg-gray-800 rounded-2xl p-6 w-full max-w-[520px] shadow-xl relative"
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.3 }}
            >
              <button
                onClick={cancelDelete}
                className="absolute top-4 right-4 text-gray-500 dark:text-gray-300 hover:text-gray-600 dark:hover:text-white"
              >
                ✕
              </button>

              <div className="flex items-center gap-3 mb-4">
                <div className="p-3 bg-red-100 dark:bg-red-900/20 rounded-full text-red-600 dark:text-red-400">
                  <Trash2 size={24} />
                </div>
                <h2 className="text-xl font-semibold text-red-600 dark:text-red-500">
                  Delete Workflow
                </h2>
              </div>

              <p className="text-gray-600 dark:text-gray-300 mb-2">
                Are you sure you want to delete <strong className="text-gray-900 dark:text-white">{workflowToDelete.title}</strong>?
              </p>
              <p className="text-gray-500 dark:text-gray-400 text-sm mb-6">
                This action cannot be undone. All execution history will also be removed.
              </p>

              <div className="flex justify-end gap-3">
                <button
                  onClick={cancelDelete}
                  className="px-4 py-2 border border-gray-200 dark:border-gray-600 rounded-lg text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmDelete}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm transition"
                >
                  Delete Workflow
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ============================================================================
// STAT CARD COMPONENT
// ============================================================================

function StatCard({ title, value, icon, color, metaContent }) {
  const metaColor = {
    Active: "text-green-500",
    Total: "text-blue-500",
    Executions: "text-purple-500",
    "Success Rate": "text-green-500"
  };

  const getGradient = (c) => {
    switch (c) {
      case 'green': return 'bg-gradient-to-r from-green-500 to-emerald-500';
      case 'blue': return 'bg-gradient-to-r from-blue-500 to-cyan-500';
      case 'red': return 'bg-gradient-to-r from-red-500 to-pink-500';
      case 'purple': return 'bg-gradient-to-r from-purple-500 to-pink-500';
      default: return 'bg-gradient-to-r from-blue-500 to-cyan-500';
    }
  };

  return (
    <motion.div
      whileHover={{ y: -3, scale: 1.01 }}
      transition={{ type: "spring", stiffness: 300 }}
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 sm:p-5 shadow-sm hover:shadow-md transition-all duration-200"
    >
      <div className="flex justify-between items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs sm:text-sm font-semibold text-gray-500 dark:text-gray-400 truncate tracking-wide">{title}</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white mt-1 tracking-tight truncate">{value}</h2>
          {metaContent && (
            <p className={`text-[11px] sm:text-xs mt-1 font-medium ${metaColor[title] || 'text-gray-500'}`}>
              <span className="flex items-center gap-1">
                {metaContent}
              </span>
            </p>
          )}
        </div>
        <motion.div
          whileHover={{ rotate: 8 }}
          className={`${getGradient(color)} text-white p-2.5 sm:p-3 rounded-xl shadow-xs flex-shrink-0`}
        >
          {icon}
        </motion.div>
      </div>
    </motion.div>
  );
}

// ============================================================================
// WORKFLOW CARD COMPONENT - UPDATED
// ============================================================================

function WorkflowCard({
  id,
  title,
  status,
  success,
  desc,
  executions,
  nodeCount,
  triggerType,
  ownerTeam,
  isRunning,
  canEdit,
  canCreate,
  canDelete,
  onEdit,
  onDuplicate,
  onDelete,
  onRun,
  onPause,
  onActivate,
  onViewExecutions,
  showExecutions,
  executionsData,
  loadingExecutions,
}) {
  const statusStyles = {
    Active: "bg-green-100 text-green-700 border border-green-200",
    Failed: "bg-red-100 text-red-700 border border-red-200",
    Inactive: "bg-gray-100 text-gray-600 border border-gray-200",
    Paused: "bg-yellow-100 text-yellow-700 border border-yellow-200",
    Draft: "bg-blue-100 text-blue-700 border border-blue-200",
  };

  const dotColor = {
    Active: "bg-green-500",
    Failed: "bg-red-500",
    Inactive: "bg-gray-400",
    Paused: "bg-yellow-500",
    Draft: "bg-blue-500",
  };

  const [openMenu, setOpenMenu] = useState(false);

  const getSuccessColor = (rate) => {
    if (rate >= 90) return "text-green-600";
    if (rate >= 70) return "text-yellow-600";
    return "text-red-600";
  };

  return (
    <motion.div
      className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-gray-700 rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow"
      whileHover={{ y: -4, boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.1)" }}
      transition={{ duration: 0.2 }}
    >
      {/* Header */}
      <div className="flex justify-between items-start mb-3">
        <div className="flex flex-col gap-2 flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-lg text-gray-900 dark:text-white truncate">
              #{id} {title}
            </h3>
            <span className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${statusStyles[status] || statusStyles.Inactive}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${dotColor[status] || dotColor.Inactive}`}></span>
              {status}
            </span>
          </div>
          <p className="text-sm text-gray-500 leading-snug line-clamp-2">
            {desc}
          </p>
        </div>

        <div className="relative ml-2 shrink-0">
          <MoreVertical
            size={18}
            className="text-gray-500 dark:text-gray-300 cursor-pointer hover:text-gray-700 dark:hover:text-gray-100"
            onClick={() => setOpenMenu(!openMenu)}
          />
          {openMenu && (
            <div className="absolute right-0 mt-2 w-44 bg-white dark:bg-slate-900 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg z-10 py-1">
              {canEdit && <button
                onClick={() => { onEdit(); setOpenMenu(false); }}
                className="flex items-center gap-2 w-full px-4 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 transition"
              >
                <SquarePen size={14} /> Edit
              </button>}
              {canCreate && <button
                onClick={() => { onDuplicate(); setOpenMenu(false); }}
                className="flex items-center gap-2 w-full px-4 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 transition"
              >
                <Copy size={14} /> Duplicate
              </button>}
              <button
                onClick={() => { onViewExecutions(); setOpenMenu(false); }}
                className="flex items-center gap-2 w-full px-4 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 transition"
              >
                <Clock size={14} /> View Executions
              </button>
              <hr className="my-1 border-gray-200 dark:border-gray-700" />
              {canDelete && <button
                onClick={() => { onDelete(); setOpenMenu(false); }}
                className="flex items-center gap-2 w-full px-4 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition"
              >
                <Trash2 size={14} /> Delete
              </button>}
            </div>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-4">
        <div className="bg-gray-50 dark:bg-[#1F2937] p-3 rounded-xl border border-gray-200 dark:border-gray-700 text-center">
          <p className={`font-bold text-lg ${getSuccessColor(success)}`}>
            {success}%
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400">Success Rate</p>
        </div>
        <div className="bg-gray-50 dark:bg-[#1F2937] p-3 rounded-xl border border-gray-200 dark:border-gray-700 text-center">
          <p className="font-bold text-lg text-gray-900 dark:text-white">
            {executions || 0}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400">Executions</p>
        </div>
        <div className="bg-gray-50 dark:bg-[#1F2937] p-3 rounded-xl border border-gray-200 dark:border-gray-700 text-center">
          <p className="font-bold text-lg text-gray-900 dark:text-white">
            {nodeCount || 0}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400">Steps</p>
        </div>
      </div>

      {/* Meta Info */}
      <div className="flex flex-wrap items-center gap-3 mb-4 text-xs text-gray-500 dark:text-gray-400">
        <span className="flex items-center gap-1">
          <Zap size={12} /> {triggerType || 'manual'}
        </span>
        <span className="flex items-center gap-1">
          <Users size={12} /> {ownerTeam || 'default'}
        </span>
        {executions > 0 && (
          <span className="flex items-center gap-1">
            <Clock size={12} /> Last run: {new Date().toLocaleDateString()}
          </span>
        )}
      </div>

      {/* Executions Expand */}
      {showExecutions && (
        <div className="mt-3 mb-3 p-3 bg-gray-50 dark:bg-gray-800/50 rounded-xl border border-gray-200 dark:border-gray-700">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-semibold text-gray-600 dark:text-gray-400">
              Recent Executions
            </span>
            <span className="text-xs text-gray-400">
              {executionsData?.length || 0} runs
            </span>
          </div>
          {loadingExecutions ? (
            <div className="flex justify-center py-2">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500"></div>
            </div>
          ) : executionsData?.length > 0 ? (
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {executionsData.slice(0, 5).map((exec, idx) => (
                <div key={idx} className="flex justify-between items-center text-xs p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700">
                  <span className="font-mono text-gray-600 dark:text-gray-400">{exec.id}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${exec.status === 'completed' ? 'bg-green-100 text-green-600' :
                      exec.status === 'running' ? 'bg-blue-100 text-blue-600' :
                        exec.status === 'failed' ? 'bg-red-100 text-red-600' :
                          'bg-gray-100 text-gray-600'
                    }`}>
                    {exec.status}
                  </span>
                  <span className="text-gray-400">{exec.progress}%</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-gray-400 text-center py-2">No executions yet</p>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap gap-2">
        {canEdit && <button
          onClick={onRun}
          disabled={isRunning}
          className="flex items-center gap-1 px-3 py-1.5 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white rounded-lg text-sm transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isRunning ? (
            <>
              <div className="animate-spin rounded-full h-3 w-3 border-2 border-white border-t-transparent" />
              Running...
            </>
          ) : (
            <>
              <Play size={14} /> Run
            </>
          )}
        </button>}

        {canEdit && (status === "Active" ? (
          <button
            onClick={onPause}
            className="flex items-center gap-1 px-3 py-1.5 border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-[#1F2937] text-gray-900 dark:text-white rounded-lg text-sm transition"
          >
            <Pause size={14} /> Pause
          </button>
        ) : status === "Paused" ? (
          <button
            onClick={onActivate}
            className="flex items-center gap-1 px-3 py-1.5 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white rounded-lg text-sm transition"
          >
            <Play size={14} /> Activate
          </button>
        ) : (
          <button
            onClick={onActivate}
            className="flex items-center gap-1 px-3 py-1.5 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-lg text-sm transition"
          >
            <Play size={14} /> Activate
          </button>
        ))}

        {canEdit && <button
          onClick={onEdit}
          className="flex items-center gap-1 px-3 py-1.5 border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-[#1F2937] text-gray-900 dark:text-white rounded-lg text-sm transition"
        >
          <SquarePen size={14} strokeWidth={2} /> Edit
        </button>}

        <button
          onClick={onViewExecutions}
          className="flex items-center gap-1 px-3 py-1.5 border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-[#1F2937] text-gray-900 dark:text-white rounded-lg text-sm transition"
        >
          <Clock size={14} /> {showExecutions ? 'Hide' : 'History'}
        </button>
      </div>
    </motion.div>
  );
}
