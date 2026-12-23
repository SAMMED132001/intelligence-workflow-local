import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Workflow,
  CheckCircle,
  AlertCircle,
  TrendingUp,
  Brain,
  AlertTriangle,
  Lightbulb,
  Ticket,
  ArrowUpRight,
  ArrowDownRight,
  Activity,
  ArrowRight,
} from "lucide-react";
import api from "../../utils/axiosConfig";

// Helper function to format activity time
function formatActivityTime(value) {
  if (!value) return "Just now";
  const timestamp = new Date(value);
  if (Number.isNaN(timestamp.getTime())) return "Just now";
  const seconds = Math.max(0, Math.floor((Date.now() - timestamp.getTime()) / 1000));
  if (seconds < 60) return "Just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

function formatActivityTitle(value) {
  return String(value || "")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, character => character.toUpperCase());
}

const emptyDashboard = {
  topCards: {
    activeWorkflows: {
      title: "Active Workflows",
      value: "-",
      change: "",
      trend: "up",
      color: "text-green-500",
      iconBg: "bg-blue-500",
      icon: "Workflow",
    },
    completedToday: {
      title: "Completed Today",
      value: "-",
      change: "",
      trend: "up",
      color: "text-green-500",
      iconBg: "bg-green-500",
      icon: "CheckCircle",
    },
    failedWorkflows: {
      title: "Failed Workflows",
      value: "-",
      change: "",
      trend: "down",
      color: "text-red-500",
      iconBg: "bg-pink-500",
      icon: "AlertCircle",
    },
    successRate: {
      title: "Success Rate",
      value: "-%",
      change: "0 executions",
      trend: "up",
      color: "text-green-500",
      iconBg: "bg-gradient-to-r from-pink-500 to-purple-500",
      icon: "TrendingUp",
    },
  },
  chartData: {
    labels: [],
    values: [],
    peakValue: null,
    peakIndex: null,
  },
  activeWorkflows: [],
  ticketOverview: {
    cards: [
      { title: "Total Tickets", value: "-", color: "bg-gradient-to-b from-blue-500 via-blue-600 to-gray-700" },
      { title: "Open", value: "-", color: "bg-gradient-to-b from-green-400 via-green-500 to-gray-700" },
      { title: "In Progress", value: "-", color: "bg-gradient-to-b from-orange-400 via-orange-500 to-gray-700" },
      { title: "Critical Open", value: "-", color: "bg-gradient-to-b from-red-500 via-red-600 to-gray-800" },
    ],
  },
  insights: [],
  activities: [],
};

const iconMap = {
  Workflow: <Workflow size={18} strokeWidth={2.5} />,
  CheckCircle: <CheckCircle size={18} />,
  AlertCircle: <AlertCircle size={18} />,
  TrendingUp: <TrendingUp size={18} />,
  Brain: <Brain size={20} />,
  AlertTriangle: <AlertTriangle size={20} />,
  Lightbulb: <Lightbulb size={20} />,
};

const MotionDiv = motion.div;

export default function Dashboard() {
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState(emptyDashboard);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [apiErrors, setApiErrors] = useState([]);

  const recentActivities = Array.isArray(dashboard.activities) ? dashboard.activities : [];

  const activityColor = (activity) => {
    const text = `${activity.title || ""} ${activity.desc || ""}`.toLowerCase();
    if (text.includes("failed") || text.includes("error")) return "bg-red-500";
    if (text.includes("user")) return "bg-emerald-500";
    if (text.includes("ticket")) return "bg-amber-500";
    if (text.includes("api") || text.includes("system")) return "bg-purple-500";
    return activity.color || "bg-blue-500";
  };

  const openActivity = (activity) => {
    const explicitRoute = activity.route || activity.path || (activity.link?.startsWith("/") ? activity.link : "");
    if (explicitRoute) {
      navigate(explicitRoute);
      return;
    }

    const activityText = `${activity.title || ""} ${activity.desc || ""}`.toLowerCase();
    if (activityText.includes("workflow")) navigate("/work");
    else if (activityText.includes("user")) navigate("/users");
    else if (activityText.includes("ticket")) navigate("/ticket");
    else if (activityText.includes("api") || activityText.includes("integration")) navigate("/settings");
  };

  useEffect(() => {
    let isMounted = true;

    async function loadRecentActivities() {
      try {
        const response = await api.get("/activities/recent");
        const data = response.data;
        const items = Array.isArray(data) ? data : data.data ?? data.activities ?? [];
        
        if (isMounted) {
          setDashboard(current => ({
            ...current,
            activities: items
              .filter(activity => (
                activity
                && (activity.action_type || activity.title)
                && (activity.description || activity.desc)
              ))
              .map(activity => ({
                id: activity.id,
                title: formatActivityTitle(activity.action_type ?? activity.title),
                desc: activity.description ?? activity.desc,
                time: formatActivityTime(activity.created_at ?? activity.time),
                createdAt: activity.created_at,
                ticketId: activity.ticket_id,
              })),
          }));
        }
      } catch (activityError) {
        console.error("Unable to refresh recent activity:", activityError);
        setApiErrors(prev => [...prev, `Activity API Error: ${activityError.message}`]);
      }
    }

    async function loadDashboard() {
      try {
        setIsLoading(true);
        setError("");
        setApiErrors([]);

        // Fetch all data in parallel using axios
        const [overviewResponse, statsResponse, workflowsResponse, executionsResponse] = await Promise.all([
          api.get("/admin/dashboard/overview"),
          api.get("/workflows/stats"),
          api.get("/workflows"),
          api.get("/orchestration/executions"),
        ]);

        const result = overviewResponse.data;
        const statsResult = statsResponse.data;
        const workflowsResult = workflowsResponse.data;
        const executionsResult = executionsResponse.data;

        const workflowItems = Array.isArray(workflowsResult)
          ? workflowsResult
          : workflowsResult.data ?? workflowsResult.workflows ?? [];
        const executionItems = Array.isArray(executionsResult)
          ? executionsResult
          : executionsResult.data ?? executionsResult.executions ?? [];
        const today = new Date().toDateString();
        const completedToday = executionItems.filter(execution => {
          const status = String(execution.status || "").toLowerCase();
          const completedAt = execution.completed_at;
          return (
            ["completed", "success"].includes(status) &&
            completedAt &&
            new Date(completedAt).toDateString() === today
          );
        }).length;

        // Fetch logs for each workflow
        const logGroups = await Promise.all(workflowItems.map(async (workflow) => {
          const workflowId = workflow.id ?? workflow.workflow_id;
          if (workflowId === undefined || workflowId === null) return [];
          try {
            const logsResponse = await api.get(`/workflows/${workflowId}/logs`);
            const logsPayload = logsResponse.data;
            return Array.isArray(logsPayload) ? logsPayload : logsPayload.data ?? logsPayload.logs ?? [];
          } catch (error) {
            console.warn(`Failed to fetch logs for workflow ${workflowId}:`, error);
            return [];
          }
        }));

        const executionLogs = logGroups.flat();
        const successfulLogs = executionLogs.filter(log => ["success", "completed"].includes(String(log.status || "").toLowerCase())).length;
        const calculatedSuccessRate = executionLogs.length
          ? (successfulLogs / executionLogs.length) * 100
          : Number(statsResult.data?.average_success_rate ?? statsResult.average_success_rate ?? 0);

        // Calculate success rate change
        const now = new Date();
        const currentWeekStart = new Date(now);
        const dayFromMonday = (currentWeekStart.getDay() + 6) % 7;
        currentWeekStart.setHours(0, 0, 0, 0);
        currentWeekStart.setDate(currentWeekStart.getDate() - dayFromMonday);
        const previousWeekStart = new Date(currentWeekStart);
        previousWeekStart.setDate(previousWeekStart.getDate() - 7);

        const successRateForPeriod = (start, end) => {
          const periodLogs = executionLogs.filter(log => {
            const executedAt = new Date(log.executed_at);
            return executedAt >= start && executedAt < end;
          });
          if (!periodLogs.length) return null;
          const successes = periodLogs.filter(log => String(log.status || "").toLowerCase() === "success").length;
          return (successes / periodLogs.length) * 100;
        };

        const currentWeekRate = successRateForPeriod(currentWeekStart, now);
        const previousWeekRate = successRateForPeriod(previousWeekStart, currentWeekStart);
        const successRateChange = currentWeekRate !== null && previousWeekRate !== null
          ? Math.round((currentWeekRate - previousWeekRate) * 10) / 10
          : 0;

        if (isMounted) {
          const overview = result.data || emptyDashboard;
          setDashboard(current => ({
            ...overview,
            activities: current.activities,
            topCards: {
              activeWorkflows: overview.topCards?.activeWorkflows || emptyDashboard.topCards.activeWorkflows,
              completedToday: {
                ...(overview.topCards?.completedToday || emptyDashboard.topCards.completedToday),
                value: String(completedToday),
              },
              failedWorkflows: overview.topCards?.failedWorkflows || emptyDashboard.topCards.failedWorkflows,
              successRate: {
                title: "Success Rate",
                value: `${calculatedSuccessRate.toFixed(1)}%`,
                change: `${successRateChange >= 0 ? "+" : ""}${successRateChange.toFixed(1)}%`,
                trend: successRateChange >= 0 ? "up" : "down",
                color: successRateChange >= 0 ? "text-green-500" : "text-red-500",
                iconBg: "bg-gradient-to-r from-pink-500 to-purple-500",
                icon: "TrendingUp",
              },
            },
          }));
        }
      } catch (err) {
        if (isMounted) {
          let errorMessage = err.message || "Unable to load dashboard data";
          
          // Check if it's an axios error with response
          if (err.response) {
            // The request was made and the server responded with a status code
            // that falls out of the range of 2xx
            const status = err.response.status;
            const data = err.response.data;
            
            if (status === 401) {
              errorMessage = "Authentication failed. Please log in again.";
            } else if (status === 403) {
              errorMessage = "You don't have permission to access this data.";
            } else if (status === 404) {
              errorMessage = "Dashboard data not found. Please check your API endpoints.";
            } else if (status === 500) {
              errorMessage = "Server error. Please try again later.";
            } else {
              errorMessage = data?.message || data?.detail || errorMessage;
            }
            
            // Log more details for debugging
            console.error('API Error Details:', {
              status,
              data,
              config: err.config,
            });
          } else if (err.request) {
            // The request was made but no response was received
            errorMessage = "Network error. Please check your connection.";
          }
          
          setError(errorMessage);
          setDashboard(current => ({ ...emptyDashboard, activities: current.activities }));
          console.error('Dashboard loading error:', err);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadDashboard();
    loadRecentActivities();

    const activityTimer = window.setInterval(() => {
      if (document.visibilityState === "visible") loadRecentActivities();
    }, 5000);

    const refreshVisibleActivities = () => {
      if (document.visibilityState === "visible") loadRecentActivities();
    };

    document.addEventListener("visibilitychange", refreshVisibleActivities);
    window.addEventListener("activity:refresh", loadRecentActivities);
    window.addEventListener("dashboard:refresh", loadDashboard);

    return () => {
      isMounted = false;
      window.clearInterval(activityTimer);
      document.removeEventListener("visibilitychange", refreshVisibleActivities);
      window.removeEventListener("activity:refresh", loadRecentActivities);
      window.removeEventListener("dashboard:refresh", loadDashboard);
    };
  }, []);

  const topCards = useMemo(() => Object.values(dashboard.topCards || emptyDashboard.topCards), [dashboard.topCards]);
  const chartValues = dashboard.chartData?.values?.length ? dashboard.chartData.values : emptyDashboard.chartData.values;
  const chartPeak = Math.max(...chartValues, 1);

  return (
    <MotionDiv
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="min-h-screen w-full overflow-x-hidden space-y-6 px-2 sm:px-2 lg:px-2 xl:px-2 pb-8 pt-4 bg-[#F8FAFC] dark:bg-[#0F172A] transition-all duration-300"
    >
      <div className="mb-2">
        <motion.h1
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="text-3xl font-bold text-gray-900 dark:text-white tracking-tight"
        >
          Dashboard Overview
        </motion.h1>
        <p className="mt-2 text-gray-500 dark:text-gray-400 text-[16px]">
          Real-time system performance and workflow activity overview
        </p>
        {isLoading && <p className="mt-2 text-sm text-blue-600 dark:text-cyan-400">Loading live dashboard data...</p>}
        {error && (
          <div className="mt-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
            <p className="text-sm text-red-600 dark:text-red-400 font-medium">Error: {error}</p>
          </div>
        )}
        {apiErrors.length > 0 && (
          <div className="mt-2 p-2 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
            <p className="text-sm text-yellow-800 dark:text-yellow-200 font-semibold">API Debug Info:</p>
            {apiErrors.map((err, i) => (
              <p key={i} className="text-xs text-yellow-700 dark:text-yellow-300 mt-1">{err}</p>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {topCards.map((card, i) => (
          <MotionDiv
            key={card.title}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: i * 0.08 }}
            whileHover={{
  y: -4,
  boxShadow: "0px 16px 35px rgba(59,130,246,0.16)",
}}
            whileTap={{ scale: 0.98 }}
            className="h-full min-w-0 bg-white dark:bg-[#0F172A] border border-gray-200 dark:border-[#233044] shadow-md dark:shadow-[0_8px_30px_rgba(0,0,0,0.45)] p-5 sm:p-6 rounded-2xl"
          >
            <p className="text-sm text-gray-500 dark:text-gray-400">{card.title}</p>

            <div className="flex items-center justify-between mt-4">
              <h2 className="text-3xl font-bold text-gray-900 dark:text-white">{card.value}</h2>
              <MotionDiv
                animate={{ y: [0, -4, 0] }}
                transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                className={`w-12 h-12 rounded-xl flex items-center justify-center text-white ${card.iconBg}`}
              >
                {iconMap[card.icon] || iconMap.Workflow}
              </MotionDiv>
            </div>

            {card.change && <div className={`flex items-center gap-1 mt-2 text-sm font-medium ${card.color}`}>
              {card.trend === "up" ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
              <span>{card.change}</span>
            </div>}
          </MotionDiv>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#0F172A] dark:border-[#1E293B] p-6 rounded-2xl shadow border">
          <div className="flex justify-between mb-4">
            <h3 className="font-semibold text-gray-900 dark:text-white">Workflow Executions</h3>
            <span className="text-sm text-gray-500 dark:text-gray-400">Weekly</span>
          </div>

          <div className="grid h-[205px] grid-cols-7 items-end gap-2 sm:gap-3">
            {chartValues.map((value, i) => {
              const height = Math.max((value / chartPeak) * 160, value > 0 ? 16 : 4);
              const isPeak = i === dashboard.chartData?.peakIndex && value > 0;
              const label = dashboard.chartData?.labels?.[i] || "";

              return (
                <div key={`${label || i}-${value}`} className="flex h-full min-w-0 flex-col items-center justify-end">
                  <MotionDiv
                    initial={{ height: 0 }}
                    animate={{ height }}
                    transition={{ type: "spring", stiffness: 120, damping: 10, delay: i * 0.08 }}
                    whileHover={{ filter: "brightness(1.08)" }}
                    title={`${label}: ${value} execution${value === 1 ? "" : "s"}`}
                    className={`relative w-full rounded-t-xl ${isPeak ? "bg-blue-500" : "bg-gray-300 dark:bg-gray-700"}`}
                  >
                    {isPeak && <span className="absolute -top-7 left-1/2 -translate-x-1/2 rounded bg-black px-2 py-1 text-xs text-white">{value}</span>}
                  </MotionDiv>
                  <span className="mt-2 whitespace-nowrap text-[10px] text-gray-500 dark:text-gray-400 sm:text-xs">{label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white dark:bg-[#0F172A] dark:border-[#1E293B] p-6 rounded-2xl shadow border">
          <div className="flex justify-between mb-4">
            <h3 className="font-semibold flex items-center gap-2 text-gray-900 dark:text-white">
              <Activity size={18} className="text-blue-600 dark:text-blue-400" />
              Active Workflows
            </h3>
            <button
              type="button"
              onClick={() => navigate("/work")}
              className="text-blue-600 dark:text-cyan-400 hover:text-cyan-300 transition-all duration-300 text-sm cursor-pointer"
            >
              View all
            </button>
          </div>

          {dashboard.activeWorkflows?.length ? (
            dashboard.activeWorkflows.map((item, i) => (
              <MotionDiv
                key={`${item.name}-${i}`}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.08 }}
                whileHover={{ x: 6, backgroundColor: "rgba(59,130,246,0.04)" }}
                className="flex justify-between py-3 border-b last:border-none rounded-xl px-2 cursor-pointer transition-all"
              >
                <div>
                  <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{item.name}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="bg-blue-600 text-white text-xs px-2 py-0.5 rounded-full">Running</span>
                    <span className="text-xs text-gray-400">{item.time}</span>
                  </div>
                </div>
                <div className="text-right text-sm text-gray-600 dark:text-gray-300">
                  {item.runs}
                  <p className="text-xs">runs</p>
                </div>
              </MotionDiv>
            ))
          ) : (
            <p className="py-8 text-center text-sm text-gray-500 dark:text-gray-400">No active workflows found.</p>
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-[#0F172A] dark:border-[#1E293B] p-4 rounded-xl shadow border">
        <div className="flex justify-between mb-4">
          <h3 className="font-semibold flex items-center gap-2 text-gray-900 dark:text-white">
            <Ticket size={18} className="text-yellow-500 dark:text-yellow-400" />
            <span>Ticket Overview</span>
          </h3>
          <button
            type="button"
            onClick={() => navigate("/ticket")}
            className="flex items-center gap-[3px] text-blue-600 dark:text-cyan-400 hover:text-cyan-300 transition-all duration-300 text-sm font-medium cursor-pointer group hover:opacity-80"
          >
            Ticket Management
            <ArrowRight size={16} className="transition-all duration-300 group-hover:translate-x-1" />
          </button>
        </div>

        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
          {(dashboard.ticketOverview?.cards || emptyDashboard.ticketOverview.cards).map((item, i) => (
            <MotionDiv
              key={item.title}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35, delay: i * 0.08 }}
              className={`p-4 rounded-xl text-white ${item.color} shadow-[0_10px_30px_rgba(0,0,0,0.15)]`}
            >
              <p className="text-sm opacity-90">{item.title}</p>
              <h2 className="text-2xl font-bold mt-1">{item.value}</h2>
            </MotionDiv>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#0F172A] dark:border dark:border-[#1E293B] p-6 rounded-3xl shadow-[0_10px_30px_rgba(0,0,0,0.08)]">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[22px] font-semibold flex items-center gap-2 text-gray-900 dark:text-white">
              <Brain size={20} className="text-purple-600 dark:text-purple-400" />
              AI-Driven Insights
            </h3>
            <button
              type="button"
              onClick={() => navigate("/ai")}
              className="flex items-center gap-[3px] text-blue-600 dark:text-cyan-400 hover:text-cyan-300 transition-all duration-300 text-sm font-medium cursor-pointer group hover:opacity-80"
            >
              View All
              <ArrowRight size={16} className="transition-all duration-300 group-hover:translate-x-1" />
            </button>
          </div>

          {dashboard.insights?.length ? (
            dashboard.insights.map((item, i) => (
              <MotionDiv
                key={`${item.title}-${i}`}
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: i * 0.1 }}
                whileHover={{ scale: 1.02, y: -4, boxShadow: "0px 18px 40px rgba(139,92,246,0.15)" }}
                className="p-3 mb-3 rounded-2xl ring-1 ring-gray-100 dark:ring-[#1F2937] bg-white dark:bg-[#0F172A] border border-gray-300 dark:border-[#1F2937] shadow-[0_8px_25px_rgba(0,0,0,0.08)] hover:shadow-[0_12px_35px_rgba(0,0,0,0.12)] transition-all duration-300"
              >
                <div className="flex gap-2">
                  <div className={`w-[50px] h-[50px] rounded-2xl flex items-center justify-center text-white ${item.bg}`}>
                    {iconMap[item.icon] || iconMap.Brain}
                  </div>
                  <div className="flex-1">
                    <p className="text-[15px] font-semibold text-gray-900 dark:text-white">{item.title}</p>
                    <p className={`text-[13px] mt-2 leading-[24px] ${item.descColor}`}>{item.desc}</p>
                    <div className="flex items-center gap-2 mt-2 text-[13px] text-gray-500 dark:text-gray-400">
                      <span>Confidence: {item.confidence}</span>
                      <span className="w-1 h-1 bg-purple-400 rounded-full"></span>
                      <span className={item.impactColor}>{item.impact}</span>
                    </div>
                  </div>
                </div>
              </MotionDiv>
            ))
          ) : (
            <p className="py-8 text-center text-sm text-gray-500 dark:text-gray-400">No AI insights found.</p>
          )}
        </div>

        <div className="flex min-h-0 flex-col bg-white dark:bg-[#0F172A] dark:border-[#1E293B] p-6 rounded-2xl shadow border">
          <div className="flex items-center justify-between mb-4">
            <h3 className="flex items-center gap-2 font-semibold text-gray-900 dark:text-white">
              <Activity size={19} className="text-blue-600 dark:text-cyan-400" />
              Recent Activity
            </h3>
            <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-600 dark:bg-blue-500/10 dark:text-blue-300">
              {recentActivities.length}
            </span>
          </div>

          {recentActivities.length > 0 ? (
            <div className="max-h-[430px] overflow-y-auto overscroll-contain pr-2">
              {recentActivities.map((item, i) => (
                <MotionDiv
                  key={`${item.title}-${item.time}-${i}`}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: Math.min(i * 0.06, 0.3) }}
                  whileHover={{ x: 4, backgroundColor: "rgba(59,130,246,0.05)" }}
                  onClick={() => openActivity(item)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      openActivity(item);
                    }
                  }}
                  role="link"
                  tabIndex={0}
                  className="group flex cursor-pointer items-start gap-3 border-b border-gray-100 px-2 py-3.5 transition-all last:border-b-0 dark:border-slate-800"
                >
                  <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ring-4 ring-gray-100 dark:ring-slate-800 ${activityColor(item)}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-semibold text-gray-900 dark:text-white">{item.title}</p>
                      <time className="shrink-0 text-xs text-gray-400 dark:text-gray-500">{item.time || "Just now"}</time>
                    </div>
                    <p className="mt-1 text-sm leading-5 text-gray-600 dark:text-gray-300">{item.desc}</p>
                  </div>
                </MotionDiv>
              ))}
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
              <Activity size={34} className="mb-3 text-gray-300 dark:text-gray-600" />
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400">No recent activity found.</p>
            </div>
          )}
        </div>
      </div>
    </MotionDiv>
  );
}
