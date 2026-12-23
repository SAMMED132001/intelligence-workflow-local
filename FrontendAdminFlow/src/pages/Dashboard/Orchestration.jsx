// FrontendAdminFlow/src/pages/Dashboard/Orchestration.jsx

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Zap,
  Play,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  ChevronRight,
  User,
  RotateCcw,
  Pause,
  PlayCircle,
  Terminal,
  Settings,
  Activity,
  TrendingUp,
  Cloud,
  RefreshCw
} from 'lucide-react';

import api from "../../utils/axiosConfig";
import toast from "../../components/toast";

// ============================================================================
// API SERVICE
// ============================================================================

const orchestrationService = {
  getExecutions: () => api.get('/orchestration/executions'),
  getStats: () => api.get('/orchestration/stats'),
  getEvents: () => api.get('/orchestration/events'),

  pauseExecution: (rawId) =>
    api.post(`/orchestration/executions/${rawId}/pause`),

  resumeExecution: (rawId) =>
    api.post(`/orchestration/executions/${rawId}/resume`),
};

// ============================================================================
// STAT META
// ============================================================================

const STAT_META = {
  Running: {
    icon: PlayCircle,
    color: 'text-blue-500',
    bg: 'bg-blue-50',
    iconBg: 'bg-blue-500',
    sub: 'Active now',
    statusColor: 'text-green-500'
  },

  Completed: {
    icon: CheckCircle2,
    color: 'text-green-500',
    bg: 'bg-green-50',
    iconBg: 'bg-green-500',
    sub: 'This session',
    statusColor: 'text-green-500'
  },

  Failed: {
    icon: XCircle,
    color: 'text-red-500',
    bg: 'bg-red-50',
    iconBg: 'bg-red-500',
    sub: 'Need review',
    statusColor: 'text-red-500'
  },

  'Avg Duration': {
    icon: TrendingUp,
    color: 'text-purple-500',
    bg: 'bg-purple-50',
    iconBg: 'bg-gradient-to-br from-purple-500 to-pink-500',
    sub: 'Finished run',
    statusColor: 'text-green-500'
  },
};

const LOG_LEVEL_COLOR = {
  INFO: 'text-green-400',
  WARN: 'text-yellow-400',
  ERROR: 'text-red-400',
};

// ============================================================================
// MAIN COMPONENT
// ============================================================================

const Orchestration = () => {
  const [activeTab, setActiveTab] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [executions, setExecutions] = useState([]);
  const [stats, setStats] = useState(null);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [logFilterExecId, setLogFilterExecId] = useState(null);

  // ==========================================================================
  // LOAD DATA
  // ==========================================================================

  const loadAll = useCallback(async (showRefresh = false) => {
    try {
      if (showRefresh) {
        setRefreshing(true);
      }

      const [execRes, statsRes, eventsRes] = await Promise.all([
        orchestrationService.getExecutions(),
        orchestrationService.getStats(),
        orchestrationService.getEvents(),
      ]);

      // Guard against duplicate execution records from the API (e.g. the
      // same execution appearing twice after a refresh) — keep the latest
      // occurrence of each id so cards don't share a React key and end up
      // rendering mismatched data for one another.
      const rawExecutions = execRes.data || [];
      const dedupedExecutions = Array.from(
        new Map(rawExecutions.map((e) => [e.id, e])).values()
      );

      setExecutions(dedupedExecutions);
      setStats(statsRes.data || null);
      setEvents(eventsRes.data || []);

    } catch (err) {
      console.error('Failed to load orchestration data:', err);
      toast.error('Failed to load orchestration data');

    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // ==========================================================================
  // AUTO REFRESH
  // ==========================================================================

  useEffect(() => {
    loadAll();

    const interval = setInterval(() => {
      loadAll();
    }, 8000);

    return () => clearInterval(interval);
  }, [loadAll]);

  // ==========================================================================
  // PAUSE
  // ==========================================================================

  const handlePause = async (rawId) => {
    try {
      await orchestrationService.pauseExecution(rawId);

      await loadAll(true);

      toast.success('Execution paused successfully');

    } catch (err) {
      console.error('Failed to pause execution:', err);

      toast.error(
        err.response?.data?.detail || 'Failed to pause execution'
      );
    }
  };

  // ==========================================================================
  // RESUME
  // ==========================================================================

  const handleResume = async (rawId) => {
    try {
      await orchestrationService.resumeExecution(rawId);

      await loadAll(true);

      toast.success('Execution resumed successfully');

    } catch (err) {
      console.error('Failed to resume execution:', err);

      toast.error(
        err.response?.data?.detail || 'Failed to resume execution'
      );
    }
  };

  // ==========================================================================
  // VIEW LOGS
  // ==========================================================================

  const handleViewLogs = (execId) => {
    setLogFilterExecId((prev) =>
      prev === execId ? null : execId
    );
  };

  // ==========================================================================
  // STATS
  // ==========================================================================

  const statsList = useMemo(() => {
    // These come from the all-time /stats endpoint (accurate totals), while
    // the Live Execution Feed below is intentionally a capped recent window
    // (backend defaults to the latest 50). We label that scope explicitly
    // instead of quietly truncating the summary counts to match the feed.
    const base = [
      {
        label: 'Running',
        value: stats ? String(stats.running) : '0'
      },
      {
        label: 'Completed',
        value: stats ? String(stats.completed) : '0'
      },
      {
        label: 'Failed',
        value: stats ? String(stats.failed) : '0'
      },
      {
        label: 'Avg Duration',
        value: stats ? stats.avg_duration : '0m'
      },
    ];

    return base.map((s) => ({
      ...s,
      ...STAT_META[s.label]
    }));

  }, [stats]);

  // ==========================================================================
  // FILTER EXECUTIONS
  // ==========================================================================

  const filteredExecutions = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();

    return executions.filter((exec) => {

      const matchesTab =
        activeTab === 'All' ||
        exec.status?.toLowerCase() === activeTab.toLowerCase();

      const matchesSearch =
        !term ||
        exec.workflow_name?.toLowerCase().includes(term) ||
        exec.id?.toLowerCase().includes(term) ||
        exec.triggered_by?.toLowerCase().includes(term);

      return matchesTab && matchesSearch;
    });

  }, [executions, activeTab, searchTerm]);

  const pausedCount = executions.filter(
    (e) => e.status?.toLowerCase() === 'paused'
  ).length;

  const runningCount = executions.filter(
    (e) => e.status?.toLowerCase() === 'running'
  ).length;

  const visibleEvents = logFilterExecId
    ? events.filter((e) => e.executionId === logFilterExecId)
    : events;

  // ==========================================================================
  // ANIMATION
  // ==========================================================================

  const containerVariants = {
    hidden: {},

    visible: {
      transition: {
        staggerChildren: 0.12
      }
    }
  };

  const itemVariants = {
    hidden: {
      opacity: 0,
      y: 25
    },

    visible: {
      opacity: 1,
      y: 0,

      transition: {
        duration: 0.5
      }
    }
  };

  // ==========================================================================
  // RENDER
  // ==========================================================================

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="w-full max-w-[2200px] mx-auto flex flex-col gap-6 sm:gap-7 lg:gap-8 px-2 sm:px-3 lg:px-4 pb-6 sm:pb-8 lg:pb-10 overflow-x-hidden"
    >

      {/* ================================================================
          HEADER
      ================================================================ */}

      <motion.div
        variants={itemVariants}
        className="flex flex-col gap-1"
      >

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 w-full">

          <div className="flex items-center gap-2 sm:gap-3 min-w-0">

            <Zap
              size={28}
              className="text-blue-500 shrink-0 sm:w-8 sm:h-8"
            />

            <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-bold leading-tight text-slate-900 dark:text-white tracking-tight truncate">
              Orchestration Engine
            </h1>

          </div>

          <button
            onClick={() => loadAll(true)}
            disabled={refreshing}
            className="w-full sm:w-auto shrink-0 flex items-center justify-center gap-2 px-4 py-2.5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#263244] text-slate-700 dark:text-slate-200 rounded-xl shadow-sm hover:bg-slate-50 dark:hover:bg-[#1E293B] hover:border-blue-300 dark:hover:border-blue-500/50 transition-all duration-200 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={refreshing ? 'animate-spin' : ''}
            />

            <span className="text-sm font-medium">
              Refresh
            </span>
          </button>

        </div>

        <p className="mt-1 text-slate-500 dark:text-slate-400 text-sm leading-6 max-w-[850px]">
          Monitor real-time workflow executions, step-by-step progress and execution history
        </p>

      </motion.div>


      {/* ================================================================
          STATS CARDS
      ================================================================ */}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 lg:gap-5">

        {statsList.map((stat, i) => (

          <motion.div
            key={i}
            variants={itemVariants}
            whileHover={{
              y: -8,
              scale: 1.03,
              boxShadow: "0 20px 40px rgba(0,0,0,0.15)"
            }}
            whileTap={{
              scale: 0.98
            }}
            transition={{
              delay: i * 0.1
            }}
            className="group bg-white dark:bg-[#111827] p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-[#263244] shadow-sm relative overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-blue-200 dark:hover:border-blue-500/30"
          >

            <div className="flex justify-between items-start mb-4">

              <div className="flex flex-col">

                <span className="text-slate-500 dark:text-slate-400 text-sm">
                  {stat.label}
                </span>

                <span className="text-slate-900 dark:text-white mt-1 text-3xl sm:text-4xl font-bold tracking-tight">
                  {stat.value}
                </span>

              </div>

              <motion.div
                animate={{
                  boxShadow: [
                    "0 0 0 rgba(0,0,0,0)",
                    "0 0 20px rgba(59,130,246,.4)",
                    "0 0 0 rgba(0,0,0,0)"
                  ]
                }}
                transition={{
                  duration: 2,
                  repeat: Infinity
                }}
                className={`p-3 rounded-xl ${stat.iconBg} text-white shadow-lg`}
              >
                <stat.icon size={24} />
              </motion.div>

            </div>

            <div className="flex items-center gap-1 mt-2">

              <span
                className={`text-xs font-semibold ${stat.statusColor}`}
              >
                ↗ {stat.sub}
              </span>

            </div>

          </motion.div>

        ))}

      </div>


      {/* ================================================================
          LIVE EXECUTION FEED
      ================================================================ */}

      <motion.div
        variants={itemVariants}
        className="w-full bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-[#263244] shadow-sm p-4 sm:p-5 lg:p-6 transition-colors duration-300"
      >

        <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 lg:gap-5 mb-6 lg:mb-7">

          <div className="flex items-start sm:items-center gap-3 min-w-0">

            <div className="w-10 h-10 sm:w-11 sm:h-11 shrink-0 flex items-center justify-center bg-purple-50 dark:bg-purple-950/40 border border-purple-100 dark:border-purple-900/50 rounded-xl text-purple-500 dark:text-purple-400">
              <Activity size={20} />
            </div>

            <div>

              <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white flex flex-wrap items-center gap-2">

                Live Execution Feed

                <span className="border border-blue-200 dark:border-blue-500/30 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 text-[10px] px-2.5 py-0.5 rounded-full uppercase font-bold tracking-wider flex items-center gap-1.5">

                  <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse" />

                  {runningCount} LIVE

                </span>

              </h2>

              <p className="text-xs text-slate-400 dark:text-slate-500">
                Showing {executions.length}
                {stats?.total ? ` of ${stats.total} total` : ''} executions — {pausedCount} paused
              </p>

            </div>

          </div>


          <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3 w-full xl:w-auto min-w-0">

            <div className="relative w-full lg:w-64 xl:w-72 shrink-0">

              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                size={16}
              />

              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search workflows..."
                className="w-full h-10 pl-10 pr-4 bg-slate-50 dark:bg-[#0F172A] border border-slate-200 dark:border-[#263244] rounded-xl text-sm text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-blue-400 dark:focus:border-blue-500/60 focus:ring-2 focus:ring-blue-500/10 transition-all"
              />

            </div>


            <div
              className="flex overflow-x-auto w-full lg:w-auto max-w-full bg-slate-50 dark:bg-[#0F172A] p-1 rounded-full border border-slate-200 dark:border-[#263244] [&::-webkit-scrollbar]:hidden"
              style={{
                scrollbarWidth: 'none',
                msOverflowStyle: 'none'
              }}
            >

              {[
                'All',
                'Running',
                'Completed',
                'Failed',
                'Paused'
              ].map((tab) => (

                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`whitespace-nowrap flex-shrink-0 px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                    activeTab === tab
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-white/70 dark:hover:bg-[#1E293B]'
                  }`}
                >
                  {tab}
                </button>

              ))}

            </div>

          </div>

        </div>


        {/* ================================================================
            EXECUTION CARDS
        ================================================================ */}

        <div className="flex flex-col gap-4 sm:gap-5 min-h-[300px]">

          <AnimatePresence mode="popLayout">

            {loading ? (

              <motion.div
                key="loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex flex-col items-center justify-center text-center py-20 w-full"
              >

                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500" />

                <p className="text-sm text-gray-400 mt-4">
                  Loading executions...
                </p>

              </motion.div>

            ) : filteredExecutions.length > 0 ? (

              filteredExecutions.map((exec, i) => (

                <motion.div
                  key={exec.id}
                  layout
                  initial={{
                    opacity: 0,
                    x: -20
                  }}
                  animate={{
                    opacity: 1,
                    x: 0
                  }}
                  exit={{
                    opacity: 0,
                    scale: 0.95
                  }}
                  transition={{
                    type: 'spring',
                    stiffness: 300,
                    damping: 30,
                    delay: i * 0.05
                  }}
                >

                  <ExecutionCard
                    exec={exec}
                    onPause={handlePause}
                    onResume={handleResume}
                    onViewLogs={handleViewLogs}
                    logsActive={logFilterExecId === exec.id}
                  />

                </motion.div>

              ))

            ) : (

              <motion.div
                key="empty"
                initial={{
                  opacity: 0,
                  y: 10
                }}
                animate={{
                  opacity: 1,
                  y: 0
                }}
                exit={{
                  opacity: 0
                }}
                className="flex flex-col items-center justify-center text-center py-20 w-full"
              >

                <div className="w-20 h-20 bg-slate-50 dark:bg-[#1E293B] border border-slate-200 dark:border-[#334155] rounded-full flex items-center justify-center mb-4">

                  <Settings
                    size={40}
                    className="text-slate-300 dark:text-slate-500 animate-spin-slow"
                  />

                </div>

                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {searchTerm.trim()
                    ? `No workflows match "${searchTerm.trim()}"`
                    : `No ${activeTab} executions`}
                </h3>

                <p className="text-sm text-gray-400 mt-1">
                  {searchTerm.trim()
                    ? 'Try a different workflow name, execution ID, or triggered-by user.'
                    : `There are no workflows currently in the ${activeTab.toLowerCase()} state.`}
                </p>

              </motion.div>

            )}

          </AnimatePresence>

        </div>

      </motion.div>


      {/* ================================================================
          SYSTEM EVENT LOG
      ================================================================ */}

      <div className="w-full bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-[#263244] shadow-sm overflow-hidden transition-colors duration-300">

        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-[#263244] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">

          <div className="flex items-center gap-3">

            <div className="p-2 bg-slate-100 dark:bg-[#1E293B] rounded-lg text-slate-500 dark:text-slate-300 shrink-0">
              <Terminal size={18} />
            </div>

            <div>

              <h3 className="font-bold text-slate-900 dark:text-white">
                System Event Log
              </h3>

              <p className="text-xs text-slate-400 dark:text-slate-500">
                Real-time engine events & alerts
              </p>

            </div>

          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">

            <span className="flex items-center gap-1.5 text-[10px] font-bold text-green-500 uppercase tracking-widest">

              <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />

              Streaming

            </span>

          </div>

        </div>


        <div className="p-4 sm:p-5 lg:p-6">

          <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-[#263244] shadow-sm">

            <div className="flex items-center gap-2 px-4 py-3 bg-slate-50 dark:bg-[#0F172A] border-b border-slate-200 dark:border-[#263244]">

              <div className="flex gap-1.5">

                <div className="w-3 h-3 rounded-full bg-[#FF5F56]" />
                <div className="w-3 h-3 rounded-full bg-[#FFBD2E]" />
                <div className="w-3 h-3 rounded-full bg-[#27C93F]" />

              </div>

              <span className="text-gray-400 dark:text-gray-500 text-xs ml-2 font-mono">

                orchestration-engine.log
                {logFilterExecId
                  ? ` — filtered: ${logFilterExecId}`
                  : ''}

              </span>


              {logFilterExecId && (

                <button
                  onClick={() => setLogFilterExecId(null)}
                  className="ml-auto text-[10px] text-gray-400 hover:text-gray-200 font-mono underline"
                >
                  Clear Filter
                </button>

              )}

            </div>


            <div className="p-3 sm:p-4 bg-[#0A0F1C] font-mono text-[13px] relative group">

              <div className="space-y-1.5 text-gray-400 max-h-[240px] overflow-y-auto overflow-x-auto scrollbar-thin scrollbar-thumb-white/10 [scrollbar-width:thin]">

                <AnimatePresence initial={false}>

                  {visibleEvents.length === 0 ? (

                    <p
                      key="empty"
                      className="text-gray-600"
                    >
                      No events yet.
                    </p>

                  ) : (

                    visibleEvents.map((log, i) => (

                      <motion.p
                        key={`event-${i}`}
                        initial={{
                          opacity: 0,
                          x: -10
                        }}
                        animate={{
                          opacity: 1,
                          x: 0
                        }}
                        transition={{
                          delay: i * 0.05
                        }}
                        className="whitespace-pre"
                      >

                        <span className="text-gray-500 mr-2">
                          {log.time}
                        </span>

                        <span
                          className={
                            LOG_LEVEL_COLOR[log.level] ||
                            'text-gray-400'
                          }
                        >
                          [{log.level || 'INFO'}]
                        </span>

                        {' '}

                        {log.message}

                      </motion.p>

                    ))

                  )}

                  <p
                    key="cursor"
                    className="flex items-center gap-2 mt-2 text-purple-400"
                  >
                    &gt;

                    <span className="w-2 h-4 bg-purple-400 rounded-sm animate-pulse" />

                  </p>

                </AnimatePresence>

              </div>

            </div>

          </div>

        </div>

      </div>

    </motion.div>
  );
};


// ============================================================================
// EXECUTION CARD COMPONENT
// ============================================================================

const ExecutionCard = ({
  exec,
  onPause,
  onResume,
  onViewLogs,
  logsActive
}) => {

  const [expanded, setExpanded] = useState(false);

  // Backend stores status lowercase ("running", "completed", "paused",
  // "failed") — normalize before comparing so badges, colors, and the
  // pause/resume buttons actually match real data.
  const statusLower = (exec.status || '').toLowerCase();
  const statusDisplay = exec.status
    ? exec.status.charAt(0).toUpperCase() + exec.status.slice(1).toLowerCase()
    : 'Pending';

  const isRunning = statusLower === 'running';
  const isCompleted = statusLower === 'completed';
  const isPaused = statusLower === 'paused';
  const isFailed = statusLower === 'failed';

  const timelineSteps =
    exec.steps && exec.steps.length > 0
      ? exec.steps
      : [
          {
            title: exec.current_step || 'No steps recorded yet',
            status: 'pending',
            duration_label: ''
          }
        ];

  // Derive progress from actual step counts instead of trusting a
  // separately-computed backend field, which can drift out of sync
  // (e.g. showing 100% when 0/1 steps are complete).
  const totalSteps =
    exec.total_steps ||
    (exec.steps && exec.steps.length) ||
    1;

  const completedStepsFromArray = exec.steps
    ? exec.steps.filter((s) => s.status === 'completed').length
    : undefined;

  const completedSteps = Math.min(
    exec.current_step_number ?? completedStepsFromArray ?? 0,
    totalSteps
  );

  const progressPercent = isCompleted
    ? 100
    : Math.round((completedSteps / totalSteps) * 100);

  // Fall back to a client-computed elapsed time when the backend value
  // is missing or reads "0s" but we have timestamps to work with.
  const formatDuration = (ms) => {
    if (ms < 0) return '0s';
    const totalSec = Math.floor(ms / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  };

  const elapsedLabel = (() => {
    if (exec.elapsed && exec.elapsed !== '0s') return exec.elapsed;

    const endTimestamp =
      exec.completed_at || exec.finished_at || exec.ended_at || exec.updated_at;

    if (exec.started_at && (endTimestamp || isRunning)) {
      const start = new Date(exec.started_at).getTime();
      const end = endTimestamp ? new Date(endTimestamp).getTime() : Date.now();

      if (!Number.isNaN(start) && !Number.isNaN(end) && end >= start) {
        return formatDuration(end - start);
      }
    }

    return exec.elapsed || '0s';
  })();

  return (

    <motion.div
      whileHover={{
        y: -6,
        boxShadow: "0 20px 40px rgba(0,0,0,.12)"
      }}
      transition={{
        duration: 0.25
      }}
      className="w-full p-4 sm:p-5 lg:p-6 rounded-2xl border border-slate-200 dark:border-[#263244] bg-white dark:bg-[#111827] relative transition-all duration-300 hover:shadow-lg hover:border-blue-200 dark:hover:border-blue-500/30 overflow-hidden"
    >

      {/* ================================================================
          STATUS INDICATORS
      ================================================================ */}

      {isRunning && (
        <div className="absolute top-0 left-0 right-0 h-1 bg-blue-500 animate-pulse" />
      )}

      {isPaused && (
        <div className="absolute top-0 left-0 right-0 h-1 bg-orange-500" />
      )}

      {isCompleted && (
        <div className="absolute top-0 left-0 right-0 h-1 bg-[#00C853]" />
      )}


      {/* ================================================================
          ID + EXPAND BUTTON
      ================================================================ */}

      <div className="absolute right-4 sm:right-6 top-4 sm:top-6 flex flex-col items-end gap-1 z-10">

        <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono max-w-[45vw] truncate">
          # {exec.id}
        </span>

        <motion.button
          whileHover={{
            scale: 1.08
          }}
          whileTap={{
            scale: 0.95
          }}
          onClick={() => setExpanded(!expanded)}
          className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 font-bold text-xs flex items-center gap-1 transition-all"
        >

          {expanded ? 'Collapse' : 'Expand'}

          <ChevronRight
            size={14}
            className={`transition-transform duration-300 ${
              expanded ? 'rotate-90' : ''
            }`}
          />

        </motion.button>

      </div>


      {/* ================================================================
          STATUS / PRIORITY / WORKFLOW
      ================================================================ */}

      <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-4 pr-20 sm:pr-24">

        <span
          className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${
            isRunning
              ? 'bg-[#0EA5E9] text-white'
              : isCompleted
              ? 'bg-[#00C853] text-white'
              : isPaused
              ? 'bg-orange-500 text-white'
              : 'bg-gray-500 text-white'
          }`}
        >

          {isRunning && (
            <span className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" />
          )}

          {statusDisplay}

        </span>


        <span
          className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
            exec.priority === 'CRITICAL'
              ? 'border border-red-300 bg-red-50 dark:bg-red-900/20 text-red-600'
              : exec.priority === 'HIGH'
              ? 'border border-orange-300 bg-orange-50 dark:bg-orange-900/20 text-orange-600'
              : 'border border-gray-200 bg-gray-50 dark:bg-gray-800 text-gray-500'
          }`}
        >
          {exec.priority}
        </span>


        {exec.workflow_name && (

          <span className="max-w-full truncate px-3 py-1 rounded-full text-[10px] font-medium bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-800/70">
            {exec.workflow_name}
          </span>

        )}

      </div>


      {/* ================================================================
          WORKFLOW NAME
      ================================================================ */}

      <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white mb-5 sm:mb-6 break-words pr-16 sm:pr-20">
        {exec.workflow_name || 'Unnamed Workflow'}
      </h3>


      {/* ================================================================
          EXECUTION INFO
      ================================================================ */}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 mb-6 sm:mb-8">

        {/* Triggered By */}

        <div className="flex items-center gap-2 sm:gap-3">

          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-slate-100 dark:bg-[#1E293B] flex items-center justify-center text-slate-500 dark:text-slate-300 overflow-hidden shrink-0">

            {exec.avatarUrl ? (

              <img
                src={exec.avatarUrl}
                alt={exec.triggered_by || 'User'}
                className="w-full h-full object-cover"
              />

            ) : (

              <User size={16} className="sm:w-5 sm:h-5" />

            )}

          </div>


          <div>

            <p className="text-[9px] sm:text-[10px] text-gray-400 uppercase font-medium tracking-wider">
              Triggered by
            </p>

            <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 break-words">
              {exec.triggered_by || 'Unassigned'}
            </p>

          </div>

        </div>


        {/* Elapsed */}

        <div className="flex items-center gap-2 sm:gap-3">

          <div>

            <p className="text-[9px] sm:text-[10px] text-gray-400 uppercase font-medium tracking-wider">
              Elapsed
            </p>

            <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200">
              {elapsedLabel}
            </p>

          </div>

        </div>

      </div>


      {/* ================================================================
          CURRENT STEP
      ================================================================ */}

      {isRunning && exec.current_step && (

        <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 rounded-xl p-3 mb-6 flex items-start sm:items-center gap-3">

          <div className="p-1.5 bg-blue-100 dark:bg-blue-900/40 rounded-lg text-blue-600 shrink-0">

            <Cloud size={14} />

          </div>

          <p className="text-sm text-blue-700 dark:text-blue-400">

            Currently executing:

            {' '}

            <span className="font-bold">
              {exec.current_step}
            </span>

          </p>

        </div>

      )}

      {isCompleted && (

        <div className="bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-900/50 rounded-xl p-3 mb-6 flex items-start sm:items-center gap-3">

          <div className="p-1.5 bg-green-100 dark:bg-green-900/40 rounded-lg text-green-600 shrink-0">

            <CheckCircle2 size={14} />

          </div>

          <p className="text-sm text-green-700 dark:text-green-400 font-bold">
            Workflow completed successfully
          </p>

        </div>

      )}

      {isFailed && exec.current_step && (

        <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl p-3 mb-6 flex items-start sm:items-center gap-3">

          <div className="p-1.5 bg-red-100 dark:bg-red-900/40 rounded-lg text-red-600 shrink-0">

            <XCircle size={14} />

          </div>

          <p className="text-sm text-red-700 dark:text-red-400">

            Failed at:

            {' '}

            <span className="font-bold">
              {exec.current_step}
            </span>

          </p>

        </div>

      )}


      {/* ================================================================
          PROGRESS
      ================================================================ */}

      <div className="space-y-6">

        <div>

          <div className="flex justify-between items-center mb-2">

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Overall progress — {completedSteps}/{totalSteps} steps
            </p>

            <p className="text-xs font-bold text-slate-900 dark:text-white">
              {progressPercent}%
            </p>

          </div>


          <div
            onClick={() => setExpanded(!expanded)}
            className="h-2 w-full bg-slate-100 dark:bg-[#1E293B] rounded-full overflow-hidden cursor-pointer group/bar"
          >

            <motion.div
              initial={{
                width: 0
              }}
              animate={{
                width: `${progressPercent}%`
              }}
              transition={{
                duration: 1.2
              }}
              className={`h-full relative ${
                isCompleted
                  ? 'bg-[#00C853]'
                  : isPaused
                  ? 'bg-orange-500'
                  : 'bg-gradient-to-r from-blue-400 to-cyan-400'
              }`}
            >

              <motion.div
                animate={{
                  x: ['-100%', '200%']
                }}
                transition={{
                  duration: 2,
                  repeat: Infinity,
                  ease: "linear"
                }}
                className="absolute inset-0 w-20 bg-white/20 skew-x-12"
              />

              <div className="absolute inset-0 bg-white/20 opacity-0 group-hover/bar:opacity-100 transition-opacity" />

            </motion.div>

          </div>

        </div>


        {/* ================================================================
            STEP TIMELINE
        ================================================================ */}

        <motion.div
          initial={false}
          animate={{
            height: expanded ? 'auto' : 0,
            opacity: expanded ? 1 : 0
          }}
          transition={{
            type: "spring",
            stiffness: 120,
            damping: 18
          }}
          className="overflow-hidden"
        >

          <div className="py-4 space-y-4">

            <p className="text-[10px] text-gray-400 uppercase font-medium tracking-widest">
              Step Timeline
            </p>


            <div className="space-y-0 relative pl-2">

              <div className="absolute left-[17px] top-4 bottom-4 w-[2px] bg-slate-200 dark:bg-[#334155]" />


              {timelineSteps.map((step, idx) => (

                <motion.div
                  key={idx}
                  whileHover={{
                    x: 8
                  }}
                  className="flex items-center gap-4 py-2 group/step"
                >

                  <div
                    className={`relative z-10 w-5 h-5 rounded-full flex items-center justify-center ${
                      step.status === 'completed'
                        ? 'bg-green-50 text-green-500 border border-green-200'
                        : step.status === 'running'
                        ? 'bg-blue-50 text-blue-500 border border-blue-200 animate-pulse'
                        : 'bg-slate-50 dark:bg-[#1E293B] text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-[#334155]'
                    }`}
                  >

                    {step.status === 'completed' ? (

                      <CheckCircle2 size={12} />

                    ) : step.status === 'running' ? (

                      <RotateCcw
                        size={12}
                        className="animate-spin-slow"
                      />

                    ) : (

                      <Clock size={12} />

                    )}

                  </div>


                  <div className="flex-1 flex justify-between items-center">

                    <span
                      className={`text-sm font-semibold transition-colors ${
                        step.status === 'completed'
                          ? 'text-green-600 dark:text-green-400'
                          : step.status === 'running'
                          ? 'text-blue-600 dark:text-blue-400'
                          : 'text-gray-400'
                      }`}
                    >
                      {step.title}
                    </span>


                    <div className="flex items-center gap-2">

                      {step.status === 'running' && (

                        <span className="bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 text-[10px] px-2 py-0.5 rounded-full font-bold">
                          LIVE
                        </span>

                      )}

                      <span className="text-[10px] font-mono text-gray-400">
                        {step.duration_label || ''}
                      </span>

                    </div>

                  </div>

                </motion.div>

              ))}

            </div>

          </div>

        </motion.div>


        {/* ================================================================
            ACTION BUTTONS
        ================================================================ */}

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-3 pt-4 sm:pt-2">

          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full sm:w-auto">

            {isRunning ? (

              <button
                onClick={() => onPause(exec.raw_id)}
                className="flex-1 sm:flex-none justify-center px-4 sm:px-6 py-2 bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800/70 rounded-xl text-sm font-bold text-orange-600 dark:text-orange-400 flex items-center gap-2 hover:bg-orange-100 dark:hover:bg-orange-900/30 transition-colors"
              >

                <Pause
                  size={16}
                  fill="currentColor"
                />

                Pause

              </button>

            ) : isPaused ? (

              <button
                onClick={() => onResume(exec.raw_id)}
                className="flex-1 sm:flex-none justify-center px-4 sm:px-6 py-2 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/70 rounded-xl text-sm font-bold text-blue-600 dark:text-blue-400 flex items-center gap-2 hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-colors"
              >

                <Play
                  size={16}
                  fill="currentColor"
                />

                Resume

              </button>

            ) : null}


            <button
              onClick={() => onViewLogs(exec.id)}
              className={`flex-1 sm:flex-none justify-center px-4 sm:px-6 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition-colors ${
                logsActive
                  ? 'bg-blue-600 text-white border border-blue-600'
                  : 'bg-slate-50 dark:bg-[#1E293B] border border-slate-200 dark:border-[#334155] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#263244]'
              }`}
            >

              <Terminal size={14} />

              {logsActive
                ? 'Showing Logs'
                : 'View Logs'}

            </button>

          </div>


          <p className="text-[10px] text-gray-400 font-mono sm:text-right w-full sm:w-auto text-left">

            {exec.started_at
              ? new Date(exec.started_at).toLocaleTimeString()
              : ''}

          </p>

        </div>

      </div>

    </motion.div>
  );
};

export default Orchestration;
