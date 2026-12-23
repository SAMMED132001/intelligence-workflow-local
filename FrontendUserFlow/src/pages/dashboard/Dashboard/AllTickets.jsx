import { useNavigate } from "react-router-dom";
import { motion, animate } from "framer-motion";
import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import api from "../../../utils/axiosConfig";

export default function AllTickets() {
  const navigate = useNavigate();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState({
    total: 0,
    open: 0,
    inProgress: 0,
    resolved: 0
  });

  function AnimatedNumber({ value }) {
    return <span>{Math.round(value)}%</span>;
  }

  useEffect(() => {
    fetchAllTickets();
  }, []);

  const fetchAllTickets = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get("/tickets/");
      const allTickets = response.data || [];
      
      // Format tickets
      const formattedTickets = allTickets.map(ticket => ({
        id: ticket.id,
        title: ticket.issue_title || "Untitled Ticket",
        product: [ticket.department, ticket.team_name || ticket.project].filter(Boolean).join(" \u2022 ") || ticket.product || "General",
        date: ticket.created_at ? new Date(ticket.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : "Unknown",
        progress: calculateProgress(ticket),
        priority: ticket.priority ? ticket.priority.toUpperCase() : "MEDIUM",
        status: ticket.status || "Open"
      }));
      
      // Calculate stats
      const total = allTickets.length;
      const open = allTickets.filter(t => t.status === "Open" || t.status === "Pending").length;
      const inProgress = allTickets.filter(t => t.status === "InProgress").length;
      const resolved = allTickets.filter(t => t.status === "Completed" || t.status === "Resolved").length;
      
      setStats({ total, open, inProgress, resolved });
      setTickets(formattedTickets);
      
    } catch (err) {
      console.error("Error fetching tickets:", err);
      setError("Failed to load tickets");
      
      // Fallback data
      setTickets([
        { id: 1, title: "Sync issues with large files", product: "CloudSync Pro", date: "Feb 1, 2026", progress: 55, priority: "HIGH", status: "Open" },
        { id: 2, title: "Dashboard not loading", product: "DataViz Analytics", date: "Jan 30, 2026", progress: 75, priority: "CRITICAL", status: "In Progress" },
        { id: 3, title: "SMS verification not working", product: "SecureAuth", date: "Jan 28, 2026", progress: 100, priority: "HIGH", status: "Resolved" },
        { id: 4, title: "Feature request: Dark mode", product: "TeamChat Enterprise", date: "Jan 29, 2026", progress: 55, priority: "LOW", status: "Open" },
        { id: 5, title: "Cannot assign tasks to team members", product: "ProjectHub", date: "Jan 31, 2026", progress: 75, priority: "MEDIUM", status: "In Progress" },
      ]);
    } finally {
      setLoading(false);
    }
  };
  
  const calculateProgress = (ticket) => {
    if (!ticket) return 0;
    if (typeof ticket.progress === "number" && !isNaN(ticket.progress)) {
      return Math.min(100, Math.max(0, Math.round(ticket.progress)));
    }
    if (typeof ticket.progress === "string" && !isNaN(parseFloat(ticket.progress))) {
      return Math.min(100, Math.max(0, Math.round(parseFloat(ticket.progress))));
    }
    const status = String(ticket?.status || "").trim().toLowerCase().replace(/[\s_-]+/g, "");
    if (["completed", "resolved", "done", "closed"].includes(status)) return 100;
    if (["inprogress", "in_progress", "progress"].includes(status)) return 75;
    if (["active", "pending", "open", "new", "waiting"].includes(status)) return 0;
    return 0;
  };
  
  const getPriorityBadgeStyle = (priority) => {
    const styles = {
      "CRITICAL": "bg-red-100 text-red-600 dark:bg-red-500/10 dark:text-red-300",
      "HIGH": "bg-yellow-100 text-yellow-600 dark:bg-yellow-500/10 dark:text-yellow-300",
      "MEDIUM": "bg-blue-100 text-blue-600 dark:bg-blue-500/10 dark:text-blue-300",
      "LOW": "bg-green-100 text-green-600 dark:bg-green-500/10 dark:text-green-300"
    };
    return styles[priority] || "bg-gray-100 text-gray-600 dark:bg-gray-500/10 dark:text-gray-300";
  };
  
  const getPriorityDotColor = (priority) => {
    const colors = {
      "CRITICAL": "bg-red-600",
      "HIGH": "bg-yellow-600",
      "MEDIUM": "bg-blue-600",
      "LOW": "bg-green-600"
    };
    return colors[priority] || "bg-gray-600";
  };
  
  const getStatusBadgeStyle = (status) => {
    const styles = {
      "Open": "bg-blue-100 text-blue-600 dark:bg-blue-500/10 dark:text-blue-300",
      "Pending": "bg-blue-100 text-blue-600 dark:bg-blue-500/10 dark:text-blue-300",
      "In Progress": "bg-yellow-100 text-yellow-600 dark:bg-yellow-500/10 dark:text-yellow-300",
      "Resolved": "bg-green-100 text-green-600 dark:bg-green-500/10 dark:text-green-300",
      "Completed": "bg-green-100 text-green-600 dark:bg-green-500/10 dark:text-green-300"
    };
    return styles[status] || "bg-gray-100 text-gray-600 dark:bg-gray-500/10 dark:text-gray-300";
  };

  if (loading) {
    return (
      <div className="w-full flex justify-center items-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-500 dark:text-gray-400">Loading tickets...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full px-4 sm:px-5 lg:px-6 xl:px-8 pb-8 transition-colors duration-300">

      {/* BACK BUTTON */}
      <div className="mb-5">
        <button
          onClick={() => navigate(-1)}
          className="w-[44px] h-[44px] flex items-center justify-center rounded-full text-blue-600 dark:text-blue-400 hover:bg-gray-100 dark:hover:bg-slate-800 transition"
        >
          <svg
            width="28"
            height="24"
            viewBox="0 0 34 30"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M31.25 12.5026H6.54167L14.1042 3.41928C14.4578 2.99382 14.6279 2.44532 14.5771 1.89443C14.5263 1.34355 14.2588 0.835397 13.8333 0.481775C13.4079 0.128153 12.8594 -0.0419755 12.3085 0.00881563C11.7576 0.0596067 11.2495 0.327158 10.8958 0.752609L0.479167 13.2526C0.407658 13.3511 0.344918 13.4557 0.291666 13.5651C0.291666 13.6693 0.291667 13.7318 0.145834 13.8359C0.0514034 14.0748 0.00196067 14.3291 0 14.5859C0.00196067 14.8428 0.0514034 15.0971 0.145834 15.3359C0.145834 15.4401 0.145833 15.5026 0.291666 15.6068C0.344918 15.7162 0.407658 15.8208 0.479167 15.9193L10.8958 28.4193C11.0917 28.6544 11.337 28.8436 11.6143 28.9732C11.8915 29.1028 12.1939 29.1698 12.5 29.1693C12.9868 29.1702 13.4585 29.0007 13.8333 28.6901C14.0443 28.5152 14.2187 28.3004 14.3465 28.058C14.4743 27.8156 14.553 27.5504 14.5782 27.2775C14.6034 27.0047 14.5744 26.7295 14.4931 26.4679C14.4118 26.2062 14.2796 25.9631 14.1042 25.7526L6.54167 16.6693H31.25C31.8025 16.6693 32.3324 16.4498 32.7231 16.0591C33.1138 15.6684 33.3333 15.1385 33.3333 14.5859C33.3333 14.0334 33.1138 13.5035 32.7231 13.1128C32.3324 12.7221 31.8025 12.5026 31.25 12.5026Z"
              fill="currentColor"
            />
          </svg>
        </button>
      </div>

      {/* TITLE & STATS */}
      <div className="mb-6">
        <h1 className="text-[22px] font-semibold text-gray-900 dark:text-white">
          All Tickets
        </h1>
        <p className="text-[13px] text-gray-500 dark:text-slate-400 mt-1">
          Here you can find all the tickets in the system
        </p>
        
        {/* Stats Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-5">
          <div className="bg-blue-50 dark:bg-blue-900/20 min-h-[78px] px-4 py-3 rounded-xl flex flex-col justify-center">
            <span className="text-sm text-gray-500 dark:text-gray-400">Total</span>
            <p className="text-xl font-bold text-blue-600 dark:text-blue-400">{stats.total}</p>
          </div>
          <div className="bg-yellow-50 dark:bg-yellow-900/20 min-h-[78px] px-4 py-3 rounded-xl flex flex-col justify-center">
            <span className="text-sm text-gray-500 dark:text-gray-400">Open</span>
            <p className="text-xl font-bold text-yellow-600 dark:text-yellow-400">{stats.open}</p>
          </div>
          <div className="bg-purple-50 dark:bg-purple-900/20 min-h-[78px] px-4 py-3 rounded-xl flex flex-col justify-center">
            <span className="text-sm text-gray-500 dark:text-gray-400">In Progress</span>
            <p className="text-xl font-bold text-purple-600 dark:text-purple-400">{stats.inProgress}</p>
          </div>
          <div className="bg-green-50 dark:bg-green-900/20 min-h-[78px] px-4 py-3 rounded-xl flex flex-col justify-center">
            <span className="text-sm text-gray-500 dark:text-gray-400">Resolved</span>
            <p className="text-xl font-bold text-green-600 dark:text-green-400">{stats.resolved}</p>
          </div>
        </div>
      </div>

      {/* LIST */}
      <div className="w-full flex flex-col gap-4 pb-2">
        {error ? (
          <div className="text-center py-8">
            <p className="text-red-500 mb-4">{error}</p>
            <button 
              onClick={fetchAllTickets}
              className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
            >
              Try Again
            </button>
          </div>
        ) : tickets.length === 0 ? (
          <div className="text-center py-8 text-gray-500 dark:text-gray-400">
            No tickets found
          </div>
        ) : (
          tickets.map((item, i) => (
            <div
              key={item.id || i}
             className="w-full min-w-0 bg-white dark:bg-[#101828] border border-gray-200 dark:border-slate-700 rounded-[14px] px-4 sm:px-5 py-4 sm:py-5 flex flex-col gap-4 sm:gap-5 transition-all duration-300 hover:shadow-md dark:hover:shadow-slate-800"
              >
              {/* TOP */}
              <div className="w-full flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                <div>
                  <h3 className="text-[15px] font-semibold text-gray-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="text-[13px] text-gray-500 dark:text-slate-400 mt-1">
                    {item.product}
                  </p>
                </div>

                {/* BADGES */}
                <div className="flex items-center justify-start sm:justify-end gap-2 flex-wrap shrink-0">
                  {/* PRIORITY */}
                  <span
  className={`inline-flex items-center justify-center gap-2 min-h-[26px] px-3 py-1 text-[11px] rounded-full font-medium ${getPriorityBadgeStyle(item.priority)}`}
>
                    <span className={`w-[6px] h-[6px] rounded-full ${getPriorityDotColor(item.priority)}`} />
                    {item.priority}
                  </span>

                  {/* STATUS */}
                  <span
  className={`inline-flex items-center justify-center min-h-[26px] px-3 py-1 text-[11px] rounded-full font-medium ${getStatusBadgeStyle(item.status)}`}
>
    {item.status}
                  </span>
                </div>
              </div>

              {/* BOTTOM */}
              <div className="w-full flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                {/* DATE */}
                <div className="flex items-center gap-2 text-[12px] text-gray-500 dark:text-slate-400 shrink-0">
                  <Clock size={14} className="opacity-70" />
                  <span>{item.date}</span>
                </div>

                {/* PROGRESS */}
                <div className="flex-1 min-w-[100px]">
                  <div className="w-full flex items-center gap-2">
                    <div className="flex-1 min-w-0 h-[7px] bg-gray-200 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-600 shadow-[0_0_8px_rgba(99,102,241,0.5)] transition-all duration-300 ease-out"
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                    <span className="text-[12px] font-semibold text-gray-700 dark:text-slate-200 w-[40px] text-right shrink-0">
                      {item.progress}%
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}