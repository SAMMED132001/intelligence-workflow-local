import React, { useState, useEffect, useRef } from "react";
import {
  BarChart2, CheckCircle2, Activity, AlertCircle, Calendar, Download, Ticket, FolderKanban, Building2, X
} from "lucide-react";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip,
  PieChart, Pie, Cell, BarChart, Bar, RadarChart, PolarGrid, LabelList,
  PolarAngleAxis, PolarRadiusAxis, Radar, CartesianGrid
} from "recharts";
import api from "../../utils/axiosConfig";

// ─── MODULE SCOPE COMPONENTS (Fix for Card Refresh Issue) ────────
// Declaring components outside prevents React from unmounting and
// re-animating cards/headers when clicking Select Date or toggling mode.

const GlobalStyles = () => (
  <style>{`
    @keyframes reportFadeUp {
      from { opacity: 0; transform: translateY(14px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes reportFadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    .report-fade-up { animation: reportFadeUp .5s ease-out both; }
    .report-fade-in { animation: reportFadeIn .45s ease-out both; }
    
    .report-card {
      min-width: 0;
      transition: transform .25s ease, box-shadow .25s ease, border-color .25s ease;
    }
    .report-card:hover { transform: translateY(-3px); }
    .report-dashboard {
      width: 100%;
      max-width: 3800px;
      margin: 0 auto;
      min-width: 0;
    }
    .report-chart { width: 100%; min-width: 0; overflow: hidden; }

    /* RECHARTS FOCUS OUTLINE RESETS */
    .recharts-wrapper,
    .recharts-wrapper *,
    .recharts-surface,
    .recharts-surface *,
    .recharts-responsive-container,
    .recharts-responsive-container *,
    svg, svg * {
      outline: none !important;
      border: none !important;
      box-shadow: none !important;
      -webkit-tap-highlight-color: transparent !important;
    }
    .recharts-wrapper:focus,
    .recharts-surface:focus,
    .recharts-responsive-container:focus {
      outline: none !important;
      border: none !important;
    }
  `}</style>
);

const priorityColors = {
  critical: "#ef4444",
  high: "#f59e0b",
  medium: "#3b82f6",
  low: "#10b981",
};

const StatCard = ({ item, index = 0 }) => {
  const Icon = item.icon;
  return (
    <div
      className='report-card report-fade-up bg-white dark:bg-[#0F172A] rounded-3xl border border-[#E2E8F0] dark:border-white/10 shadow-sm p-5 2xl:p-6 hover:shadow-lg dark:hover:shadow-[0_12px_35px_rgba(0,0,0,0.25)]'
      style={{ animationDelay: `${index * 70}ms` }}
    >
      <div className='flex items-start gap-3 min-w-0'>
        <div className={`w-10 h-10 shrink-0 rounded-2xl ${item.iconBg} flex items-center justify-center transition-transform duration-300 hover:scale-110`}>
          <Icon className={`w-5 h-5 ${item.iconColor}`} />
        </div>
        <div className='min-w-0 flex-1'>
          <h3 className='text-2xl font-bold text-[#0F172A] dark:text-white truncate'>{item.value}</h3>
          <p className='text-sm text-[#64748B] dark:text-[#94A3B8] mt-1 truncate'>{item.title}</p>
          <p className='text-xs text-[#94A3B8] dark:text-[#64748B] truncate'>{item.sub}</p>
        </div>
      </div>
    </div>
  );
};

export default function ReportsAnalyticsDashboard() {
  const [range, setRange] = useState("30d");
  const [showCalendar, setShowCalendar] = useState(false);
  useEffect(() => {
    if (!showCalendar) return;

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setShowCalendar(false);
      }
    };

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [showCalendar]);
  const [date, setDate] = useState("");
  const [calendarMonth, setCalendarMonth] = useState(() => {
    if (date) {
      const d = new Date(`${date}T00:00:00`);
      if (!Number.isNaN(d.getTime())) return d.getMonth();
    }

    return new Date().getMonth();
  });

  const [calendarYear, setCalendarYear] = useState(() => {
    if (date) {
      const d = new Date(`${date}T00:00:00`);
      if (!Number.isNaN(d.getTime())) return d.getFullYear();
    }

    return new Date().getFullYear();
  });
  const openCalendar = () => {
    if (date) {
      const selected = new Date(`${date}T00:00:00`);

      if (!Number.isNaN(selected.getTime())) {
        setCalendarMonth(selected.getMonth());
        setCalendarYear(selected.getFullYear());
      }
    }

    setShowCalendar((prev) => !prev);
  };
  const handlePreviousMonth = () => {
    if (calendarMonth === 0) {
      setCalendarMonth(11);
      setCalendarYear((prev) => prev - 1);
    } else {
      setCalendarMonth((prev) => prev - 1);
    }
  };
  const handleNextMonth = () => {
    if (calendarMonth === 11) {
      setCalendarMonth(0);
      setCalendarYear((prev) => prev + 1);
    } else {
      setCalendarMonth((prev) => prev + 1);
    }
  };
  const handleDaySelect = (day) => {
    const selectedDate =
      `${calendarYear}-${String(calendarMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

    setDate(selectedDate);
    setShowCalendar(false);
  };
  const [initialLoading, setInitialLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [exporting, setExporting] = useState(false);

  // State for API data
  const [stats, setStats] = useState([]);
  const [trendData, setTrendData] = useState([]);
  const [pieData, setPieData] = useState([]);
  const [priorityData, setPriorityData] = useState([]);
  const [workloadData, setWorkloadData] = useState([]);
  const [radarData, setRadarData] = useState([]);
  const [tickets, setTickets] = useState([]);

  // State for user export data
  const [userExportData, setUserExportData] = useState(null);

  const dashboardRef = useRef(null);

  useEffect(() => {
    fetchAllData(initialLoading);
  }, [range, date]);

  const getDaysFromRange = () => {
    switch (range) {
      case "7d": return 7;
      case "30d": return 30;
      case "90d": return 90;
      default: return 30;
    }
  };

  const fetchAllData = async (isFirstLoad = false) => {
    if (isFirstLoad) {
      setInitialLoading(true);
    } else {
      setIsRefreshing(true);
    }
    setError(null);

    const days = getDaysFromRange();
    const trendUrl = date
      ? `/reports/trend?selected_date=${date}`
      : `/reports/trend-range?days=${days}`;

    const exportUrl = date
      ? `/reports/user-tickets-export?selected_date=${date}`
      : `/reports/user-tickets-export?days=${days}`;
    try {
      const [
        mySummaryRes,
        statsRes,
        trendRes,
        statusRes,
        priorityRes,
        workloadRes,
        radarRes,
        ticketsRes,
        userExportRes,
      ] = await Promise.all([
        api.get("/reports/my-summary"),
        api.get(`/reports/stats?days=${days}`),
        api.get(trendUrl),
        api.get("/reports/status-breakdown"),
        api.get("/reports/priority-breakdown"),
        api.get("/reports/team-workload"),
        api.get("/reports/completion-by-priority"),
        api.get("/reports/active-tickets"),
        api.get(exportUrl),
      ]);

      // Update stats
      const statsData = [
        {
          icon: Ticket,
          value: mySummaryRes.data.tickets_created.toString(),
          title: 'My Created Tickets',
          sub: `${mySummaryRes.data.pending} pending`,
          iconBg: 'bg-cyan-100',
          iconColor: 'text-cyan-600'
        },
        {
          icon: Activity,
          value: mySummaryRes.data.tickets_assigned.toString(),
          title: 'Assigned to Me',
          sub: `${mySummaryRes.data.notifications_unread} unread notifications`,
          iconBg: 'bg-violet-100',
          iconColor: 'text-violet-600'
        },
        {
          icon: Ticket,
          value: statsRes.data.total_tickets.toString(),
          title: 'Total Tickets',
          sub: `${statsRes.data.unassigned_tickets || 0} unassigned`,
          iconBg: 'bg-blue-100',
          iconColor: 'text-blue-600'
        },
        {
          icon: CheckCircle2,
          value: `${statsRes.data.resolution_rate}%`,
          title: 'Resolution Rate',
          sub: `${statsRes.data.resolved_tickets} resolved`,
          iconBg: 'bg-green-100',
          iconColor: 'text-green-600'
        },
        {
          icon: Activity,
          value: `${statsRes.data.avg_completion}%`,
          title: 'Avg Completion',
          sub: 'across all tickets',
          iconBg: 'bg-purple-100',
          iconColor: 'text-purple-600'
        },
        {
          icon: AlertCircle,
          value: statsRes.data.critical_issues.toString(),
          title: 'Critical Issues',
          sub: `${statsRes.data.open_tickets} open tickets`,
          iconBg: 'bg-red-100',
          iconColor: 'text-red-500'
        },
        {
          icon: FolderKanban,
          value: statsRes.data.total_projects.toString(),
          title: "Projects",
          sub: "Total Projects",
          iconBg: "bg-indigo-100",
          iconColor: "text-indigo-600"
        },
        {
          icon: Building2,
          value: statsRes.data.total_departments.toString(),
          title: "Departments",
          sub: "Total Departments",
          iconBg: "bg-orange-100",
          iconColor: "text-orange-600"
        }
      ];

      setStats(statsData);
      setTrendData(trendRes.data);
      setPieData(statusRes.data);
      setPriorityData(priorityRes.data);
      setWorkloadData(workloadRes.data);
      setRadarData(radarRes.data);
      setTickets(ticketsRes.data);
      setUserExportData(userExportRes.data);

    } catch (err) {
      console.error("Error fetching reports data:", err);
      setError("Failed to load report data");
    } finally {
      setInitialLoading(false);
      setIsRefreshing(false);
    }
  };

  const handleRangeChange = (value) => {
    setDate("");
    setRange(value);
  };

  const formatSelectedDate = (dateStr) => {
    if (!dateStr) return "Select date";
    const parts = dateStr.split("-");
    if (parts.length !== 3) return dateStr;
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const localDate = new Date(year, month, day);
    return localDate.toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
    });
  };

  // Excel/CSV Export Function
  const exportToExcel = () => {
    setExporting(true);

    try {
      let csvContent = [];
      const now = new Date();
      const rangeLabel = {
        "7d": "7-days",
        "30d": "30-days",
        "90d": "90-days",
      }[range] || "custom-date";

      const escapeCsv = (val) => {
        if (val === null || val === undefined) return '""';
        const str = String(val).replace(/"/g, '""');
        return `"${str}"`;
      };

      const formatExportDate = (value) => {
        if (!value) return "";
        const parsedDate = new Date(value);
        if (Number.isNaN(parsedDate.getTime())) return String(value);
        return parsedDate.toLocaleString("en-US", {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        });
      };

      // Header
      csvContent.push('User ID,Full Name,Email,Role,Department,Project,Ticket ID,Issue Title,Description,Priority,Status,Created At,Updated At');

      // Data Rows
      if (userExportData && userExportData.user && userExportData.tickets) {
        const user = userExportData.user;

        if (userExportData.tickets.length > 0) {
          userExportData.tickets.forEach(ticket => {
            csvContent.push([
              escapeCsv(user.id),
              escapeCsv(user.full_name),
              escapeCsv(user.email),
              escapeCsv(user.role),
              escapeCsv(user.department),
              escapeCsv(user.project),
              escapeCsv(ticket.id),
              escapeCsv(ticket.issue_title),
              escapeCsv(ticket.description),
              escapeCsv(ticket.priority),
              escapeCsv(ticket.status),
              escapeCsv(formatExportDate(ticket.created_at)),
              escapeCsv(formatExportDate(ticket.updated_at))
            ].join(','));
          });
        } else {
          csvContent.push([
            escapeCsv(user.id),
            escapeCsv(user.full_name),
            escapeCsv(user.email),
            escapeCsv(user.role),
            escapeCsv(user.department),
            escapeCsv(user.project),
            '""',
            '"No tickets found"',
            '""',
            '""',
            '""',
            '""',
            '""'
          ].join(','));
        }
      } else {
        csvContent.push('No data available for the current user.');
      }

      const csvString = '\uFEFF' + csvContent.join('\n');
      const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `user-tickets-${rangeLabel}-${now.toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

    } catch (err) {
      console.error("Excel Export Error:", err);
      alert("Failed to export data. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  const getBtnClass = (value) => {
    return `px-4 py-2 rounded-xl transition ${range === value && !date
      ? "bg-[#F1F5F9] dark:bg-white/10 shadow text-[#0F172A] dark:text-white font-semibold"
      : "text-[#94A3B8] dark:text-[#64748B] hover:text-[#0F172A] dark:hover:text-white"
      }`;
  };

  if (initialLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#101828] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-500 dark:text-gray-400 font-medium">Loading reports...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#101828] flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-8 h-8 text-red-500" />
          </div>
          <p className="text-red-500 mb-4 font-medium">{error}</p>
          <button
            onClick={() => fetchAllData(true)}
            className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-0 w-full min-w-0 bg-[#F8FAFC] dark:bg-[#101828] px-0 py-0 min-[2560px]:px-12 min-[2560px]:py-10 transition-colors duration-300 overflow-x-hidden">
      <GlobalStyles />
      <div ref={dashboardRef} className="report-dashboard">

        {/* Header */}
        <div className='report-fade-in flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6 xl:mb-8 min-w-0'>
          <div>
            <div className='flex items-center gap-4 mb-2'>
              <div className='w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-600 to-fuchsia-500 flex items-center justify-center shadow-lg'>
                <BarChart2 className='w-5 h-5 text-white' />
              </div>
              <h1 className='text-2xl font-bold text-[#0F172A] dark:text-white'>Reports & Analytics</h1>
              {isRefreshing && (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-indigo-600 ml-2"></div>
              )}
            </div>
            <p className='text-[#64748B] dark:text-[#94A3B8] text-[16px]'>Comprehensive analytics across tickets, team performance, and product health</p>
          </div>

          {/* Controls & Export Excel Button */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 no-export w-full lg:w-auto">
            <div className="flex w-full sm:w-auto bg-white dark:bg-[#0F172A] text-sm rounded-2xl border border-[#E2E8F0] dark:border-white/10 p-1">
              <button onClick={() => handleRangeChange("7d")} className={getBtnClass("7d")}>7d</button>
              <button onClick={() => handleRangeChange("30d")} className={getBtnClass("30d")}>30d</button>
              <button onClick={() => handleRangeChange("90d")} className={getBtnClass("90d")}>90d</button>
            </div>

            <button
              onClick={exportToExcel}
              disabled={exporting}
              className="flex w-full sm:w-auto items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-2xl border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98] border-[#E2E8F0] dark:border-white/10 bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-white hover:bg-gray-50 dark:hover:bg-slate-800 disabled:opacity-50"
            >
              {exporting ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                  Exporting...
                </>
              ) : (
                <>
                  <Download className="w-4 h-4 text-emerald-500" /> Export Excel
                </>
              )}
            </button>
          </div>
        </div>

        {/* STATS CARDS */}
        <div className='grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4 2xl:grid-cols-6 xl:gap-6 2xl:gap-7 mb-5 xl:mb-6 2xl:mb-8'>
          {stats.map((s, i) => <StatCard key={i} item={s} index={i} />)}
        </div>

        {/* TREND CHART */}
        <div className='grid grid-cols-1 xl:grid-cols-3 gap-4 sm:gap-6 2xl:gap-8 mb-5 xl:mb-6 2xl:mb-8 min-w-0'>
          <div className='xl:col-span-2 bg-white dark:bg-[#0F172A] rounded-3xl border border-[#E2E8F0] dark:border-white/10 shadow-sm p-4 sm:p-5 xl:p-6 2xl:p-7 report-card report-fade-up hover:shadow-lg dark:hover:shadow-[0_12px_35px_rgba(0,0,0,0.22)]'>
            <div className='flex justify-between items-start mb-6'>
              <div>
                <h3 className='text-lg font-bold text-[#0F172A] dark:text-white'>
                  {date
                    ? `Ticket Activity (${formatSelectedDate(date)})`
                    : `Ticket Activity (${range})`}
                </h3>
                <p className='text-sm text-[#94A3B8] dark:text-[#64748B]'>
                  New tickets submitted over time
                </p>
              </div>

              {/* Date Selector */}
              <div className="relative no-export flex items-center gap-2">
                <button
                  type="button"
                  onClick={openCalendar}
                  aria-haspopup="dialog"
                  aria-expanded={showCalendar}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-white/10 bg-white dark:bg-[#0F172A] hover:bg-gray-50 dark:hover:bg-slate-800 transition focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                >
                  <Calendar className="w-4 h-4 text-[#94A3B8] dark:text-[#64748B]" />

                  <span className="text-sm font-medium text-[#475569] dark:text-[#CBD5E1]">
                    {formatSelectedDate(date)}
                  </span>
                </button>

                {date && (
                  <button
                    onClick={() => setDate("")}
                    className="p-1.5 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition"
                    title="Clear selected date"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}

                {showCalendar && (
                  <div className="absolute right-0 top-full z-50 mt-2 w-[calc(100vw-2rem)] max-w-[300px] rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-lg sm:w-[300px]">

                    {/* Month / Year Header */}
                    <div className="flex items-center justify-between mb-4">

                      <button
                        type="button"
                        onClick={handlePreviousMonth}
                        className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100"
                      >
                        ↑
                      </button>

                      <div className="flex items-center gap-2">

                        <select
                          value={calendarMonth}
                          onChange={(e) => setCalendarMonth(Number(e.target.value))}
                          className="rounded-lg border px-2 py-1 text-sm"
                        >
                          {[
                            "January",
                            "February",
                            "March",
                            "April",
                            "May",
                            "June",
                            "July",
                            "August",
                            "September",
                            "October",
                            "November",
                            "December",
                          ].map((month, index) => (
                            <option key={month} value={index}>
                              {month}
                            </option>
                          ))}
                        </select>

                        <select
                          value={calendarYear}
                          onChange={(e) => setCalendarYear(Number(e.target.value))}
                          className="rounded-lg border px-2 py-1 text-sm"
                        >
                          {Array.from(
                            { length: 21 },
                            (_, index) => new Date().getFullYear() - 10 + index
                          ).map((year) => (
                            <option key={year} value={year}>
                              {year}
                            </option>
                          ))}
                        </select>

                      </div>

                      <button
                        type="button"
                        onClick={handleNextMonth}
                        className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100"
                      >
                        ↓
                      </button>

                    </div>

                    {/* Week Days */}
                    <div className="grid grid-cols-7 gap-1 mb-2">
                      {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day) => (
                        <div
                          key={day}
                          className="text-center text-xs font-semibold text-gray-500 py-1"
                        >
                          {day}
                        </div>
                      ))}
                    </div>

                    {/* Calendar Days */}
                    <div className="grid grid-cols-7 gap-1">

                      {Array.from({
                        length: new Date(calendarYear, calendarMonth, 1).getDay(),
                      }).map((_, index) => (
                        <div key={`empty-${index}`} />
                      ))}

                      {Array.from(
                        {
                          length: new Date(
                            calendarYear,
                            calendarMonth + 1,
                            0
                          ).getDate(),
                        },
                        (_, index) => index + 1
                      ).map((day) => {

                        const selectedDate =
                          `${calendarYear}-${String(calendarMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

                        const isSelected = date === selectedDate;


                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() => handleDaySelect(day)}
                            className={`h-9 rounded-lg text-sm ${isSelected
                              ? "bg-blue-600 text-white"
                              : "hover:bg-gray-100 text-gray-700"
                              }`}
                          >
                            {day}
                          </button>
                        );
                      })}

                    </div>
                    {/* Cancel Button */}
                    <div className="flex justify-end mt-4 pt-3 border-t border-gray-200">
                      <button
                        type="button"
                        onClick={() => setShowCalendar(false)}
                        className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-100 transition"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div className="report-chart h-[240px] sm:h-[280px] xl:h-[320px] 2xl:h-[360px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={trendData}
                  margin={{ top: 10, right: 10, left: -25, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="4 4"
                    vertical={true}
                    horizontal={true}
                    stroke="#E2E8F0"
                  />
                  <XAxis
                    dataKey="day"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#737373", fontSize: 10 }}
                    interval="preserveStartEnd"
                    minTickGap={20}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#737373", fontSize: 14 }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "14px",
                      border: "none",
                      outline: "none",
                      backgroundColor: "#ffffff",
                      boxShadow: "0 10px 30px rgba(0,0,0,0.08)"
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="#10B981"
                    fill="#10B981"
                    fillOpacity={0.12}
                    strokeWidth={3}
                    dot={false}
                    activeDot={{
                      r: 6,
                      fill: "#10B981",
                      stroke: "none",
                      strokeWidth: 0
                    }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* PIE CHART - Status Breakdown */}
          <div className='bg-white dark:bg-[#0F172A] rounded-3xl border border-[#E2E8F0] dark:border-white/10 shadow-sm p-4 sm:p-5 xl:p-6 2xl:p-7 report-card report-fade-up hover:shadow-lg dark:hover:shadow-[0_12px_35px_rgba(0,0,0,0.22)]'>
            <h3 className='text-xl font-bold text-[#0F172A] dark:text-white'>Status Breakdown</h3>
            <p className='text-[#94A3B8] dark:text-[#64748B] text-sm mb-5'>Current distribution</p>
            <div className="w-full">
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie data={pieData} dataKey="value" innerRadius={60} outerRadius={85} paddingAngle={4} cornerRadius={8}>
                    {pieData.map((item, idx) => (
                      <Cell key={idx} fill={item.color || (idx === 0 ? "#f59e0b" : idx === 1 ? "#3b82f6" : "#10b981")} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => [`${value} tickets`, "Ticket Count"]}
                    labelFormatter={(label) => `Status: ${label}`}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E2E8F0",
                      backgroundColor: "#fff",
                      boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className='space-y-4'>
              {pieData.map((item, idx) => (
                <div key={idx} className='flex items-center gap-3'>
                  <div className='w-3 h-3 rounded-full' style={{ background: item.color || (idx === 0 ? "#f59e0b" : idx === 1 ? "#3b82f6" : "#10b981") }} />
                  <span className='w-24 shrink-0 text-sm text-[#64748B] dark:text-[#94A3B8]'>{item.name === "InProgress" ? "In Progress" : item.name}</span>
                  <div className='min-w-0 flex-1 bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden'>
                    <div className='h-2 rounded-full' style={{ background: item.color || (idx === 0 ? "#f59e0b" : idx === 1 ? "#3b82f6" : "#10b981"), width: `${(item.value / pieData.reduce((sum, d) => sum + d.value, 0)) * 100}%` }} />
                  </div>
                  <span className="w-24 shrink-0 text-right font-semibold text-[#0F172A] dark:text-white">
                    {item.value}
                    <span className="ml-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
                      (
                      {(
                        (item.value /
                          pieData.reduce((sum, d) => sum + Number(d.value || 0), 0)) *
                        100
                      ).toFixed(1)}
                      %)
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* PRIORITY & WORKLOAD */}
        <div className='grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6 2xl:gap-8 mb-5 xl:mb-6 2xl:mb-8 min-w-0'>

          {/* PRIORITY CHART */}
          <div className='flex flex-col h-full bg-white dark:bg-[#0F172A] rounded-3xl border border-[#E2E8F0] dark:border-white/10 shadow-sm transition-all p-4 sm:p-5 xl:p-6 2xl:p-7 report-card report-fade-up hover:shadow-lg dark:hover:shadow-[0_12px_35px_rgba(0,0,0,0.22)]'>
            <h3 className='text-2xl font-bold text-[#0F172A] dark:text-white'>Tickets by Priority</h3>
            <p className='text-[#94A3B8] dark:text-[#64748B] text-base mb-8'>Total ticket count per priority level</p>
            <div className="report-chart h-[300px] w-full min-w-0">
              <ResponsiveContainer width="100%" height={300} minWidth={0} minHeight={250}>

                <BarChart
                  data={priorityData}
                  layout="vertical"
                  margin={{ top: 10, right: 30, left: 20, bottom: 10 }}
                  barCategoryGap="25%"
                  barGap={0}
                >

                  <CartesianGrid
                    vertical={false}
                    strokeDasharray="3 3"
                  />
                  <Tooltip
                    formatter={(value) => [`${value} tickets`, "Ticket Count"]}
                    labelFormatter={(label) => `Priority: ${label}`}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E2E8F0",
                      backgroundColor: "#fff",
                      boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
                    }}
                  />

                  <XAxis
                    type="number"
                    axisLine={false}
                    tickLine={false}
                    tick={{
                      fill: "#64748B",
                      fontSize: 13,
                    }}
                  />

                  <YAxis
                    dataKey="name"
                    type="category"
                    axisLine={false}
                    tickLine={false}
                    width={100}
                    tickMargin={10}
                    interval={0}
                    tick={{
                      fill: "#64748B",
                      fontSize: 13,
                      fontWeight: 500,
                      textAnchor: "start",
                      dx: -65,
                    }}
                  />

                  <Bar
                    dataKey="value"
                    radius={[0, 8, 8, 0]}
                    barSize={24}
                  >
                    <LabelList
                      dataKey="value"
                      position="right"
                      fill="#475569"
                      fontSize={13}
                      fontWeight={600}
                    />

                    {priorityData.map((item, index) => {
                      const priority = String(item.name || "").trim().toLowerCase();

                      return (
                        <Cell
                          key={`${priority}-${index}`}
                          fill={priorityColors[priority] || "#64748B"}
                        />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* WORKLOAD CHART */}
          <div className='flex flex-col h-full bg-white dark:bg-[#0F172A] rounded-3xl border border-[#E2E8F0] dark:border-white/10 shadow-sm transition-all p-4 sm:p-5 xl:p-6 2xl:p-7 report-card report-fade-up hover:shadow-lg dark:hover:shadow-[0_12px_35px_rgba(0,0,0,0.22)]'>
            <h3 className='text-2xl font-bold text-[#0F172A] dark:text-white'>Team Workload</h3>
            <p className='text-[#94A3B8] dark:text-[#64748B] text-base mb-8'>Assigned vs resolved tickets per user</p>
            <div className="flex-1 report-chart min-h-[250px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={workloadData}
                  margin={{ top: 10, right: 20, left: 0, bottom: 10 }}
                  barCategoryGap="24%"
                >
                  <CartesianGrid strokeDasharray="4 4" stroke="#E2E8F0" vertical={true} />
                <XAxis
  dataKey='name'
  axisLine={false}
  tickLine={false}
  interval="preserveStartEnd"
  minTickGap={24}
  tick={{ fill: '#64748B', fontSize: 11, fontWeight: 500 }}
  height={50}
/>
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 14 }} domain={[0, 'auto']} />
                  <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#fff' }} />
                  <Bar dataKey='assigned' fill='#3B82F6' radius={[8, 8, 0, 0]} barSize={28} />
                  <Bar dataKey='resolved' fill='#10B981' radius={[8, 8, 0, 0]} barSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className='flex flex-wrap justify-center gap-5 sm:gap-10 mt-5 xl:mt-6 text-sm sm:text-base no-export'>
              <div className='flex items-center gap-3'>
                <div className='w-4 h-4 bg-blue-500 rounded-sm'></div>
                <span className='text-[#3B82F6] font-medium'>Assigned</span>
              </div>
              <div className='flex items-center gap-3'>
                <div className='w-4 h-4 bg-green-500 rounded-sm'></div>
                <span className='text-[#10B981] font-medium'>Resolved</span>
              </div>
            </div>
          </div>
        </div>

        {/* RADAR & ACTIVE TICKETS */}
        <div className='grid grid-cols-1 xl:grid-cols-3 gap-4 sm:gap-6 2xl:gap-8 min-w-0'>
          <div className="bg-white dark:bg-[#0F172A] rounded-3xl border border-[#E2E8F0] dark:border-white/10 shadow-sm transition-all p-4 sm:p-5 xl:p-6 2xl:p-7 report-card report-fade-up hover:shadow-lg dark:hover:shadow-[0_12px_35px_rgba(0,0,0,0.22)]">

            <h3 className="text-xl font-bold text-[#0F172A] dark:text-white">
              Completion by Priority
            </h3>

            <p className="text-[#94A3B8] dark:text-[#64748B] text-sm mb-6">
              Average % complete per priority
            </p>

            <div className="report-chart h-[250px] sm:h-[280px] xl:h-[300px] 2xl:h-[340px] min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart
                  data={radarData}
                  cx="50%"
                  cy="50%"
                  outerRadius="70%"
                >
                  {/* Grid */}
                  <PolarGrid />

                  {/* Priority labels */}
                  <PolarAngleAxis
                    dataKey="subject"
                    tick={{
                      fill: "#94A3B8",
                      fontSize: 13,
                      fontWeight: 500,
                    }}
                  />
                  <Tooltip
                    formatter={(value) => [`${value}%`, "Completion"]}
                    labelFormatter={(label) => `Priority: ${label}`}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E2E8F0",
                      backgroundColor: "#fff",
                      boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
                    }}
                  />
                  {/* 0 - 100 scale */}
                  <PolarRadiusAxis
                    angle={0}
                    domain={[0, 100]}
                    tick={{
                      fill: "#94A3B8",
                      fontSize: 11,
                    }}
                    tickCount={5}
                  />

                  {/* Radar */}
                  <Radar
                    name="Completion"
                    dataKey="A"
                    stroke="#8B5CF6"
                    fill="#8B5CF6"
                    fillOpacity={0.2}
                    strokeWidth={2}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* MOST ACTIVE TICKETS */}
          <div className='xl:col-span-2 bg-white dark:bg-[#0F172A] rounded-3xl border border-[#E2E8F0] dark:border-white/10 shadow-sm transition-all p-4 sm:p-5 xl:p-6 2xl:p-7 report-card report-fade-up hover:shadow-lg dark:hover:shadow-[0_12px_35px_rgba(0,0,0,0.22)]'>
            <h3 className='text-xl font-bold text-[#0F172A] dark:text-white'>Most Active Tickets</h3>
            <p className='text-[#94A3B8] dark:text-[#64748B] text-sm mb-5'>Top tickets by comment count</p>
            <div className='space-y-5'>
              {tickets.map((t, i) => (
                <div key={i} className='flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#E2E8F0] dark:border-white/10 pb-4 last:border-0 report-fade-up'>
                  <div className='flex gap-3 sm:gap-5 min-w-0 flex-1'>
                    <span className='font-semibold text-[#94A3B8] dark:text-[#64748B]'>{i + 1}</span>
                    <div className="min-w-0">
                      <p className='font-semibold text-[#0F172A] dark:text-white truncate'>{t.title}</p>
                      <div className='flex items-center gap-2 mt-1'>
                        <span className='text-xs text-[#94A3B8] dark:text-[#64748B]'>{t.app}</span>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${String(t.tag || "").trim().toLowerCase() === "low"
                            ? "bg-green-100 text-green-600 dark:bg-green-500/10 dark:text-green-400"
                            : t.tagColor
                            }`}
                        >
                          {String(t.tag || "").trim().charAt(0).toUpperCase() +
                            String(t.tag || "").trim().slice(1).toLowerCase()}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className='flex items-center justify-between sm:justify-end gap-4 sm:gap-8 w-full sm:w-auto shrink-0'>
                    <div className='w-[80px] text-center shrink-0'>
                      <p className='font-semibold text-blue-600 dark:text-blue-400'>{t.comments}</p>
                      <p className='text-xs text-[#94A3B8] dark:text-[#64748B]'>comments</p>
                    </div>

                    <div className='w-[80px] text-center shrink-0'>
                      <p className='font-semibold text-[#0F172A] dark:text-white'>{t.complete}</p>
                      <p className='text-xs text-[#94A3B8] dark:text-[#64748B]'>complete</p>
                    </div>

                    <div className='w-[110px] flex justify-center shrink-0'>
                      <span
                        className={`inline-flex items-center justify-center min-w-[100px] px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap text-center ${t.statusColor}`}
                      >
                        {t.status}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Report Footer */}
        <p className='text-center text-[#94A3B8] dark:text-[#64748B] text-sm mt-8 pb-4'>
          Report generated on {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}. Data refreshes in real time.
        </p>

      </div>
    </div>
  );
}
