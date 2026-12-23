import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, CheckCircle2, Clock3, Target, AlertCircle, ChevronRight, ArrowDownLeft, Shield, BarChart2, TrendingUp, TrendingDown, Filter, X } from "lucide-react";
import {
    PieChart,
    Pie,
    Cell,
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip
} from "recharts";
import api, { defaults, getSavedPreferences } from "../../utils/axiosConfig";
import { formatNotificationReceivedTime } from "../../utils/notificationTime";
import { useSearchParams } from "react-router-dom";

// ==================== HELPER COMPONENTS ====================

function StatCard({ item, index = 0 }) {
    const Icon = item.icon;
    return (
        <div
            className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-slate-900 p-4 sm:p-5 2xl:p-6 shadow-sm dark:shadow-none transition-all duration-300 hover:shadow-md dark:hover:shadow-[0_0_20px_rgba(59,130,246,0.1)] hover:-translate-y-[2px] animate-fadeInUp"
            style={{ animationDelay: `${index * 70}ms` }}
        >
            <div className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${item.iconBg} transition-transform duration-300`}>
                    <Icon className={`w-6 h-6 ${item.iconColor}`} />
                </div>
                <div>
                    <p className="text-sm text-gray-500 dark:text-gray-400">{item.title}</p>
                    <p className={`text-2xl font-bold ${item.valueColor}`}>{item.value}</p>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">{item.sub}</p>
                </div>
            </div>
        </div>
    );
}

function ProgressRow({ item }) {
    const metPct = item.total > 0 ? (item.met / item.total) * 100 : 0;
    const breachPct = item.total > 0 ? (item.breach / item.total) * 100 : 0;

    return (
        <div className="mb-5 w-full min-w-0 max-w-full">
            <div className="mb-2 grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                <div className="flex min-w-0 items-center gap-2 text-sm font-medium">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${item.label === "Critical" ? "bg-red-600" :
                            item.label === "High" ? "bg-orange-500" :
                                item.label === "Medium" ? "bg-blue-500" : "bg-emerald-500"
                        }`}></span>
                    <span className="min-w-0 break-words text-gray-700 dark:text-gray-300">{item.label}</span>
                </div>
                <span className="min-w-0 max-w-full break-all text-right text-sm tabular-nums text-gray-500 dark:text-gray-400">{item.total} tickets</span>
            </div>
            <div className="mb-1.5 grid min-w-0 grid-cols-2 gap-x-2 gap-y-1 text-xs font-medium sm:flex sm:flex-wrap sm:gap-4">
                <span className="min-w-0 break-words tabular-nums text-green-600 dark:text-green-400">Met: {item.met}</span>
                <span className="min-w-0 break-words text-right tabular-nums text-red-600 dark:text-red-400 sm:text-left">Breached: {item.breach}</span>
            </div>
            <div
                className="flex h-8 w-full min-w-0 max-w-full overflow-hidden rounded-lg bg-gray-100 dark:bg-slate-800"
                role="img"
                aria-label={`${item.label}: ${item.met} SLA met, ${item.breach} SLA breached, ${item.total} tickets total`}
            >
                {/* ✅ FIXED: Always show count if > 0, regardless of percentage */}
                <div
                    className="bg-green-500 dark:bg-green-600 transition-all duration-700 ease-out"
                    style={{ width: `${metPct}%` }}
                    aria-hidden="true"
                />
                <div
                    className="bg-red-500 dark:bg-red-600 transition-all duration-700 ease-out"
                    style={{ width: `${breachPct}%` }}
                    aria-hidden="true"
                />
            </div>
        </div>
    );
}

const PRIORITY_ORDER = ["Critical", "High", "Medium", "Low"];

function normalizePriority(value) {
    return PRIORITY_ORDER.find((priority) =>
        priority.toLowerCase() === String(value ?? "").trim().toLowerCase()
    );
}
const TREND_WINDOW_DAYS = 7;

function normalizeTrendData(data) {
    if (!Array.isArray(data)) return [];

    return data
        .filter((item) => item && item.day != null)
        .slice(-TREND_WINDOW_DAYS)
        .map((item) => ({
            ...item,
            day: String(item.day),
            value: Math.min(100, Math.max(0, Number(item.value) || 0)),
        }));
}

const DEFAULT_SLA_POLICIES = {
    Critical: { priority: "Critical", first_response: "15 mins", resolution: "12 hours", escalation: "2 hours", penalty: "25% refund" },
    High: { priority: "High", first_response: "1 hour", resolution: "24 hours", escalation: "5 hours", penalty: "10% refund" },
    Medium: { priority: "Medium", first_response: "1 hour", resolution: "48 hours", escalation: "2 hours", penalty: "5% credit" },
    Low: { priority: "Low", first_response: "20 mins", resolution: "72 hours", escalation: "1 hour", penalty: "None" },
};

function normalizePolicyData(policyData) {
    const policies = new Map(
        (Array.isArray(policyData) ? policyData : []).map((policy) => [
            String(policy?.priority || "").trim().toLowerCase(),
            policy,
        ])
    );

    return PRIORITY_ORDER.map((priority) => (
        policies.get(priority.toLowerCase()) || DEFAULT_SLA_POLICIES[priority]
    ));
}

function normalizePriorityChartData(priorityData, ticketData) {
    const grouped = new Map();

    (Array.isArray(priorityData) ? priorityData : []).forEach((item) => {
        const label = PRIORITY_ORDER.find(
            (priority) => priority.toLowerCase() === String(item?.label || "").trim().toLowerCase()
        );
        if (!label) return;

        const current = grouped.get(label) || { label, met: 0, breach: 0, total: 0 };
        current.met += Number(item.met) || 0;
        current.breach += Number(item.breach ?? item.breached) || 0;
        current.total += Number(item.total) || 0;
        grouped.set(label, current);
    });

    return PRIORITY_ORDER.map((label) => {
        if (grouped.has(label)) return grouped.get(label);

        const matchingTickets = (Array.isArray(ticketData) ? ticketData : []).filter(
            (ticket) => String(ticket?.priority || "").trim().toLowerCase() === label.toLowerCase()
        );
        const met = matchingTickets.filter((ticket) => ticket.status === "Met").length;
        const breach = matchingTickets.filter((ticket) => ticket.status === "Breached").length;
        return { label, met, breach, total: matchingTickets.length };
    });
}

function GaugeRing({ complianceRate, slaMet, slaBreached }) {
    const radius = 65;
    const circumference = 2 * Math.PI * radius;
    const progress = Math.min(complianceRate || 0, 100);
    const stroke = circumference - (progress / 100) * circumference;

    return (
        <div className="flex flex-col items-center">
            <div className="relative aspect-square w-32 max-w-full sm:w-40 2xl:w-44">
                <svg
                    viewBox="0 0 160 160"
                    preserveAspectRatio="xMidYMid meet"
                    className="h-full w-full -rotate-90"
                    role="img"
                    aria-label={`${progress}% overall SLA compliance`}
                >
                    <circle
                        cx="80"
                        cy="80"
                        r={radius}
                        stroke="currentColor"
                        strokeWidth="10"
                        fill="none"
                        className="text-gray-200 dark:text-slate-700"
                    />
                    <circle
                        cx="80"
                        cy="80"
                        r={radius}
                        stroke="currentColor"
                        strokeWidth="10"
                        fill="none"
                        strokeDasharray={circumference}
                        strokeDashoffset={stroke}
                        strokeLinecap="round"
                        className="transition-all duration-1000 ease-out text-blue-500 dark:text-blue-400"
                    />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">{progress}%</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">Compliance</div>
                </div>
            </div>
            <div className="flex gap-6 text-center mt-3">
                <div>
                    <div className="text-xl font-bold text-green-600 dark:text-green-400">{slaMet}</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">Met</div>
                </div>
                <div>
                    <div className="text-xl font-bold text-red-600 dark:text-red-400">{slaBreached}</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">Breached</div>
                </div>
            </div>
        </div>
    );
}

// Center a full distribution in the donut hole; keep mixed labels on their slices.
function renderPieLabel(props) {
    const { cx, cy, midAngle, innerRadius, outerRadius, percent } = props;
    if (!Number.isFinite(percent) || percent < 0.05) return null;

    const isFullDistribution = percent === 1;
    const RADIAN = Math.PI / 180;
    const radius = innerRadius + (outerRadius - innerRadius) * 0.55;
    const x = isFullDistribution ? cx : cx + radius * Math.cos(-midAngle * RADIAN);
    const y = isFullDistribution ? cy : cy + radius * Math.sin(-midAngle * RADIAN);

    return (
        <text
            x={x}
            y={y}
            textAnchor="middle"
            dominantBaseline="central"
            className={isFullDistribution
                ? "fill-gray-900 dark:fill-white text-lg font-semibold"
                : "fill-white text-[10px] font-semibold"}
        >
            {`${(percent * 100).toFixed(0)}%`}
        </text>
    );
}

// ==================== MAIN COMPONENT ====================

export default function SLADashboard() {
    const [selectedTicket, setSelectedTicket] = useState(null);
    const [searchParams, setSearchParams] = useSearchParams();
    const priorityFilter = normalizePriority(searchParams.get("priority")) || "All";
    const setPriorityFilter = (priority) => {
        setSearchParams((current) => {
            const next = new URLSearchParams(current);
            if (priority === "All") next.delete("priority");
            else next.set("priority", priority);
            return next;
        }, { replace: true });
    };
    const [statusFilter, setStatusFilter] = useState("All");
    const [priorityDropdownOpen, setPriorityDropdownOpen] = useState(false);
    const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const [statsData, setStatsData] = useState(null);
    const [trendData, setTrendData] = useState([]);
    const [distributionData, setDistributionData] = useState([]);
    const [priorities, setPriorities] = useState([]);
    const [ticketsData, setTicketsData] = useState([]);
    const [policyData, setPolicyData] = useState([]);


    useEffect(() => {
        if (!selectedTicket) return;

        const handleKeyDown = (event) => {
            if (event.key === "Escape" && !event.defaultPrevented) {
                setSelectedTicket(null);
            }
        };

        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [selectedTicket]);

    const slaRequestRevision = useRef(0);

    useEffect(() => {
        fetchSLAData();
        // Another tab can change the account without remounting this page.
        const handleAccountChange = (event) => {
            if (event.key === null || event.key === "user" || event.key === "iwf_user_access_token") {
                fetchSLAData();
            }
        };
        const handleVisibilityChange = () => {
            if (document.visibilityState === "visible") fetchSLAData();
        };
        window.addEventListener("storage", handleAccountChange);
        document.addEventListener("visibilitychange", handleVisibilityChange);
        return () => {
            slaRequestRevision.current += 1;
            window.removeEventListener("storage", handleAccountChange);
            document.removeEventListener("visibilitychange", handleVisibilityChange);
        };
    }, []);

    // Close dropdowns on click outside
    useEffect(() => {
        const handleClickOutside = () => {
            if (priorityDropdownOpen || statusDropdownOpen) {
                setPriorityDropdownOpen(false);
                setStatusDropdownOpen(false);
            }
        };
        document.addEventListener("click", handleClickOutside);
        return () => document.removeEventListener("click", handleClickOutside);
    }, [priorityDropdownOpen, statusDropdownOpen]);

    const fetchSLAData = async () => {
        const requestRevision = ++slaRequestRevision.current;
        setLoading(true);
        setError(null);
        setSelectedTicket(null);
        setTicketsData([]);
        setStatsData(null);
        setTrendData([]);
        setDistributionData([]);
        setPriorities([]);
        try {
            const [statsRes, trendRes, distributionRes, priorityRes, ticketsRes, policyRes] = await Promise.all([
                api.get("/sla/stats"),
                api.get("/sla/trend", { params: { days: TREND_WINDOW_DAYS } }),
                api.get("/sla/distribution"),
                api.get("/sla/by-priority"),
                api.get("/sla/tickets"),
                api.get("/sla/policy")
            ]);

            // Ignore responses started before an account change or newer refresh.
            if (requestRevision !== slaRequestRevision.current) return;
            setStatsData(statsRes.data);
            setTrendData(normalizeTrendData(trendRes.data));
            setDistributionData(distributionRes.data);
            setPriorities(normalizePriorityChartData(priorityRes.data, ticketsRes.data));
            setTicketsData((Array.isArray(ticketsRes.data) ? ticketsRes.data : []).map((ticket) => ({
                ...ticket,
                priority: normalizePriority(ticket.priority) || ticket.priority,
            })));
            setPolicyData(normalizePolicyData(policyRes.data));
        } catch (err) {
            if (requestRevision !== slaRequestRevision.current) return;
            console.error("Error fetching SLA data:", err);
            setError("Failed to load SLA data");
        } finally {
            if (requestRevision === slaRequestRevision.current) setLoading(false);
        }
    };

    const handlePriorityFilter = (priority) => {
        setPriorityFilter(priority);
        setPriorityDropdownOpen(false);
        setSelectedTicket(null);
    };

    const handleStatusFilter = (status) => {
        setStatusFilter(status);
        setStatusDropdownOpen(false);
        setSelectedTicket(null);
    };

    const clearFilters = () => {
        setPriorityFilter("All");
        setStatusFilter("All");
        setSelectedTicket(null);
    };

    const filteredTickets = ticketsData.filter(ticket => {
        const priorityMatch = priorityFilter === "All" || ticket.priority === priorityFilter;
        const statusMatch = statusFilter === "All" || ticket.status === statusFilter;
        return priorityMatch && statusMatch;
    });

    const getPriorityColor = (priority) => {
        const colors = {
            Critical: "text-red-600 dark:text-red-400",
            High: "text-orange-500 dark:text-orange-400",
            Medium: "text-blue-500 dark:text-blue-400",
            Low: "text-green-500 dark:text-green-400"
        };
        return colors[priority] || "text-gray-500 dark:text-gray-400";
    };

    const formatCreatedTime = (ticket) => {
        if (!ticket.created_at) return ticket.created || "";
        const preferences = getSavedPreferences() || defaults;
        return formatNotificationReceivedTime(ticket.created_at, {
            timeZone: preferences.timezone,
            month: "short",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            hour12: preferences.timeFormat !== "24h",
        });
    };

    const getStatusBadge = (status, priority) => {
        if (priority === "Critical" && status === "Breached") {
            return "bg-red-600 text-white border border-red-700 dark:bg-red-600 dark:text-white";  // 🔴 Stronger red
        }
        return status === "Breached"
            ? "bg-red-100 text-red-700 border border-red-200 dark:bg-red-500/10 dark:text-red-400 dark:border-red-800"
            : "bg-green-100 text-green-700 border border-green-200 dark:bg-green-500/10 dark:text-green-400 dark:border-green-800";
    };

    const getTicketProgressColor = (ticket) => {
        const status = String(ticket.actualStatus || "").toLowerCase().replace(/[\s_-]+/g, "");
        return status === "inprogress"
            ? "bg-yellow-500 dark:bg-yellow-500"
            : "bg-green-500 dark:bg-green-500";
    };

    const stats = statsData ? [
        {
            title: "SLA Compliance",
            value: `${statsData.compliance_rate || 0}%`,
            sub: `${statsData.sla_met || 0} of ${statsData.total_tickets || 0} tickets on time`,
            icon: Target,
            iconBg: "bg-rose-100 dark:bg-rose-500/10",
            iconColor: "text-rose-600 dark:text-rose-400",
            valueColor: "text-rose-600 dark:text-rose-400",
        },
        {
            title: "SLA Met",
            value: `${statsData.sla_met || 0}`,
            sub: `${Math.round((statsData.sla_met / (statsData.total_tickets || 1)) * 100)}% of all tickets`,
            icon: CheckCircle2,
            iconBg: "bg-emerald-100 dark:bg-emerald-500/10",
            iconColor: "text-emerald-600 dark:text-emerald-400",
            valueColor: "text-emerald-600 dark:text-emerald-400",
        },
        {
            title: "At Risk",
            value: "0",
            sub: "Tickets near SLA breach",
            icon: AlertTriangle,
            iconBg: "bg-amber-100 dark:bg-amber-500/10",
            iconColor: "text-amber-600 dark:text-amber-400",
            valueColor: "text-amber-600 dark:text-amber-400",
        },
        {
            title: "Breached",
            value: `${statsData.sla_breached || 0}`,
            sub: `${Math.round((statsData.sla_breached / (statsData.total_tickets || 1)) * 100)}% breached`,
            icon: AlertCircle,
            iconBg: "bg-red-100 dark:bg-red-500/10",
            iconColor: "text-red-600 dark:text-red-400",
            valueColor: "text-red-600 dark:text-red-400",
        },
    ] : [];

    const GlobalStyles = () => (
        <style>{`
            @keyframes fadeInUp {
                from { opacity: 0; transform: translateY(12px); }
                to { opacity: 1; transform: translateY(0); }
            }
            @keyframes fadeIn {
                from { opacity: 0; }
                to { opacity: 1; }
            }
            @keyframes dropdownIn {
                from { opacity: 0; transform: translateY(-6px) scale(0.97); }
                to { opacity: 1; transform: translateY(0) scale(1); }
            }
            @keyframes slideInRight {
                from { opacity: 0; transform: translateX(24px); }
                to { opacity: 1; transform: translateX(0); }
            }
            .animate-fadeInUp { animation: fadeInUp 0.45s ease-out both; }
            .animate-fadeIn { animation: fadeIn 0.5s ease-out both; }
            .animate-dropdownIn { animation: dropdownIn 0.15s ease-out both; }
            .animate-slideInRight { animation: slideInRight 0.3s ease-out both; }
            /* Fluid desktop / 2K / 4K layout */
            @media (min-width: 1280px) {
                .sla-dashboard-root {
                    width: 100%;
                    max-width: none;
                }

                .sla-dashboard-root > div {
                    width: 100%;
                    max-width: 3200px;
                    margin-left: auto;
                    margin-right: auto;
                }
            }

            @media (min-width: 2560px) {
                .sla-dashboard-root > div {
                    max-width: 3600px;
                }

                .sla-dashboard-root {
                    font-size: 15px;
                }
            }

            @media (min-width: 3440px) {
                .sla-dashboard-root > div {
                    max-width: 3800px;
                }
            }

            @media (max-width: 767px) {
                .sla-dashboard-root {
                    width: 100%;
                    max-width: 100%;
                    overflow-x: hidden;
                }

                .sla-dashboard-root table {
                    min-width: 680px;
                }

                .sla-dashboard-root .recharts-responsive-container {
                    width: 100% !important;
                    max-width: 100% !important;
                }
            }

            @media (min-width: 768px) and (max-width: 1279px) {
                .sla-dashboard-root {
                    width: 100%;
                    max-width: 100%;
                }
            }

            @media (max-width: 639px) {
                .recharts-wrapper { max-width: 100%; }
            }
        `}</style>
    );

    if (loading) {
        return (
            <div className="flex items-center justify-center h-96 bg-gray-50 dark:bg-slate-900">
                <div className="text-center animate-fadeIn">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 dark:border-blue-400 mx-auto mb-3"></div>
                    <p className="text-gray-500 dark:text-gray-400">Loading SLA Dashboard...</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex items-center justify-center h-96 bg-gray-50 dark:bg-slate-900">
                <div className="text-center animate-fadeIn">
                    <div className="w-14 h-14 rounded-full bg-red-100 dark:bg-red-500/10 flex items-center justify-center mx-auto mb-3">
                        <AlertCircle className="w-7 h-7 text-red-500 dark:text-red-400" />
                    </div>
                    <p className="text-red-500 dark:text-red-400 mb-3">{error}</p>
                    <button
                        onClick={fetchSLAData}
                        className="px-4 py-2 bg-blue-500 dark:bg-blue-600 text-white rounded-lg text-sm transition-all duration-200 hover:bg-blue-600 dark:hover:bg-blue-500 active:scale-95"
                    >
                        Try Again
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div
            className="
   w-full
min-h-0
bg-white dark:bg-[#101828]
px-4 sm:px-5 lg:px-6 xl:px-8
pb-8 sm:pb-10
text-black dark:text-white
overflow-x-hidden sla-dashboard-root
transition-colors duration-300
  "
        >
            <GlobalStyles />
            <div className="w-full min-w-0 max-w-[3200px] mx-auto pb-2">
                {/* HEADER */}
                <div className="mb-6 flex min-w-0 flex-col gap-4 animate-fadeIn md:flex-row md:items-center md:justify-between">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 shrink-0 rounded-xl bg-gradient-to-r from-orange-500 to-red-500 flex items-center justify-center shadow-sm">
                            <Clock3 className="w-5 h-5 text-white" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">SLA Dashboard</h1>
                            <p className="text-sm text-gray-500 dark:text-gray-400">Service Level Agreement tracking</p>
                        </div>
                    </div>
                    <div
                        className="flex w-full min-w-0 max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-orange-300 bg-orange-50 px-3 py-2 text-xs leading-5 text-orange-600 dark:border-orange-800 dark:bg-orange-500/10 dark:text-orange-400 sm:rounded-full md:w-auto md:justify-end md:py-1.5"
                        role="note"
                        aria-label="SLA Policy: High priority 24 hours, Medium priority 48 hours, Low priority 72 hours"
                    >
                        <span className="flex shrink-0 items-center gap-1 font-medium">
                            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                            SLA Policy:
                        </span>
                        <span className="whitespace-nowrap">High 24h</span>
                        <span aria-hidden="true">&middot;</span>
                        <span className="whitespace-nowrap">Medium 48h</span>
                        <span aria-hidden="true">&middot;</span>
                        <span className="whitespace-nowrap">Low 72h</span>
                    </div>
                </div>

                {/* STATS CARDS */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4 xl:gap-5 2xl:gap-6 mb-5 xl:mb-6 2xl:mb-8">
                    {stats.map((s, i) => <StatCard key={i} item={s} index={i} />)}
                </div>

                {/* GAUGE AND PRIORITY */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-6 2xl:gap-8 mb-5 xl:mb-6 2xl:mb-8 min-w-0">
                    <div className="xl:col-span-4 min-w-0 bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-gray-700 p-4 sm:p-5 2xl:p-6 transition-all duration-300 hover:shadow-md dark:hover:shadow-[0_0_20px_rgba(59,130,246,0.08)] animate-fadeInUp">
                        <h3 className="font-semibold text-gray-900 dark:text-white text-center mb-4 text-sm">Overall Compliance</h3>
                        <GaugeRing
                            complianceRate={statsData?.compliance_rate || 0}
                            slaMet={statsData?.sla_met || 0}
                            slaBreached={statsData?.sla_breached || 0}
                        />
                    </div>

                    <div
                        className="xl:col-span-8 min-w-0 bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-gray-700 p-4 sm:p-5 2xl:p-6 transition-all duration-300 hover:shadow-md dark:hover:shadow-[0_0_20px_rgba(59,130,246,0.08)] animate-fadeInUp"
                        style={{ animationDelay: "80ms" }}
                    >
                        <h3 className="font-semibold text-gray-900 dark:text-white mb-4 text-sm">SLA Status by Priority</h3>
                        {priorities.length > 0 ? (
                            priorities.map((p) => <ProgressRow key={p.label} item={p} />)
                        ) : (
                            <div className="text-center py-6 text-gray-500 dark:text-gray-400 text-sm">No data available</div>
                        )}
                        <div className="flex gap-4 text-xs text-gray-500 dark:text-gray-400 mt-4 pt-3 border-t border-gray-200 dark:border-gray-700">
                            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-green-500"></span> Met</span>
                            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-red-500"></span> Breached</span>
                        </div>
                    </div>
                </div>

                {/* TREND AND DISTRIBUTION */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-6 2xl:gap-8 mb-5 xl:mb-6 2xl:mb-8 min-w-0">
                    <div
                        className="xl:col-span-8 min-w-0 bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-gray-700 p-4 sm:p-5 2xl:p-6 transition-all duration-300 hover:shadow-md dark:hover:shadow-[0_0_20px_rgba(59,130,246,0.08)] animate-fadeInUp"
                        style={{ animationDelay: "120ms" }}
                    >
                        <h3 className="font-semibold text-gray-900 dark:text-white mb-4 text-sm">7-Day Compliance Trend</h3>
                        <div className="h-52 w-full min-w-0 max-w-full sm:h-64 xl:h-72 2xl:h-80">
                            {trendData.length > 0 ? (
                                <AreaChart
                                    responsive
                                    data={trendData}
                                    margin={{ top: 8, right: 4, left: -20, bottom: 0 }}
                                    style={{ width: "100%", height: "100%", maxWidth: "100%" }}
                                >
                                        <defs>
                                            <linearGradient id="colorTrend" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                                                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" className="dark:opacity-20" />
                                        <XAxis
                                            dataKey="day"
                                            interval={0}
                                            tick={{ fill: '#94a3b8', fontSize: 10 }}
                                            tickLine={false}
                                            axisLine={false}
                                        />
                                        <YAxis width={44} domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 10 }} tickLine={false} axisLine={false} />
                                        {/* ✅ Fixed Tooltip - removed duplicate position */}
                                        <Tooltip
                                            contentStyle={{
                                                backgroundColor: "rgba(15, 23, 42, 0.92)",
                                                border: "1px solid rgba(148,163,184,0.2)",
                                                borderRadius: "8px",
                                                fontSize: "12px",
                                                color: "#fff",
                                                width: "auto",
                                                maxWidth: "180px",
                                                whiteSpace: "normal",
                                                overflowWrap: "anywhere"
                                            }}
                                            labelStyle={{ color: "#e2e8f0" }}
                                            itemStyle={{ color: "#93c5fd" }}
                                            cursor={{ stroke: "#3b82f6", strokeWidth: 1 }}
                                            offset={8}
                                            allowEscapeViewBox={{ x: false, y: false }}
                                            wrapperStyle={{
                                                zIndex: 1000,
                                                maxWidth: "min(180px, calc(100vw - 32px))",
                                                pointerEvents: "none"
                                            }}
                                            formatter={(value) => [`${value}%`, 'Compliance']}
                                        />
                                        {/* ✅ Single Area - removed duplicate */}
                                        <Area
                                            type="monotone"
                                            dataKey="value"
                                            stroke="#3b82f6"
                                            strokeWidth={2}
                                            fill="url(#colorTrend)"
                                            animationDuration={900}
                                        />
                                </AreaChart>
                            ) : (
                                <div className="flex items-center justify-center h-full text-gray-500 dark:text-gray-400 text-sm">No trend data available</div>
                            )}
                        </div>
                    </div>

                    <div
                        className="xl:col-span-4 min-w-0 bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-gray-700 p-4 sm:p-5 2xl:p-6 transition-all duration-300 hover:shadow-md dark:hover:shadow-[0_0_20px_rgba(59,130,246,0.08)] animate-fadeInUp"
                        style={{ animationDelay: "160ms" }}
                    >
                        <h3 className="font-semibold text-gray-900 dark:text-white text-center mb-4 text-sm">Distribution</h3>
                        <div className="h-52 w-full min-w-0 max-w-full sm:h-56 xl:h-64 2xl:h-72">
                            {distributionData.length > 0 ? (
                                <div className="flex h-full w-full min-w-0 flex-col">
                                    <div className="h-40 w-full min-w-0 shrink-0 sm:h-44 xl:h-52 2xl:h-60">
                                        <PieChart
                                            responsive
                                            style={{ width: "100%", height: "100%", maxWidth: "100%" }}
                                        >
                                                <Pie
                                                    data={distributionData}
                                                    dataKey="value"
                                                    nameKey="name"
                                                    cx="50%"
                                                    cy="50%"
                                                    innerRadius={38}
                                                    outerRadius={64}
                                                    paddingAngle={4}
                                                    label={renderPieLabel}
                                                    labelLine={false}
                                                    animationDuration={800}
                                                >
                                                    <Cell fill="#10b981" />
                                                    <Cell fill="#ef4444" />
                                                </Pie>
                                                <Tooltip
                                                    contentStyle={{
                                                        backgroundColor: "rgba(15, 23, 42, 0.92)",
                                                        border: "1px solid rgba(148,163,184,0.2)",
                                                        borderRadius: "8px",
                                                        fontSize: "12px",
                                                        color: "#fff"
                                                    }}
                                                    labelStyle={{ color: "#e2e8f0" }}
                                                    itemStyle={{ color: "#93c5fd" }}
                                                />
                                        </PieChart>
                                    </div>
                                    <div className="flex min-w-0 flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-gray-600 dark:text-gray-300">
                                        {distributionData.map((item, index) => (
                                            <span key={item.name} className="flex min-w-0 items-center gap-1.5">
                                                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${index === 0 ? "bg-emerald-500" : "bg-red-500"}`} />
                                                <span className="break-words">{item.name}: {item.value}</span>
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <div className="flex items-center justify-center h-full text-gray-500 dark:text-gray-400 text-sm">No distribution data available</div>
                            )}
                        </div>
                    </div>
                </div>

                {/* SLA POLICY */}
                <div
                    className="bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-gray-700 mb-6 transition-all duration-300 hover:shadow-md dark:hover:shadow-[0_0_20px_rgba(59,130,246,0.08)] animate-fadeInUp"
                    style={{ animationDelay: "200ms" }}
                >
                    <div className="px-5 sm:px-6 py-5">
                        <h3 className="font-semibold text-gray-900 dark:text-white mb-4 text-sm flex items-center gap-2">
                            <Shield className="w-4 h-4 text-blue-500 dark:text-blue-400" />
                            SLA Policy Reference
                        </h3>
                        <div className="space-y-3 sm:hidden">
                            {policyData.length > 0 ? policyData.map((policy, idx) => (
                                <article key={idx} className="min-w-0 rounded-lg border border-gray-200 p-3 dark:border-gray-700">
                                    <h4 className="mb-3 flex items-center gap-2 text-sm font-medium text-gray-900 dark:text-white">
                                        <span className={`h-2 w-2 shrink-0 rounded-full ${policy.priority === "Critical" ? "bg-red-600" :
                                            policy.priority === "High" ? "bg-orange-500" :
                                                policy.priority === "Medium" ? "bg-blue-500" : "bg-green-500"
                                        }`} />
                                        {policy.priority}
                                    </h4>
                                    <dl className="grid min-w-0 grid-cols-2 gap-3 text-sm">
                                        {[
                                            ["First Response", policy.first_response],
                                            ["Resolution", policy.resolution],
                                            ["Escalation", policy.escalation],
                                        ].map(([label, value]) => (
                                            <div key={label} className="min-w-0">
                                                <dt className="text-xs text-gray-500 dark:text-gray-400">{label}</dt>
                                                <dd className="mt-1 break-words text-gray-600 dark:text-gray-300">{value}</dd>
                                            </div>
                                        ))}
                                        <div className="col-span-2 min-w-0 border-t border-gray-100 pt-3 dark:border-gray-800">
                                            <dt className="text-xs text-gray-500 dark:text-gray-400">Penalty</dt>
                                            <dd className="mt-1">
                                                <span className={`inline-block max-w-full whitespace-normal break-words rounded-full px-2 py-0.5 text-sm font-medium ${policy.priority === "Critical" ? "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400" :
                                                    policy.priority === "Low"
                                                        ? "bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-gray-300"
                                                        : "bg-red-100 text-red-600 dark:bg-red-500/10 dark:text-red-400"
                                                }`}>
                                                    {policy.penalty}
                                                </span>
                                            </dd>
                                        </div>
                                    </dl>
                                </article>
                            )) : (
                                <p className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">No policy data available</p>
                            )}
                        </div>
                        <div className="hidden w-full max-w-full overflow-x-auto overscroll-x-contain sm:block">
                            <table className="w-full min-w-[720px] text-sm">
                                <thead>
                                    <tr className="border-b border-gray-200 dark:border-gray-700">
                                        <th className="text-left py-2 px-3 font-semibold text-gray-500 dark:text-gray-400 text-xs uppercase">Priority</th>
                                        <th className="text-left py-2 px-3 font-semibold text-gray-500 dark:text-gray-400 text-xs uppercase">First Response</th>
                                        <th className="text-left py-2 px-3 font-semibold text-gray-500 dark:text-gray-400 text-xs uppercase">Resolution</th>
                                        <th className="text-left py-2 px-3 font-semibold text-gray-500 dark:text-gray-400 text-xs uppercase">Escalation</th>
                                        <th className="text-left py-2 px-3 font-semibold text-gray-500 dark:text-gray-400 text-xs uppercase">Penalty</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {policyData.length > 0 ? (
                                        policyData.map((policy, idx) => (
                                            <tr
                                                key={idx}
                                                className="border-b border-gray-100 dark:border-gray-800 transition-colors duration-200 hover:bg-gray-50 dark:hover:bg-slate-800/50"
                                            >
                                                <td className="py-2 px-3">
                                                    <div className="flex items-center gap-2">
                                                        <span className={`w-2 h-2 rounded-full ${policy.priority === "Critical" ? "bg-red-600" :
                                                                policy.priority === "High" ? "bg-orange-500" :
                                                                    policy.priority === "Medium" ? "bg-blue-500" : "bg-green-500"
                                                            }`}></span>
                                                        <span className="font-medium text-sm text-gray-900 dark:text-white break-words">{policy.priority}</span>
                                                    </div>
                                                </td>
                                                <td className="py-2 px-3 text-gray-600 dark:text-gray-300 text-sm">{policy.first_response}</td>
                                                <td className="py-2 px-3 text-gray-600 dark:text-gray-300 text-sm">{policy.resolution}</td>
                                                <td className="py-2 px-3 text-gray-600 dark:text-gray-300 text-sm">{policy.escalation}</td>
                                                <td className="py-2 px-3">
                                                    <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${policy.priority === "Critical" ? "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400" :
                                                            policy.priority === "Low"
                                                                ? "bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-gray-300"
                                                                : "bg-red-100 text-red-600 dark:bg-red-500/10 dark:text-red-400"
                                                        }`}>
                                                        {policy.penalty}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan="5" className="text-center py-6 text-gray-500 dark:text-gray-400 text-sm">No policy data available</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                {/* TICKET SLA TRACKER */}
                <div
                    className="bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-gray-700 transition-all duration-300 animate-fadeInUp"
                    style={{ animationDelay: "240ms" }}
                >
                    <div className="px-5 sm:px-6 py-5">
                        {/* FILTERS SECTION */}
                        <div className="flex min-w-0 flex-col gap-4 mb-5 sm:flex-row sm:items-center sm:justify-between">
                            <h3 className="flex min-w-0 flex-wrap items-center gap-2 text-sm font-semibold text-gray-900 dark:text-white">
                                <BarChart2 className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
                                Ticket SLA Tracker
                                {(priorityFilter !== "All" || statusFilter !== "All") && (
                                    <span className="text-xs bg-blue-100 dark:bg-blue-500/10 text-blue-700 dark:text-blue-400 px-2 py-0.5 rounded-full animate-fadeIn">Filtered</span>
                                )}
                            </h3>
                            <div
                                className="grid w-full min-w-0 grid-cols-1 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:justify-end"
                                aria-label="Ticket SLA Tracker filters"
                            >
                                {/* Priority Filter */}
                                <div className="relative min-w-0 w-full sm:w-auto">
                                    <button
                                        type="button"
                                        aria-label="Filter tickets by priority"
                                        aria-haspopup="listbox"
                                        aria-expanded={priorityDropdownOpen}
                                        aria-controls="sla-priority-filter-options"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setPriorityDropdownOpen(!priorityDropdownOpen);
                                            setStatusDropdownOpen(false);
                                        }}
                                        className="flex w-full min-w-0 max-w-full items-center justify-between gap-2 rounded-lg bg-gray-100 px-3 py-2 text-sm text-gray-700 transition-all duration-200 hover:bg-gray-200 active:scale-95 dark:bg-slate-800 dark:text-gray-300 dark:hover:bg-slate-700 sm:w-auto sm:min-w-[145px] sm:py-1.5"
                                    >
                                        <Filter className="w-3.5 h-3.5" />
                                        {priorityFilter === "All" ? "All Priorities" : priorityFilter}
                                        <svg className={`w-3 h-3 transition-transform duration-200 ${priorityDropdownOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                        </svg>
                                    </button>
                                    {priorityDropdownOpen && (
                                        <div id="sla-priority-filter-options" role="listbox" aria-label="Priority options" className="absolute left-0 right-0 top-full z-50 mt-1 max-w-full origin-top overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg animate-dropdownIn dark:border-gray-700 dark:bg-slate-800 dark:shadow-black/40 sm:right-auto sm:w-36">
                                            {['All', 'High', 'Medium', 'Low', 'Critical'].map(option => (
                                                <button
                                                    key={option}
                                                    type="button"
                                                    role="option"
                                                    aria-selected={priorityFilter === option}
                                                    onClick={() => handlePriorityFilter(option)}
                                                    className={`w-full text-left px-3 py-2 text-sm transition-colors duration-150 hover:bg-gray-100 dark:hover:bg-slate-700 ${priorityFilter === option ? "bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400" : "text-gray-700 dark:text-gray-300"
                                                        }`}
                                                >
                                                    {option === 'All' ? 'All Priorities' : option}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Status Filter */}
                                <div className="relative min-w-0 w-full sm:w-auto">
                                    <button
                                        type="button"
                                        aria-label="Filter tickets by SLA status"
                                        aria-haspopup="listbox"
                                        aria-expanded={statusDropdownOpen}
                                        aria-controls="sla-status-filter-options"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setStatusDropdownOpen(!statusDropdownOpen);
                                            setPriorityDropdownOpen(false);
                                        }}
                                        className="flex w-full min-w-0 items-center justify-between gap-2 rounded-lg bg-gray-100 px-3 py-2 text-sm text-gray-700 transition-all duration-200 hover:bg-gray-200 active:scale-95 dark:bg-slate-800 dark:text-gray-300 dark:hover:bg-slate-700 sm:w-[145px] sm:py-1.5"
                                        >
                                        <Filter className="w-3.5 h-3.5" />
                                        {statusFilter === "All" ? "All Status" : statusFilter}
                                        <svg className={`w-3 h-3 transition-transform duration-200 ${statusDropdownOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                        </svg>
                                    </button>
                                    {statusDropdownOpen && (
                                        <div id="sla-status-filter-options" role="listbox" aria-label="SLA status options" className="absolute left-0 right-0 top-full z-50 mt-1 max-w-full origin-top overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg animate-dropdownIn dark:border-gray-700 dark:bg-slate-800 dark:shadow-black/40 sm:right-auto sm:w-36">
                                            {['All', 'Met', 'Breached'].map(option => (
                                                <button
                                                    key={option}
                                                    type="button"
                                                    role="option"
                                                    aria-selected={statusFilter === option}
                                                    onClick={() => handleStatusFilter(option)}
                                                    className={`w-full text-left px-3 py-2 text-sm transition-colors duration-150 hover:bg-gray-100 dark:hover:bg-slate-700 ${statusFilter === option ? "bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400" : "text-gray-700 dark:text-gray-300"
                                                        }`}
                                                >
                                                    {option}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Clear Filters */}
                                {(priorityFilter !== "All" || statusFilter !== "All") && (
                                    <button
                                        type="button"
                                        aria-label="Clear Ticket SLA Tracker filters"
                                        onClick={clearFilters}
                                        className="flex w-full min-w-0 items-center justify-center gap-1 rounded-lg bg-gray-100 px-2 py-2 text-sm text-gray-500 transition-all duration-200 hover:bg-gray-200 active:scale-95 animate-fadeIn dark:bg-slate-800 dark:text-gray-400 dark:hover:bg-slate-700 sm:w-auto sm:py-1.5"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                        Clear
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Mobile ticket cards */}
                        <div className="space-y-3 sm:hidden">
                            {filteredTickets.length > 0 ? (
                                filteredTickets.map((ticket) => (
                                    <button
                                        type="button"
                                        key={ticket.id}
                                        onClick={() => setSelectedTicket(ticket)}
                                        className="w-full min-w-0 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-slate-800/50 p-3 text-left"
                                    >
                                        <div className="flex min-w-0 items-start justify-between gap-3">
                                            <div className="min-w-0">
                                                <p className="text-xs text-gray-500 dark:text-gray-400">{ticket.id}</p>
                                                <p className="break-words text-sm font-medium text-gray-900 dark:text-white">{ticket.title}</p>
                                                <p className="break-words text-xs text-gray-500 dark:text-gray-400">{ticket.category}</p>
                                            </div>
                                            <span className={`shrink-0 text-xs font-medium ${getPriorityColor(ticket.priority)}`}>
                                                {ticket.priority}
                                            </span>
                                        </div>

                                        <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                                            <div>
                                                <p className="text-gray-400 dark:text-gray-500">Target</p>
                                                <p className="font-medium text-gray-700 dark:text-gray-300">{ticket.target}</p>
                                            </div>
                                            <div>
                                                <p className="text-gray-400 dark:text-gray-500">Status</p>
                                                <span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 font-medium ${getStatusBadge(ticket.status, ticket.priority)}`}>
                                                    {ticket.status}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="mt-3">
                                            <div className="mb-1 flex items-center justify-between text-xs">
                                                <span className="text-gray-400 dark:text-gray-500">Progress</span>
                                                <span className="text-gray-600 dark:text-gray-300">{ticket.progress}%</span>
                                            </div>
                                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-slate-700">
                                                <div
                                                    className={`${getTicketProgressColor(ticket)} h-full rounded-full`}
                                                    style={{ width: `${Math.min(ticket.progress, 100)}%` }}
                                                />
                                            </div>
                                        </div>
                                    </button>
                                ))
                            ) : (
                                <div className="py-8 text-center text-sm text-gray-500 dark:text-gray-400">
                                    No tickets found matching the selected filters
                                </div>
                            )}
                        </div>

                        {/* Tickets Table */}
                        <div className="hidden w-full max-w-full overflow-x-auto overscroll-x-contain sm:block">
                            <table className="w-full min-w-[720px] text-sm">
                                <thead>
                                    <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-slate-800/50">
                                        <th className="text-left py-2 px-3 font-semibold text-gray-500 dark:text-gray-400 text-xs uppercase">ID</th>
                                        <th className="text-left py-2 px-3 font-semibold text-gray-500 dark:text-gray-400 text-xs uppercase">Ticket</th>
                                        <th className="text-left py-2 px-3 font-semibold text-gray-500 dark:text-gray-400 text-xs uppercase">Priority</th>
                                        <th className="text-left py-2 px-3 font-semibold text-gray-500 dark:text-gray-400 text-xs uppercase">Target</th>
                                        <th className="text-left py-2 px-3 font-semibold text-gray-500 dark:text-gray-400 text-xs uppercase">Progress</th>
                                        <th className="text-left py-2 px-3 font-semibold text-gray-500 dark:text-gray-400 text-xs uppercase">Status</th>
                                        <th className="w-8"></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredTickets.length > 0 ? (
                                        filteredTickets.map((ticket, idx) => (
                                            <tr
                                                key={ticket.id}
                                                onClick={() => setSelectedTicket(ticket)}
                                                className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors duration-150 animate-fadeInUp"
                                                style={{ animationDelay: `${Math.min(idx * 40, 320)}ms` }}
                                            >
                                                <td className="py-2 px-3 text-gray-500 dark:text-gray-400 text-xs">{ticket.id}</td>
                                                <td className="py-2 px-3">
                                                    <div className="font-medium text-sm text-gray-900 dark:text-white break-words">{ticket.title}</div>
                                                    <div className="text-xs text-gray-500 dark:text-gray-400">{ticket.category}</div>
                                                </td>
                                                <td className="py-2 px-3">
                                                    <span className={`text-xs font-medium ${getPriorityColor(ticket.priority)}`}>{ticket.priority}</span>
                                                </td>
                                                <td className="py-2 px-3 text-gray-600 dark:text-gray-300 text-xs">{ticket.target}</td>
                                                <td className="py-2 px-3">
                                                    <div className="flex items-center gap-2">
                                                        <div className="flex-1 bg-gray-200 dark:bg-slate-700 rounded-full h-1.5">
                                                            <div className={`${getTicketProgressColor(ticket)} h-1.5 rounded-full transition-all duration-500`}
                                                                style={{ width: `${Math.min(ticket.progress, 100)}%` }} />
                                                        </div>
                                                        <span className="text-xs text-gray-500 dark:text-gray-400 w-8">{ticket.progress}%</span>
                                                    </div>
                                                </td>
                                                <td className="py-2 px-3">
                                                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getStatusBadge(ticket.status, ticket.priority)}`}>
                                                        {ticket.status}
                                                    </span>
                                                </td>
                                                <td className="py-2 px-3">
                                                    <ChevronRight className="w-4 h-4 text-gray-400 dark:text-gray-500 transition-transform duration-200 group-hover:translate-x-0.5" />
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan="7" className="text-center py-8 text-gray-500 dark:text-gray-400 text-sm">
                                                No tickets found matching the selected filters
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                {/* Ticket Detail Sidebar */}
                {selectedTicket && createPortal(
                    <div role="dialog" aria-labelledby="sla-detail-title" className="fixed z-50 bg-white dark:bg-slate-900 shadow-2xl dark:shadow-black/50 border border-gray-200 dark:border-gray-700 overflow-hidden animate-slideInRight left-3 right-3 bottom-3 top-auto w-auto rounded-xl sm:left-auto sm:right-4 sm:bottom-auto sm:top-24 sm:w-80">
                        <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
                            <h3 id="sla-detail-title" className="font-semibold text-gray-900 dark:text-white text-sm">SLA Detail</h3>
                            <button
                                type="button"
                                aria-label="Close SLA Detail"
                                onClick={() => setSelectedTicket(null)}
                                className="text-gray-400 dark:text-gray-500 transition-all duration-150 hover:text-gray-600 dark:hover:text-gray-300 hover:rotate-90"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="p-4 space-y-3 max-h-[60vh] sm:max-h-[calc(100vh-180px)] overflow-y-auto">
                            <div>
                                <p className="text-xs text-gray-400 dark:text-gray-500 uppercase mb-1">Ticket {selectedTicket.id}</p>
                                <h4 className="font-semibold text-gray-900 dark:text-white text-sm">{selectedTicket.title}</h4>
                                <p className="text-xs text-gray-500 dark:text-gray-400">{selectedTicket.category}</p>
                            </div>
                            <div className={`p-3 rounded-lg ${selectedTicket.status === "Breached" ?
                                    "bg-red-50 dark:bg-red-500/10" : "bg-green-50 dark:bg-green-500/10"}`}>
                                <div className="flex items-center gap-2 mb-1">
                                    <span className={`w-2 h-2 rounded-full ${selectedTicket.status === "Breached" ? "bg-red-500" : "bg-green-500"}`}></span>
                                    <span className={`text-xs font-semibold ${selectedTicket.status === "Breached" ? "text-red-600 dark:text-red-400" : "text-green-600 dark:text-green-400"}`}>
                                        {selectedTicket.slaStatus}
                                    </span>
                                </div>
                                <p className="text-xs text-gray-600 dark:text-gray-300">{selectedTicket.slaDetail}</p>
                            </div>
                            <div>
                                <div className="flex justify-between text-xs mb-1">
                                    <span className="text-gray-500 dark:text-gray-400">SLA Window</span>
                                    <span className="font-medium text-gray-900 dark:text-white">{selectedTicket.slaWindow} used</span>
                                </div>
                                <div className="w-full bg-gray-200 dark:bg-slate-700 rounded-full h-1.5">
                                    <div
                                        className={`h-1.5 rounded-full transition-all duration-500 ${getTicketProgressColor(selectedTicket)}`}
                                        style={{ width: `${Math.min(parseFloat(selectedTicket.slaWindow), 100)}%` }}
                                    />
                                </div>
                            </div>
                            <div className="space-y-2 text-xs">
                                <div className="flex justify-between gap-3">
                                    <span className="text-gray-500 dark:text-gray-400">Ticket Status</span>
                                    <span className="font-medium text-gray-900 dark:text-white text-right break-words">{selectedTicket.actualStatus || "Open"}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-500 dark:text-gray-400">Priority</span>
                                    <span className={`font-medium ${getPriorityColor(selectedTicket.priority)}`}>{selectedTicket.priority}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-500 dark:text-gray-400">Target</span>
                                    <span className="font-medium text-gray-900 dark:text-white">{selectedTicket.target}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-500 dark:text-gray-400">Created</span>
                                    <span className="font-medium text-gray-900 dark:text-white">{formatCreatedTime(selectedTicket)}</span>
                                </div>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}
            </div>
        </div>
    );
}
