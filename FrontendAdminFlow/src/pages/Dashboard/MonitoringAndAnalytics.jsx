import { useState, useEffect, useRef, useCallback } from "react";
import toast from "../../components/toast";
import api from "../../utils/axiosConfig";

import {
  Activity,
  Clock,
  CheckCircle,
  BarChart3,
  TrendingUp,
  FileText,
  ShieldCheck,
  Clock3,
  Star,
  Download,
  Users,
  AlertCircle,
  ArrowUpRight,
} from "lucide-react";

import {
  Legend,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  ResponsiveContainer,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
} from "recharts";

const STATUS_ICON_COLORS = {
  Pending: "bg-gradient-to-br from-amber-500 to-amber-600 shadow-amber-500/25",
  InProgress: "bg-gradient-to-br from-blue-500 to-indigo-600 shadow-blue-500/25",
  Completed: "bg-gradient-to-br from-emerald-500 to-teal-600 shadow-emerald-500/25",
};

const LOG_DOT_COLORS = {
  Completed: "bg-emerald-500 ring-4 ring-emerald-500/20",
  InProgress: "bg-blue-500 ring-4 ring-blue-500/20",
  Open: "bg-amber-500 ring-4 ring-amber-500/20",
};

const LOG_TEXT_COLORS = {
  Completed: "text-emerald-600 dark:text-emerald-400",
  InProgress: "text-blue-600 dark:text-blue-400",
  Open: "text-amber-600 dark:text-amber-400",
};

const AGENT_BAR_COLORS = ["#8B5CF6", "#3B82F6", "#10B981", "#F59E0B", "#EF4444", "#EC4899"];

const PERFORMANCE_RULES = {
  Excellent: "At least one resolved ticket, average resolution within 24h, and CSAT at least 4.0",
  Good: "At least one resolved ticket, average resolution within 48h, and either CSAT at least 3.0 or no CSAT rating (N/A); Excellent criteria not met",
  "Needs Attention": "No resolved tickets, unavailable average resolution, average resolution over 48h, or CSAT below 3.0",
};
const getPerformanceTag = ({ ticketsResolved, avgHours, avgCsat }) => {
  if (ticketsResolved === 0 || avgHours == null || avgHours > 48 || (avgCsat != null && avgCsat < 3)) {
    return {
      performance: "Needs Attention",
      badge: "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300 border border-red-200 dark:border-red-900/50",
      reason: PERFORMANCE_RULES["Needs Attention"],
    };
  }
  if (avgHours <= 24 && avgCsat != null && avgCsat >= 4) {
    return {
      performance: "Excellent",
      badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/50",
      reason: PERFORMANCE_RULES.Excellent,
    };
  }
  return {
    performance: "Good",
    badge: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-900/50",
    reason: PERFORMANCE_RULES.Good,
  };
};

// Custom Chart Tooltip with proper Dark / Light Theme
const CustomChartTooltip = ({ active, payload, label, unit = "" }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white dark:bg-[#1E293B] border border-gray-200 dark:border-[#334155] rounded-xl shadow-xl p-3 text-xs">
        <p className="font-semibold text-gray-700 dark:text-gray-200 mb-1">{label}</p>
        {payload.map((entry, index) => (
          <p key={index} className="flex items-center gap-2 font-medium" style={{ color: entry.color || entry.fill || "#8B5CF6" }}>
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color || entry.fill || "#8B5CF6" }}></span>
            <span>{entry.name || "Value"}:</span>
            <span className="font-bold text-gray-900 dark:text-white">
              {entry.value} {unit}
            </span>
          </p>
        ))}
      </div>
    );
  }
  return null;
};

const AgentNameTick = ({ x, y, payload }) => (
  <text
    x={x - 8}
    y={y}
    dy="0.35em"
    textAnchor="end"
    className="fill-gray-700 dark:fill-gray-300 text-xs font-medium"
    style={{ whiteSpace: "nowrap" }}
  >
    {payload.value}
  </text>
);

export default function MonitoringAndAnalytics() {
  const [activeTab, setActiveTab] = useState("monitoring");
  const [selectedPeriod, setSelectedPeriod] = useState("30d");
  const [loadedPeriod, setLoadedPeriod] = useState(null);
  const toastShownRef = useRef(false);
  const requestIdRef = useRef(0);

  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [trend, setTrend] = useState([]);
  const [statusBreakdown, setStatusBreakdown] = useState([]);
  const [priorityBreakdown, setPriorityBreakdown] = useState([]);
  const [teamWorkload, setTeamWorkload] = useState([]);
  const [activeTickets, setActiveTickets] = useState([]);
  const [showAllActiveTickets, setShowAllActiveTickets] = useState(false);
  const [avgResolution, setAvgResolution] = useState(null);
  const [resolutionByAgent, setResolutionByAgent] = useState([]);
  const [slaTrend, setSlaTrend] = useState([]);
  const [csat, setCsat] = useState(null);
  const [csatByAgent, setCsatByAgent] = useState([]);

  const periodToDays = (period) => parseInt(period, 10) || 30;

  const loadData = useCallback(async (days) => {
    const requestId = ++requestIdRef.current;
    try {
      setLoading(true);
      const [
        statsRes,
        trendRes,
        statusRes,
        priorityRes,
        teamRes,
        activeRes,
        avgResRes,
        resByAgentRes,
        slaTrendRes,
        csatRes,
        csatByAgentRes,
      ] = await Promise.all([
        api.get(`/reports/stats?days=${days}`),
        api.get(`/reports/trend?days=${days}`),
        api.get(`/reports/status-breakdown`),
        api.get(`/reports/priority-breakdown?days=${days}`),
        api.get(`/reports/team-workload?days=${days}`),
        api.get(`/reports/active-tickets?limit=100`),
        api.get(`/reports/avg-resolution-time?days=${days}`),
        api.get(`/reports/resolution-time-by-agent?days=${days}`),
        api.get(`/reports/sla-trend?days=${days}`),
        api.get(`/reports/csat?days=${days}`),
        api.get(`/reports/csat-by-agent?days=${days}`),
      ]);

      if (requestId !== requestIdRef.current) return;

      const finalSla = slaTrendRes.data.at(-1);
      setStats({
        ...statsRes.data,
        sla_compliance: finalSla?.cumulative_value ?? null,
        sla_tracked_tickets: finalSla?.cumulative_tracked_tickets ?? 0,
      });
      setTrend(trendRes.data);
      setStatusBreakdown(statusRes.data);
      setPriorityBreakdown(priorityRes.data);
      setTeamWorkload(teamRes.data);
      setActiveTickets(activeRes.data);
      setAvgResolution(avgResRes.data);
      setResolutionByAgent(resByAgentRes.data);
      setSlaTrend(slaTrendRes.data);
      setCsat(csatRes.data);
      setCsatByAgent(csatByAgentRes.data);
      setLoadedPeriod(`${days}d`);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      console.error("Failed to load report data:", err);
      toast.error("Failed to load data", "Could not reach the reports API");
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(periodToDays(selectedPeriod));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const escapeCsv = (value) => {
    const str = String(value ?? "");
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rowsToCsv = (rows) => rows.map((row) => row.map(escapeCsv).join(",")).join("\n");

  const downloadCsv = (filename, csvContent) => {
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const confirmActiveSession = async () => {
    try {
      await api.get("/admin/auth/me");
      return true;
    } catch (error) {
      if (error.response?.status !== 401) {
        toast.error("Action unavailable", "Unable to verify your session. Please try again.");
      }
      return false;
    }
  };

  const handleExport = async () => {
    if (loading || loadedPeriod !== selectedPeriod) {
      toast.info("Export not ready", `Please wait for the ${selectedPeriod} data to finish loading`);
      return;
    }
    if (toastShownRef.current) return;
    if (!(await confirmActiveSession())) return;
    toastShownRef.current = true;

    const timestamp = new Date().toISOString().slice(0, 10);

    if (activeTab === "monitoring") {
      const rows = [
        ["Metric", "Value"],
        ["Total Tickets", stats?.total_tickets ?? ""],
        ["Resolved Tickets", stats?.resolved_tickets ?? ""],
        ["Open Tickets", stats?.open_tickets ?? ""],
        ["Critical Issues", stats?.critical_issues ?? ""],
        ["Resolution Rate (%)", stats?.resolution_rate ?? ""],
        ["Avg Completion (%)", stats?.avg_completion ?? ""],
        ["Unassigned Tickets", stats?.unassigned_tickets ?? ""],
        [],
        ["Status", "Count"],
        ...statusBreakdown.map((s) => [s.name, s.value]),
        [],
        ["Recent Ticket", "Status", "Complete (%)", "Comments"],
        ...activeTickets.map((t) => [t.title, t.status, t.complete, t.comments]),
      ];
      downloadCsv(`monitoring-report-${timestamp}.csv`, rowsToCsv(rows));
    } else {
      const days = periodToDays(loadedPeriod);
      const rangeEnd = new Date();
      const rangeStart = new Date(rangeEnd);
      rangeStart.setDate(rangeStart.getDate() - days + 1);
      const formatDate = (date) => date.toLocaleDateString("en-CA");
      const rows = [
        ["Selected Filter", loadedPeriod],
        ["Date Range Start", formatDate(rangeStart)],
        ["Date Range End", formatDate(rangeEnd)],
        ["Ticket Records in Range", stats?.tickets_in_range ?? 0],
        [],
        ["Metric", "Value"],
        ["SLA Compliance (%)", stats?.sla_compliance ?? ""],
        ["Avg Resolution (hours)", avgResolution?.avg_hours ?? "N/A"],
        ["Total Resolved", stats?.resolved_tickets ?? ""],
        ["Avg CSAT", csat?.avg_rating ?? "N/A"],
        [],
        ["Week", "Start (UTC)", "End (UTC)", "Weekly SLA (%)", "Tracked Tickets", "Compliant Tickets", "Cumulative SLA (%)"],
        ...slaTrend.map((w) => [w.name, w.start, w.end, w.value ?? "N/A", w.tracked_tickets, w.compliant_tickets, w.cumulative_value ?? "N/A"]),
        [],
        ["Priority", "Ticket Count"],
        ...priorityBreakdown.map((p) => [p.name, p.value]),
        [],
        ["Agent", "Tickets Resolved", "Avg Resolution", "CSAT Score", "Performance"],
        ...teamComparisonRows.map((r) => [r.name, r.tickets, r.avgHours, r.avgCsat, r.performance]),
      ];
      downloadCsv(`analytics-report-${loadedPeriod}-${timestamp}.csv`, rowsToCsv(rows));
    }

    toast.success(
      "Export Complete",
      activeTab === "monitoring"
        ? "Monitoring data downloaded as CSV"
        : `Analytics data for ${loadedPeriod} downloaded as CSV`
    );

    setTimeout(() => {
      toastShownRef.current = false;
    }, 2000);
  };

  const handlePeriodChange = (period) => {
    setSelectedPeriod(period);
    toast.info("Period Changed", `Viewing data for last ${period}`);
    loadData(periodToDays(period));
  };

  const handleTabChange = async (tab) => {
    if (!(await confirmActiveSession())) return;
    setActiveTab(tab);
    toast.info("Tab Changed", `Switched to ${tab === "monitoring" ? "Monitoring" : "Analytics"} view`);
  };

  // ---- Derived data (Monitoring tab) --------------------------------------
  const monitoringStats = stats
    ? [
        {
          title: "Resolution Rate",
          value: `${stats.resolution_rate}%`,
          change: `${stats.resolved_tickets} of ${stats.total_tickets} resolved`,
          icon: <TrendingUp size={22} />,
          color: "bg-gradient-to-br from-emerald-500 to-teal-600 shadow-emerald-500/20",
        },
        {
          title: "Critical Issues",
          value: stats.critical_issues,
          change: `${stats.critical_issues} open critical tickets`,
          icon: <AlertCircle size={22} />,
          color: "bg-gradient-to-br from-orange-500 to-rose-600 shadow-orange-500/20",
        },
        {
          title: "Avg Completion",
          value: `${stats.avg_completion}%`,
          change: `${stats.unassigned_tickets} unassigned`,
          icon: <CheckCircle size={22} />,
          color: "bg-gradient-to-br from-purple-500 to-indigo-600 shadow-purple-500/20",
        },
        {
          title: "Total Tickets",
          value: stats.total_tickets,
          change: `${stats.tickets_in_range} in selected period`,
          icon: <BarChart3 size={22} />,
          color: "bg-gradient-to-br from-blue-500 to-cyan-600 shadow-blue-500/20",
        },
      ]
    : [];

  const statusOverviewCards = [
    ...statusBreakdown.map((s) => ({
      title: s.name === "InProgress" ? "In Progress" : s.name,
      value: s.value,
      color: STATUS_ICON_COLORS[s.name] || "bg-gradient-to-br from-slate-500 to-gray-600",
    })),
    {
      title: "Total",
      value: stats?.total_tickets ?? 0,
      color: "bg-gradient-to-br from-indigo-500 via-purple-600 to-pink-600 shadow-purple-500/25",
    },
  ];

  // ---- Derived data (Analytics tab) ---------------------------------------
  const resolutionRate = stats?.sla_compliance;
  const overallSlaPieData = [
    { name: "Compliance", value: resolutionRate ?? 0 },
    { name: "Remaining", value: Math.max(0, 100 - (resolutionRate ?? 0)) },
  ];
  const PIE_COLORS = ["#8B5CF6", "#E2E8F0"];

  const analyticsCards = stats
    ? [
        {
          title: "SLA Compliance",
          value: resolutionRate == null ? "N/A" : `${resolutionRate}%`,
          sub: `${stats.sla_tracked_tickets ?? 0} completed tickets tracked`,
          icon: ShieldCheck,
          iconBg: "bg-gradient-to-br from-purple-500 to-indigo-600 shadow-purple-500/20",
        },
        {
          title: "Avg Resolution",
          value: avgResolution ? `${avgResolution.avg_hours}h` : "N/A",
          sub: avgResolution ? `Based on ${avgResolution.ticket_count} completed tickets` : "No completed tickets yet",
          icon: Clock3,
          iconBg: "bg-gradient-to-br from-blue-500 to-cyan-600 shadow-blue-500/20",
        },
        {
          title: "Total Resolved",
          value: stats.resolved_tickets,
          sub: `${stats.open_tickets} still open`,
          icon: TrendingUp,
          iconBg: "bg-gradient-to-br from-emerald-500 to-teal-600 shadow-emerald-500/20",
        },
        {
          title: "Avg CSAT",
          value: csat?.avg_rating != null ? `${csat.avg_rating} ★` : "N/A",
          sub: csat ? `${csat.feedback_count} ratings submitted` : "No feedback yet",
          icon: Star,
          iconBg: "bg-gradient-to-br from-amber-500 to-orange-600 shadow-amber-500/20",
        },
      ]
    : [];

  const resolutionByAgentMap = Object.fromEntries(
    resolutionByAgent.map((r) => [r.name, r.avg_hours])
  );
  const csatByAgentMap = Object.fromEntries(
    csatByAgent.map((c) => [c.name, c.avg_rating])
  );

  const agentLabelWidth = Math.min(
    220,
    Math.max(120, ...resolutionByAgent.map((agent) => String(agent.name || "").length * 8 + 20))
  );
  const resolutionChartHeight = Math.max(250, resolutionByAgent.length * 48);

  const teamComparisonRows = teamWorkload.map((agent) => {
    const avgHours = resolutionByAgentMap[agent.name];
    const avgCsat = csatByAgentMap[agent.name];
    const tag = getPerformanceTag({
      ticketsResolved: agent.resolved,
      avgHours,
      avgCsat,
    });
    return {
      name: agent.name,
      tickets: agent.resolved,
      avgHours: avgHours != null ? `${avgHours}h` : "N/A",
      avgCsat: avgCsat != null ? `${avgCsat} ★` : "N/A",
      ...tag,
    };
  });

  return (
    <div className="w-full pb-10 transition-colors duration-300">
      {/* HEADER SECTION */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-6 mb-8">
        {/* LEFT SIDE TITLE */}
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/50 border border-blue-100 dark:border-blue-900/50 flex items-center justify-center text-blue-600 dark:text-blue-400 shadow-sm shrink-0 mt-0.5">
            {activeTab === "monitoring" ? (
              <Activity className="w-6 h-6" strokeWidth={2.5} />
            ) : (
              <BarChart3 className="w-6 h-6" strokeWidth={2.5} />
            )}
          </div>

          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white tracking-tight">
              {activeTab === "monitoring" ? "System Monitoring" : "Analytics"}
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 font-normal">
              {activeTab === "monitoring"
                ? "Real-time ticket performance metrics and status overview"
                : "SLA tracking, resolution time metrics, and team performance comparison"}
            </p>
          </div>
        </div>

        {/* TAB SWITCHER */}
        <div className="flex items-center">
          <div className="bg-gray-200/70 dark:bg-[#1E293B] border border-gray-300/80 dark:border-[#334155] rounded-2xl p-1.5 flex items-center gap-1.5 shadow-sm">
            <button
              onClick={() => handleTabChange("monitoring")}
              className={`
                px-6 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 flex items-center gap-2
                ${
                  activeTab === "monitoring"
                    ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/25"
                    : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-800/60"
                }
              `}
            >
              <Activity className="w-4 h-4" />
              Monitoring
            </button>

            <button
              onClick={() => handleTabChange("analytics")}
              className={`
                px-6 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 flex items-center gap-2
                ${
                  activeTab === "analytics"
                    ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/25"
                    : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-800/60"
                }
              `}
            >
              <BarChart3 className="w-4 h-4" />
              Analytics
            </button>
          </div>
        </div>
      </div>

      {loading && !stats && (
        <div className="flex flex-col items-center justify-center py-20 bg-white dark:bg-[#0F172A] border border-gray-200 dark:border-[#1E293B] rounded-2xl shadow-sm mb-8">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 mb-3"></div>
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Loading metrics and report data...</p>
        </div>
      )}

      {/* ======================================================== */}
      {/* MONITORING TAB CONTENT */}
      {/* ======================================================== */}
      {activeTab === "monitoring" && (
        <>
          {/* STAT CARDS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-8">
            {monitoringStats.map((item, i) => (
              <div
                key={i}
                className="bg-white dark:bg-[#0F172A] border border-gray-200 dark:border-[#1E293B] rounded-2xl p-5 shadow-sm dark:shadow-[0_8px_30px_rgba(0,0,0,0.45)] flex justify-between items-center transition-all duration-200 hover:shadow-md hover:-translate-y-0.5"
              >
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                    {item.title}
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white mt-1.5">
                    {item.value}
                  </h2>
                  <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400 mt-1.5 flex items-center gap-1">
                    <ArrowUpRight size={14} />
                    <span>{item.change}</span>
                  </p>
                </div>
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-white shadow-md shrink-0 ${item.color}`}>
                  {item.icon}
                </div>
              </div>
            ))}
          </div>

          {/* CHARTS GRID */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-8">
            {/* BAR CHART - Status Breakdown */}
            <div className="bg-white dark:bg-[#0F172A] border border-gray-200 dark:border-[#1E293B] rounded-2xl p-6 shadow-sm dark:shadow-[0_8px_30px_rgba(0,0,0,0.45)] flex flex-col justify-between min-h-[360px]">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold text-base sm:text-lg text-gray-900 dark:text-white flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                  Tickets by Status
                </h2>
                <span className="text-xs font-medium text-gray-400 dark:text-gray-500">Live Breakdown</span>
              </div>

              <div className="h-[270px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={statusBreakdown} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" className="dark:stroke-[#334155]" />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 12, fill: "#94A3B8" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 12, fill: "#94A3B8" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<CustomChartTooltip unit="tickets" />} cursor={{ fill: 'transparent' }} />
                    <Bar dataKey="value" radius={[8, 8, 0, 0]} maxBarSize={60}>
                      {statusBreakdown.map((entry, index) => (
                        <Cell
                          key={index}
                          fill={entry.color || (index === 0 ? "#F59E0B" : index === 1 ? "#3B82F6" : "#10B981")}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* LINE / AREA CHART - Ticket Activity */}
            <div className="bg-white dark:bg-[#0F172A] border border-gray-200 dark:border-[#1E293B] rounded-2xl p-6 shadow-sm dark:shadow-[0_8px_30px_rgba(0,0,0,0.45)] flex flex-col justify-between min-h-[360px]">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold text-base sm:text-lg text-gray-900 dark:text-white flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  Ticket Activity (Last 14 Days)
                </h2>
                <span className="text-xs font-medium text-gray-400 dark:text-gray-500">Daily Trend</span>
              </div>

              <div className="h-[270px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorActivity" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" className="dark:stroke-[#334155]" />
                    <XAxis
                      dataKey="day"
                      tick={{ fontSize: 11, fill: "#94A3B8" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 12, fill: "#94A3B8" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<CustomChartTooltip unit="tickets" />} cursor={{ fill: 'transparent' }} />
                    <Area
                      type="monotone"
                      dataKey="value"
                      stroke="#8B5CF6"
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#colorActivity)"
                      activeDot={{ r: 6, fill: "#8B5CF6", stroke: "#fff", strokeWidth: 2 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* STATUS OVERVIEW CARDS */}
          <div className="bg-white dark:bg-[#0F172A] border border-gray-200 dark:border-[#1E293B] rounded-2xl p-6 shadow-sm dark:shadow-[0_8px_30px_rgba(0,0,0,0.45)] mb-8">
            <h2 className="font-semibold text-base sm:text-lg text-gray-900 dark:text-white mb-5 flex items-center gap-2">
              <Activity className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              Ticket Status Overview
            </h2>
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-5">
              {statusOverviewCards.map((card, i) => (
                <div
                  key={i}
                  className={`rounded-2xl p-5 flex flex-col justify-center text-white shadow-md transition-all hover:scale-[1.02] ${card.color}`}
                >
                  <p className="text-xs font-semibold uppercase tracking-wider opacity-90">{card.title}</p>
                  <h2 className="text-2xl sm:text-3xl font-extrabold mt-1">{card.value}</h2>
                </div>
              ))}
            </div>
          </div>

          {/* MOST ACTIVE TICKETS */}
          <div className="bg-white dark:bg-[#0F172A] border border-gray-200 dark:border-[#1E293B] rounded-2xl p-6 shadow-sm dark:shadow-[0_8px_30px_rgba(0,0,0,0.45)]">
            <div className="mb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="font-semibold text-base sm:text-lg text-gray-900 dark:text-white flex items-center gap-2">
                  <FileText className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                  Most Active Tickets
                </h2>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  Sorted by comment count, then most recent update when counts are tied.
                </p>
              </div>
              <span className="text-xs font-medium text-gray-400 dark:text-gray-500">
                Total: {activeTickets.length}
              </span>
            </div>

            <div className="space-y-3">
              {(showAllActiveTickets ? activeTickets : activeTickets.slice(0, 5)).map((ticket, i) => (
                <div
                  key={ticket.id ?? i}
                  className="flex items-center justify-between bg-gray-50 dark:bg-[#1E293B]/70 border border-gray-200/80 dark:border-[#334155]/60 rounded-xl p-4 transition-all hover:bg-gray-100/80 dark:hover:bg-[#1E293B]"
                >
                  <div className="flex items-center gap-3.5">
                    <div className={`w-3 h-3 rounded-full shrink-0 ${LOG_DOT_COLORS[ticket.status] || "bg-gray-400"}`} />
                    <div>
                      <p className="font-semibold text-sm text-gray-900 dark:text-gray-100">{ticket.title}</p>
                      <p className={`text-xs font-medium mt-0.5 ${LOG_TEXT_COLORS[ticket.status] || "text-gray-500"}`}>
                        {ticket.status} • {ticket.complete}% complete • {ticket.comments} comments
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-white dark:bg-[#0F172A] border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300">
                    {ticket.complete}% Done
                  </span>
                </div>
              ))}

              {!loading && activeTickets.length === 0 && (
                <p className="py-8 text-center text-sm text-gray-500 dark:text-gray-400">No active tickets found.</p>
              )}

              {activeTickets.length > 5 && (
                <div className="pt-2 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setShowAllActiveTickets((current) => !current)}
                    className="rounded-full border border-blue-600 dark:border-blue-500 px-6 py-2 text-xs font-semibold text-blue-600 dark:text-blue-400 transition-all hover:bg-blue-50 dark:hover:bg-blue-950/40"
                  >
                    {showAllActiveTickets ? "Show Top 5" : `View All (${activeTickets.length})`}
                  </button>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* ======================================================== */}
      {/* ANALYTICS TAB CONTENT */}
      {/* ======================================================== */}
      {activeTab === "analytics" && (
        <div className="mt-1">
          {/* STAT CARDS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-6">
            {analyticsCards.map((card, index) => {
              const Icon = card.icon;
              return (
                <div
                  key={index}
                  className="bg-white dark:bg-[#0F172A] border border-gray-200 dark:border-[#1E293B] rounded-2xl p-5 shadow-sm dark:shadow-[0_8px_30px_rgba(0,0,0,0.45)] flex flex-col justify-between h-[160px] transition-all hover:shadow-md"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                      {card.title}
                    </p>
                    <div className={`w-10 h-10 rounded-xl ${card.iconBg} flex items-center justify-center text-white`}>
                      <Icon className="w-5 h-5" />
                    </div>
                  </div>
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">{card.value}</h2>
                    <p className="text-emerald-600 dark:text-emerald-400 text-xs font-medium mt-1">{card.sub}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* PERIOD FILTER + EXPORT BUTTON */}
          <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
            <h3 className="font-bold text-lg text-gray-900 dark:text-white">Performance Metrics</h3>

            <div className="flex items-center gap-3">
              <div className="bg-gray-200/70 dark:bg-[#1E293B] border border-gray-300/80 dark:border-[#334155] rounded-full p-1 flex items-center gap-1">
                {["7d", "30d", "90d"].map((period) => (
                  <button
                    key={period}
                    onClick={() => handlePeriodChange(period)}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                      selectedPeriod === period
                        ? "bg-blue-600 text-white shadow-sm"
                        : "text-gray-700 dark:text-gray-300 hover:bg-white/60 dark:hover:bg-slate-700/60"
                    }`}
                  >
                    {period}
                  </button>
                ))}
              </div>

              <button
                onClick={handleExport}
                disabled={loading || loadedPeriod !== selectedPeriod}
                className="h-[36px] px-5 rounded-full border border-blue-600 dark:border-blue-500 flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-all disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
            </div>
          </div>

          {/* SLA TREND & OVERALL PIE CHART */}
          <div className="grid grid-cols-1 xl:grid-cols-[2fr_1fr] gap-6 mb-6">
            {/* SLA TREND */}
            <div className="bg-white dark:bg-[#0F172A] border border-gray-200 dark:border-[#1E293B] rounded-2xl p-6 shadow-sm dark:shadow-[0_8px_30px_rgba(0,0,0,0.45)]">
              <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">SLA Compliance Trend</h2>
              <p className="text-gray-500 dark:text-gray-400 text-xs mb-5">
                Weekly compliance for the selected {selectedPeriod} period (seven-day buckets; final week may be partial). Gaps mean no tracked tickets. The final cumulative point matches Overall SLA. Target: resolution within 24h, using the last ticket update as the completion time.
              </p>
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={slaTrend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" className="dark:stroke-[#334155]" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#94A3B8" }} />
                    <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#94A3B8" }} />
                    <Tooltip content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const row = payload[0].payload;
                      return (
                        <div className="bg-white dark:bg-[#1E293B] border border-gray-200 dark:border-[#334155] rounded-xl p-3 text-xs">
                          <p>{row.name}: {row.start?.slice(0, 10)} to {row.end?.slice(0, 10)} (UTC)</p>
                          <p>Weekly SLA: {row.value == null ? "N/A" : `${row.value}%`}</p>
                          <p>{row.compliant_tickets} of {row.tracked_tickets} completed tickets within 24h</p>
                          <p>Cumulative SLA: {row.cumulative_value == null ? "N/A" : `${row.cumulative_value}%`}</p>
                        </div>
                      );
                    }} />
                    <Legend />
                    <Line type="linear" dataKey="cumulative_value" name="Cumulative SLA" stroke="#10B981" strokeDasharray="5 5" dot={{ r: 3 }} connectNulls={false} />
                    <Line
                      type="monotone"
                      dataKey="value"
                      name="Weekly SLA"
                      stroke="#8B5CF6"
                      strokeWidth={3}
                      dot={{ r: 4, fill: "#8B5CF6" }}
                      activeDot={{ r: 6 }}
                      connectNulls={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* OVERALL PIE CHART */}
            <div className="bg-white dark:bg-[#0F172A] border border-gray-200 dark:border-[#1E293B] rounded-2xl p-6 shadow-sm dark:shadow-[0_8px_30px_rgba(0,0,0,0.45)] flex flex-col items-center justify-center">
              <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">Overall SLA</h2>
              <p className="text-gray-500 dark:text-gray-400 text-xs mb-4">Current Period Compliance</p>
              <div className="w-[200px] h-[200px] relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={overallSlaPieData} innerRadius={65} outerRadius={85} dataKey="value" stroke="none">
                      <Cell fill="#8B5CF6" />
                      <Cell fill="#E2E8F0" className="dark:fill-[#334155]" />
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <h1 className="text-3xl font-extrabold text-purple-600 dark:text-purple-400">{resolutionRate == null ? "N/A" : `${resolutionRate}%`}</h1>
                  <p className="text-xs text-gray-500 dark:text-gray-400">compliance</p>
                </div>
              </div>
            </div>
          </div>

          {/* AVG RESOLUTION + PRIORITY BREAKDOWN */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-6">
            {/* AVG RESOLUTION BY AGENT */}
            <div className="bg-white dark:bg-[#0F172A] border border-gray-200 dark:border-[#1E293B] rounded-2xl p-6 shadow-sm dark:shadow-[0_8px_30px_rgba(0,0,0,0.45)]">
              <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">Avg Resolution Time</h2>
              <p className="text-gray-500 dark:text-gray-400 text-xs mb-5">Hours per agent — lower is better</p>
              <div style={{ height: resolutionChartHeight }} className="w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={resolutionByAgent}
                    layout="vertical"
                    barCategoryGap="25%"
                    margin={{ top: 8, right: 28, bottom: 8, left: 8 }}
                  >
                    <XAxis
                      type="number"
                      hide
                      domain={[0, (dataMax) => (dataMax > 0 ? dataMax * 1.15 : 1)]}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={agentLabelWidth}
                      axisLine={false}
                      tickLine={false}
                      interval={0}
                      tick={<AgentNameTick />}
                    />
                    <Tooltip content={<CustomChartTooltip unit="hours" />} cursor={{ fill: 'transparent' }} />
                    <Bar dataKey="avg_hours" name="Avg Hours" barSize={32} radius={[0, 8, 8, 0]}>
                      {resolutionByAgent.map((entry, index) => (
                        <Cell key={index} fill={AGENT_BAR_COLORS[index % AGENT_BAR_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* TICKET VOLUME BY PRIORITY */}
            <div className="bg-white dark:bg-[#0F172A] border border-gray-200 dark:border-[#1E293B] rounded-2xl p-6 shadow-sm dark:shadow-[0_8px_30px_rgba(0,0,0,0.45)]">
              <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">Ticket Volume by Priority</h2>
              <p className="text-gray-500 dark:text-gray-400 text-xs mb-5">
                Selected {selectedPeriod} period · High includes Critical tickets
              </p>
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={priorityBreakdown} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" className="dark:stroke-[#334155]" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#94A3B8" }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#94A3B8" }} />
                    <Tooltip content={<CustomChartTooltip unit="tickets" />} cursor={{ fill: 'transparent' }} />
                    <Bar dataKey="value" name="Tickets" radius={[6, 6, 0, 0]} maxBarSize={50}>
                      {priorityBreakdown.map((entry, index) => (
                        <Cell key={index} fill={entry.fill || (index === 0 ? "#10B981" : index === 1 ? "#F59E0B" : "#EF4444")} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* TEAM COMPARISON TABLE */}
          <div className="bg-white dark:bg-[#0F172A] border border-gray-200 dark:border-[#1E293B] rounded-2xl overflow-hidden shadow-sm dark:shadow-[0_8px_30px_rgba(0,0,0,0.45)]">
            <div className="px-6 py-5 border-b border-gray-100 dark:border-[#1E293B] flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-100 dark:border-blue-900/50 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">Team Comparison</h2>
                <ul aria-label="Performance tag rules" className="mt-1 space-y-1 text-xs text-gray-500 dark:text-gray-400">
                  {Object.entries(PERFORMANCE_RULES).map(([tag, rule]) => (
                    <li key={tag}><strong>{tag}:</strong> {rule}.</li>
                  ))}
                </ul>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  N/A CSAT never qualifies as Excellent.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[750px]">
                <thead>
                  <tr className="bg-gray-50/75 dark:bg-[#1E293B]/60 text-left text-gray-500 dark:text-gray-400 text-xs font-semibold uppercase tracking-wider">
                    <th className="px-6 py-3.5">AGENT</th>
                    <th className="px-6 py-3.5">TICKETS RESOLVED</th>
                    <th className="px-6 py-3.5">AVG RESOLUTION</th>
                    <th className="px-6 py-3.5">CSAT SCORE</th>
                    <th className="px-6 py-3.5">PERFORMANCE</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-[#1E293B]">
                  {teamComparisonRows.map((item, index) => (
                    <tr key={index} className="hover:bg-gray-50/60 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-6 py-4 font-semibold text-sm text-gray-900 dark:text-gray-100">{item.name}</td>
                      <td className="px-6 py-4 font-bold text-sm text-gray-900 dark:text-gray-100">{item.tickets}</td>
                      <td className="px-6 py-4 font-semibold text-sm text-gray-900 dark:text-gray-100">{item.avgHours}</td>
                      <td className="px-6 py-4 font-semibold text-sm text-gray-900 dark:text-gray-100">{item.avgCsat}</td>
                      <td className="px-6 py-4">
                        <span title={item.reason} className={`inline-flex px-3 py-1 rounded-full text-xs font-semibold ${item.badge}`}>
                          {item.performance}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {!loading && teamComparisonRows.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-6 py-8 text-center text-sm text-gray-500 dark:text-gray-400">
                        No team workload data available yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
