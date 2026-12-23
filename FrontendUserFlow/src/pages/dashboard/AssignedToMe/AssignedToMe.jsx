import {
  AlertCircle,
  Clock3,
  Inbox,
  RotateCcw,
  Search,
  UserCheck,
  UserRoundCheck,
  ChevronDown,
  Tag,
  Timer,
  Filter,
  ArrowRight,
  MessageCircle,
  Paperclip,
  Zap,
  CircleDot,
} from "lucide-react";

import { useState, useEffect } from "react";
import api from "../../../utils/axiosConfig";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import {
  DragDropContext,
  Droppable,
  Draggable,
} from "@hello-pangea/dnd";
import TakeTaskPopup from "./TakeTaskPopup";

const TicketCard = ({ task, index = 0, isDragging, navigate }) => (
    <div
      className={`w-full min-h-[265px] rounded-2xl border ${task.borderColor} bg-white dark:bg-[#0F172A] p-4 flex flex-col justify-between shadow-sm dark:shadow-none dark:border-slate-700 transition-all duration-300 hover:shadow-md dark:hover:shadow-none hover:-translate-y-[2px] animate-fadeInUp ${
        isDragging ? "cursor-grabbing" : "cursor-grab"
      }`}
      style={{
        width: "100%",
        minHeight: "265.25px",
        borderRadius: "16px",
        padding: "16px",
        animationDelay: `${Math.min(index * 60, 400)}ms`,
      }}
    >
      {/* TOP */}
      <div>
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-[#94A3B8] dark:text-slate-500 font-semibold">{task.id}</span>
          <div className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors ${task.priorityColor}`}>
            ● {task.priority}
          </div>
        </div>
        <h2 className="mt-4 text-[13px] leading-7 font-bold text-gray-900 dark:text-white">
          {task.title}
        </h2>
        <p className="text-[14px] text-gray-500 dark:text-slate-400 mt-1">{task.company}</p>

        {/* TAGS */}
        <div className="flex flex-wrap gap-2 mt-4">
          {task.tags.map((tag, i) => (
            <div
              key={i}
              className="px-2 py-1 rounded-full bg-gray-100 dark:bg-slate-800 text-gray-500 dark:text-slate-300 text-[11px] flex items-center gap-1 border border-gray-200 dark:border-slate-700"
            >
              <Tag className="w-3 h-3" />
              {tag}
            </div>
          ))}
        </div>

        {/* PROGRESS */}
        <div className="mt-5">
          <div className="flex items-center justify-between">
            <p className="text-[12px] text-[#64748B] dark:text-slate-400">Progress</p>
            <p className="text-[12px] font-semibold text-[#64748B] dark:text-slate-400">{task.progress}%</p>
          </div>
          <div className="w-full h-2 bg-gray-200 dark:bg-slate-800 rounded-full mt-2 overflow-hidden">
            <div
              className={`h-full rounded-full ${task.progressColor} transition-all duration-700 ease-out`}
              style={{ width: `${task.progress}%` }}
            />
          </div>
        </div>
      </div>

      {/* BOTTOM */}
      <div className="mt-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[#94A3B8] dark:text-slate-500 text-[12px]">
            <div className="w-6 h-6 rounded-full border border-[#CBD5E1] dark:border-slate-600" />
            <Timer className="w-3 h-3" />
            {task.time}
          </div>
          <div className="flex items-center gap-3 text-[#94A3B8] dark:text-slate-500 text-[12px]">
            <div className="flex items-center gap-1" title={`${task.comments} comments`}>
              <MessageCircle className="w-3.5 h-3.5" />
              {task.comments}
            </div>
            <div className="flex items-center gap-1" title={`${task.attachmentCount} attachments`}>
              <Paperclip className="w-3.5 h-3.5" />
              {task.attachmentCount}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 mt-5">
          <button
            onClick={() => navigate(`/task/${task.id}`, { state: task })}
            className="flex-1 h-[40px] rounded-xl border border-gray-200 dark:border-slate-700 text-blue-600 dark:text-blue-400 bg-white dark:bg-[#0F172A] font-semibold text-sm transition-colors duration-300 hover:bg-gray-50 dark:hover:bg-white/5 active:scale-95"
          >
            <div className="flex items-center justify-center gap-2">
              View <ArrowRight className="w-4 h-4" />
            </div>
          </button>
        </div>
      </div>
    </div>
  );


export default function AssignedToMe() {
  const navigate = useNavigate();
  const [tasks, setTasks] = useState([]);
  const [activeTab, setActiveTab] = useState("myTasks");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showTakeTaskModal, setShowTakeTaskModal] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);
  const [isSavingStatus, setIsSavingStatus] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const handleReset = () => {
    setIsResetting(true);
    setSearchTerm("");
    setStatusFilter("all");
    fetchMyTasks();
    setTimeout(() => setIsResetting(false), 600);
  };

  useEffect(() => {
    fetchMyTasks();
  }, []);

  const fetchMyTasks = async () => {
    try {
      const res = await api.get("/my-tasks/");
      console.log("TASK RESPONSE:", res.data);

      const formatted = res.data.map((ticket) => ({
        ...ticket,
        priority: String(ticket.priority ?? "").trim().toLowerCase(),
      })).map((ticket) => ({
        id: ticket.ticket_id,
        title: ticket.issue_title,
        priority: ticket.priority,
        status: ticket.status,
        description: ticket.description,
        created_at: ticket.created_at,
        attachments: ticket.attachments || [],
        company: ticket.project || "No project assigned",
        time: "Recently",
        tags: ticket.tag?.split("#").filter(Boolean) || [],
        comments: ticket.comment_count ?? 0,
        attachmentCount: ticket.attachment_count ?? ticket.attachments?.length ?? 0,
        priorityColor:
          ticket.priority === "high"
            ? "bg-orange-50 text-orange-600 border border-orange-200 dark:bg-orange-500/10 dark:text-orange-400 dark:border-orange-800"
            : ticket.priority === "critical"
            ? "bg-red-50 text-red-600 border border-red-200 dark:bg-red-500/10 dark:text-red-400 dark:border-red-800"
            : ticket.priority === "medium"
            ? "bg-blue-50 text-blue-600 border border-blue-200 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-800"
            : "bg-green-50 text-green-600 border border-green-200 dark:bg-green-500/10 dark:text-green-400 dark:border-green-800",
        progress: (() => {
          if (typeof ticket.progress === "number" && !isNaN(ticket.progress)) {
            return Math.min(100, Math.max(0, Math.round(ticket.progress)));
          }
          const s = String(ticket.status || "").trim().toLowerCase().replace(/[\s_-]+/g, "");
          if (["completed", "resolved", "done", "closed"].includes(s)) return 100;
          if (["inprogress", "in_progress", "progress"].includes(s)) return 75;
          return 0;
        })(),
        borderColor:
          ticket.priority === "high"
            ? "border-orange-500"
            : ticket.priority === "critical"
            ? "border-red-500"
            : ticket.priority === "medium"
            ? "border-blue-500"
            : "border-green-500",
        progressColor: (() => {
          const s = String(ticket.status || "").trim().toLowerCase().replace(/[\s_-]+/g, "");
          if (["completed", "resolved", "done", "closed"].includes(s)) return "bg-green-500";
          if (["inprogress", "in_progress", "progress"].includes(s)) return "bg-orange-500";
          return "bg-blue-500";
        })(),
      }));

      setTasks(formatted);
    } catch (err) {
      console.error(err);
    }
  };

  const onDragEnd = async (result) => {
    const { destination, source, draggableId } = result;

    if (!destination) {
      return;
    }

    if (
      isSavingStatus || destination.droppableId === source.droppableId
    ) {
      return;
    }

    let newStatus = "";
    if (destination.droppableId === "Pending") {
      newStatus = "Pending";
    } else if (destination.droppableId === "InProgress") {
      newStatus = "InProgress";
    } else if (destination.droppableId === "Review") {
      newStatus = "Review";
    } else if (destination.droppableId === "Completed") {
      newStatus = "Completed";
    }

    if (!newStatus) {
      console.error("Invalid destination:", destination.droppableId);
      return;
    }

    const previousTask = tasks.find((task) => String(task.id) === draggableId);
    if (!previousTask) return;

    setIsSavingStatus(true);
    const updatedTasks = tasks.map((task) => {
      if (String(task.id) === draggableId) {
        return {
          ...task,
          status: newStatus,
          progress: newStatus === "Completed" ? 100 : newStatus === "InProgress" ? 75 : 0,
          progressColor: newStatus === "Completed" ? "bg-green-500" : newStatus === "InProgress" ? "bg-orange-500" : "bg-blue-500",
        };
      }
      return task;
    });
    setTasks(updatedTasks);

    try {
      await api.put(`/tickets/${draggableId}`, null, {
        params: { status: newStatus },
      });
      await fetchMyTasks();
    } catch (err) {
      console.error("Error updating status:", err);
      setTasks((current) => current.map((task) =>
        String(task.id) === draggableId ? previousTask : task
      ));
      toast.error("Failed to update ticket status. Please try again.");
    } finally {
      setIsSavingStatus(false);
    }
  };

  const myTasks = tasks;
  const allTickets = tasks;
  const searchQuery = searchTerm.trim().toLowerCase();
  const tabTasks = activeTab === "myTasks" ? myTasks : allTickets;
  const statusTargets = {
    Open: ["pending", "open", "active", "new", "waiting"],
    InProgress: ["inprogress", "progress"],
    Review: ["review", "inreview"],
    Completed: ["completed", "resolved", "done", "closed"],
  };
  const isStatusMatch = (statusVal, targets) => targets.includes(String(statusVal || "").trim().toLowerCase().replace(/[\s_-]+/g, ""));
  const displayTasks = tabTasks.filter((task) =>
    (statusFilter === "all" || isStatusMatch(task.status, statusTargets[statusFilter])) &&
    [task.id, task.title, task.description, task.status, task.priority]
      .some((value) => String(value ?? "").toLowerCase().includes(searchQuery))
  );

  const openTasks = displayTasks.filter((task) => isStatusMatch(task.status, statusTargets.Open));
  const progressTasks = displayTasks.filter((task) => isStatusMatch(task.status, statusTargets.InProgress));
  const reviewTasks = displayTasks.filter((task) => isStatusMatch(task.status, statusTargets.Review));
  const resolvedTasks = displayTasks.filter((task) => isStatusMatch(task.status, statusTargets.Completed));
  const criticalTasks = displayTasks.filter((task) => task.priority === "critical");
  const hasTasks = displayTasks.length > 0;

  useEffect(() => {
    const checkDependency = async () => {
      try {
        await import("@hello-pangea/dnd");
      } catch (e) {
        console.error("@hello-pangea/dnd is NOT installed. Run: npm install @hello-pangea/dnd");
      }
    };
    checkDependency();
  }, []);


  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <style>{`
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .animate-fadeInUp {
          animation: fadeInUp 0.45s ease-out both;
        }
        .animate-fadeIn {
          animation: fadeIn 0.5s ease-out both;
        }
        @keyframes spinOnce {
          from { transform: rotate(0deg); }
          to { transform: rotate(-360deg); }
        }
        .animate-spinOnce {
          animation: spinOnce 0.6s ease-in-out;
        }
      `}</style>

       <div className="w-full min-h-0 bg-white dark:bg-[#101828] px-0 py-0 text-black dark:text-white overflow-x-hidden transition-colors duration-300">

        {/* HEADER */}
        <div className="w-full flex items-start justify-between gap-6 flex-wrap animate-fadeIn">
          <div className="flex items-start gap-4">
            <div className="w-[64px] h-[64px] rounded-[22px] bg-gradient-to-br from-[#3B82F6] to-[#4F46E5] flex items-center justify-center shadow-[0_12px_30px_rgba(59,130,246,0.40)] transition-transform duration-300 hover:scale-105">
              <UserRoundCheck className="w-[30px] h-[30px] text-white" />
            </div>
            <div className="flex flex-col justify-center">
              <h1 className="text-[26px] leading-none font-bold text-gray-900 dark:text-white">Assigned to Me</h1>
              <p className="text-[15px] text-gray-500 dark:text-slate-300 font-medium mt-2 leading-none">
                Drag cards between columns to update status.
              </p>
            </div>
          </div>
          <button
            onClick={handleReset}
            className="h-[42px] px-5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-[#101828] flex items-center gap-2 text-gray-900 dark:text-white text-sm font-semibold transition-all duration-200 hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-95"
          >
            <RotateCcw className={`w-4 h-4 ${isResetting ? "animate-spinOnce" : ""}`} />
            Reset
          </button>
        </div>

        {/* STATS CARDS */}
        <div className="w-full mt-8 grid grid-cols-2 md:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-6">
          {/* MY TASKS */}
          <div className="w-full h-[138px] rounded-[24px] border bg-white dark:bg-[#101828] border-gray-200 dark:border-slate-700 px-3 py-4 sm:px-6 sm:py-5 flex flex-col justify-between shadow-sm dark:shadow-none transition-all duration-300 hover:-translate-y-[2px] animate-fadeInUp">
            <div className="h-10 w-10 rounded-[12px] flex items-center justify-center bg-blue-50 dark:bg-blue-500/10 shadow-[0_4px_12px_rgba(59,130,246,0.12)] dark:shadow-none sm:h-[52px] sm:w-[52px]">
              <UserCheck className="h-[22px] w-[22px] text-blue-600 dark:text-blue-400 sm:h-[28px] sm:w-[28px]" />
            </div>
            <div>
              <h2 className="mt-3 text-[24px] font-bold leading-none text-blue-600 dark:text-blue-400 sm:text-[30px]">{displayTasks.length}</h2>
              <p className="mt-2 text-[14px] font-medium text-gray-500 dark:text-slate-300 sm:text-[17px]">My Tasks</p>
            </div>
          </div>

          {/* ACTIVE */}
          <div
            className="w-full h-[138px] rounded-[24px] border bg-white dark:bg-[#101828] border-gray-200 dark:border-slate-700 px-3 py-4 sm:px-6 sm:py-5 flex flex-col justify-between shadow-sm dark:shadow-none transition-all duration-300 hover:-translate-y-[2px] animate-fadeInUp"
            style={{ animationDelay: "60ms" }}
          >
            <div className="h-10 w-10 rounded-[12px] flex items-center justify-center bg-orange-50 dark:bg-orange-500/10 shadow-[0_4px_12px_rgba(59,130,246,0.12)] dark:shadow-none sm:h-[52px] sm:w-[52px]">
              <Clock3 className="h-[22px] w-[22px] text-orange-500 dark:text-orange-400 sm:h-[28px] sm:w-[28px]" />
            </div>
            <div>
              <h2 className="mt-2 text-[24px] font-bold leading-none text-orange-500 dark:text-orange-400 sm:text-[30px]">{progressTasks.length}</h2>
              <p className="mt-2 text-[14px] font-medium text-gray-500 dark:text-slate-300 sm:text-[17px]">Active</p>
            </div>
          </div>

          {/* CRITICAL */}
          <div
            className="w-full h-[138px] rounded-[24px] border bg-white dark:bg-[#101828] border-gray-200 dark:border-slate-700 px-3 py-4 sm:px-6 sm:py-5 flex flex-col justify-between shadow-sm dark:shadow-none transition-all duration-300 hover:-translate-y-[2px] animate-fadeInUp"
            style={{ animationDelay: "120ms" }}
          >
            <div className="h-10 w-10 rounded-[12px] flex items-center justify-center bg-red-50 dark:bg-red-500/10 shadow-[0_4px_12px_rgba(59,130,246,0.12)] dark:shadow-none sm:h-[52px] sm:w-[52px]">
              <AlertCircle className="h-[22px] w-[22px] text-red-500 dark:text-red-400 sm:h-[28px] sm:w-[28px]" />
            </div>
            <div>
              <h2 className="mt-2 text-[24px] font-bold leading-none text-red-500 dark:text-red-400 sm:text-[30px]">{criticalTasks.length}</h2>
              <p className="mt-2 text-[14px] font-medium text-gray-500 dark:text-slate-300 sm:text-[17px]">Critical</p>
            </div>
          </div>

          {/* UNASSIGNED */}
          <div
            className="w-full h-[138px] rounded-[24px] border bg-white dark:bg-[#101828] border-gray-200 dark:border-slate-700 px-3 py-4 sm:px-6 sm:py-5 flex flex-col justify-between shadow-sm dark:shadow-none transition-all duration-300 hover:-translate-y-[2px] animate-fadeInUp"
            style={{ animationDelay: "180ms" }}
          >
            <div className="h-10 w-10 rounded-[12px] flex items-center justify-center bg-slate-100 dark:bg-slate-800 shadow-[0_4px_12px_rgba(59,130,246,0.12)] dark:shadow-none sm:h-[52px] sm:w-[52px]">
              <Inbox className="h-[22px] w-[22px] text-slate-600 dark:text-slate-300 sm:h-[28px] sm:w-[28px]" />
            </div>
            <div>
              <h2 className="mt-2 text-[24px] font-bold leading-none text-slate-700 dark:text-slate-200 sm:text-[30px]">0</h2>
              <p className="mt-2 text-[14px] font-medium text-gray-500 dark:text-slate-300 sm:text-[17px]">Unassigned</p>
            </div>
          </div>
        </div>

        {/* FILTERS */}
        <div className="w-full mt-6 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 w-full">
            <button
              onClick={() => setActiveTab("myTasks")}
              aria-pressed={activeTab === "myTasks"}
              className={`h-[54px] px-7 rounded-[18px] text-[16px] font-semibold transition-all duration-300 active:scale-95 ${
                activeTab === "myTasks"
                  ? "bg-gray-100 dark:bg-white/5 text-gray-900 dark:text-white border border-gray-300 dark:border-slate-500"
                  : "bg-white dark:bg-[#101828] text-gray-500 dark:text-slate-300 border border-gray-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              My Tasks ({myTasks.length})
            </button>
            <button
              onClick={() => setActiveTab("allTickets")}
              aria-pressed={activeTab === "allTickets"}
              className={`h-[54px] px-7 rounded-[18px] text-[16px] font-semibold transition-all duration-300 active:scale-95 ${
                activeTab === "allTickets"
                  ? "bg-gray-100 dark:bg-white/5 text-gray-900 dark:text-white border border-gray-300 dark:border-slate-500"
                  : "bg-white dark:bg-[#101828] text-gray-500 dark:text-slate-300 border border-gray-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              All Tickets ({allTickets.length})
            </button>
            <div className="flex-1 min-w-[150px] h-[42px] rounded-xl bg-white dark:bg-[#101828] border border-gray-200 dark:border-slate-700 flex items-center gap-3 px-4 transition-colors duration-200 focus-within:border-blue-400 dark:focus-within:border-blue-600">
              <Search className="w-4 h-4 text-[#94A3B8] dark:text-slate-500" />
              <input
                type="text"
                placeholder="Search tickets..."
                aria-label="Search tickets"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                className="bg-transparent outline-none text-sm text-gray-900 dark:text-white w-full placeholder:text-[#94A3B8] dark:placeholder:text-slate-500"
              />
            </div>
          </div>
          <div className="relative h-[48px] shrink-0 rounded-2xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-[#101828] flex items-center text-gray-500 dark:text-slate-300">
            <Filter className="absolute left-4 w-5 h-5 pointer-events-none" />
            <select
              aria-label="Filter tickets by status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="h-full w-full appearance-none rounded-2xl bg-white dark:bg-[#101828] text-gray-700 dark:text-slate-200 [color-scheme:light] dark:[color-scheme:dark] pl-12 pr-10 text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
            >
              <option value="all" className="bg-white text-gray-700 dark:bg-[#101828] dark:text-slate-200">All Statuses</option>
              <option value="Open" className="bg-white text-gray-700 dark:bg-[#101828] dark:text-slate-200">Open</option>
              <option value="InProgress" className="bg-white text-gray-700 dark:bg-[#101828] dark:text-slate-200">In Progress</option>
              <option value="Review" className="bg-white text-gray-700 dark:bg-[#101828] dark:text-slate-200">Review</option>
              <option value="Completed" className="bg-white text-gray-700 dark:bg-[#101828] dark:text-slate-200">Resolved</option>
            </select>
            <ChevronDown className="absolute right-4 w-4 h-4 pointer-events-none" />
          </div>
        </div>

        {/* NOTE */}
        <div className="w-full min-h-[34px] mt-6 rounded-[14px] border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-500/10 px-3 flex items-center gap-2 animate-fadeIn">
          <div className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-500/20 flex items-center justify-center">
            <Zap className="w-3 h-3 text-blue-600 dark:text-blue-400 fill-blue-600 dark:fill-blue-400" />
          </div>
          <p className="text-[13px] font-medium text-blue-600 dark:text-blue-400">Drag & drop ticket cards between columns to instantly update their status.</p>
        </div>

        {/* BOARD */}
        {hasTasks ? (
          <div className="w-full mt-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
            {/* OPEN Column */}
            <div className="rounded-[22px] border border-dashed border-gray-200 dark:border-slate-700 bg-transparent dark:bg-[#020817] p-3 transition-colors duration-300">
              <div className="flex items-center justify-between border-b border-gray-200 dark:border-slate-700 pb-3">
                <div className="flex items-center gap-2">
                  <CircleDot className="w-4 h-4 text-blue-500 fill-blue-500" />
                  <h2 className="text-blue-500 font-bold text-lg">Open</h2>
                </div>
                <div className="w-7 h-7 rounded-full bg-blue-500 text-white flex items-center justify-center text-sm font-bold">
                  {openTasks.length}
                </div>
              </div>
              <Droppable droppableId="Pending">
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={`mt-4 flex flex-col gap-4 min-h-[200px] rounded-xl transition-colors duration-200 ${
                      snapshot.isDraggingOver ? "bg-blue-50/60 dark:bg-blue-500/5" : ""
                    }`}
                  >
                    {openTasks.map((task, index) => (
                      <Draggable key={task.id} draggableId={String(task.id)} index={index} isDragDisabled={isSavingStatus}>
                        {(provided, snapshot) => {
                          const card = (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              style={provided.draggableProps.style}
                            >
                              <TicketCard task={task} index={index} isDragging={snapshot.isDragging} navigate={navigate} />
                            </div>
                          );
                          return snapshot.isDragging ? createPortal(card, document.body) : card;
                        }}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </div>

            {/* IN PROGRESS Column */}
            <div className="rounded-[22px] border border-dashed border-gray-200 dark:border-slate-700 bg-transparent dark:bg-[#020817] p-3 transition-colors duration-300">
              <div className="flex items-center justify-between border-b border-gray-200 dark:border-slate-700 pb-3">
                <div className="flex items-center gap-2">
                  <CircleDot className="w-4 h-4 text-orange-500 fill-orange-500" />
                  <h2 className="text-orange-500 font-bold text-lg">In Progress</h2>
                </div>
                <div className="w-7 h-7 rounded-full bg-orange-500 text-white flex items-center justify-center text-sm font-bold">
                  {progressTasks.length}
                </div>
              </div>
              <Droppable droppableId="InProgress">
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={`mt-4 flex flex-col gap-4 min-h-[200px] rounded-xl transition-colors duration-200 ${
                      snapshot.isDraggingOver ? "bg-orange-50/60 dark:bg-orange-500/5" : ""
                    }`}
                  >
                    {progressTasks.map((task, index) => (
                      <Draggable key={task.id} draggableId={String(task.id)} index={index} isDragDisabled={isSavingStatus}>
                        {(provided, snapshot) => {
                          const card = (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              style={provided.draggableProps.style}
                            >
                              <TicketCard task={task} index={index} isDragging={snapshot.isDragging} navigate={navigate} />
                            </div>
                          );
                          return snapshot.isDragging ? createPortal(card, document.body) : card;
                        }}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </div>

            {/* REVIEW Column */}
            <div className="rounded-[22px] border border-dashed border-gray-200 dark:border-slate-700 bg-transparent dark:bg-[#020817] p-3 transition-colors duration-300">
              <div className="flex items-center justify-between border-b border-gray-200 dark:border-slate-700 pb-3">
                <div className="flex items-center gap-2">
                  <CircleDot className="w-4 h-4 text-purple-500 fill-purple-500" />
                  <h2 className="text-purple-500 font-bold text-lg">Review</h2>
                </div>
                <div className="w-7 h-7 rounded-full bg-purple-500 text-white flex items-center justify-center text-sm font-bold">
                  {reviewTasks.length}
                </div>
              </div>
              <Droppable droppableId="Review">
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={`mt-4 flex flex-col gap-4 min-h-[200px] rounded-xl transition-colors duration-200 ${
                      snapshot.isDraggingOver ? "bg-purple-50/60 dark:bg-purple-500/5" : ""
                    }`}
                  >
                    {reviewTasks.map((task, index) => (
                      <Draggable key={task.id} draggableId={String(task.id)} index={index} isDragDisabled={isSavingStatus}>
                        {(provided, snapshot) => {
                          const card = (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              style={provided.draggableProps.style}
                            >
                              <TicketCard task={task} index={index} isDragging={snapshot.isDragging} navigate={navigate} />
                            </div>
                          );
                          return snapshot.isDragging ? createPortal(card, document.body) : card;
                        }}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </div>

            {/* RESOLVED Column */}
            <div className="rounded-[22px] border border-dashed border-gray-200 dark:border-slate-700 bg-transparent dark:bg-[#020817] p-3 transition-colors duration-300">
              <div className="flex items-center justify-between border-b border-gray-200 dark:border-slate-700 pb-3">
                <div className="flex items-center gap-2">
                  <CircleDot className="w-4 h-4 text-green-500 fill-green-500" />
                  <h2 className="text-green-500 font-bold text-lg">Resolved</h2>
                </div>
                <div className="w-7 h-7 rounded-full bg-green-500 text-white flex items-center justify-center text-sm font-bold">
                  {resolvedTasks.length}
                </div>
              </div>
              <Droppable droppableId="Completed">
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={`mt-4 flex flex-col gap-4 min-h-[200px] rounded-xl transition-colors duration-200 ${
                      snapshot.isDraggingOver ? "bg-green-50/60 dark:bg-green-500/5" : ""
                    }`}
                  >
                    {resolvedTasks.map((task, index) => (
                      <Draggable key={task.id} draggableId={String(task.id)} index={index} isDragDisabled={isSavingStatus}>
                        {(provided, snapshot) => {
                          const card = (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              style={provided.draggableProps.style}
                            >
                              <TicketCard task={task} index={index} isDragging={snapshot.isDragging} navigate={navigate} />
                            </div>
                          );
                          return snapshot.isDragging ? createPortal(card, document.body) : card;
                        }}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </div>
          </div>
        ) : (
          <div className="w-full min-h-[284px] mt-10 flex flex-col items-center justify-center animate-fadeIn">
            <div className="w-24 h-24 rounded-full bg-blue-100 dark:bg-blue-500/10 flex items-center justify-center">
              <UserRoundCheck className="w-12 h-12 text-blue-500 dark:text-blue-400" />
            </div>
            <h2 className="text-[34px] font-bold text-[#0F172A] dark:text-white mt-6">No tickets found</h2>
            <p className="text-center text-[#64748B] dark:text-slate-400 text-[15px] mt-3 leading-7 max-w-[540px]">
              {searchQuery || statusFilter !== "all" ? "No tickets match your filters." : "No tickets are assigned to you yet."}
            </p>
          </div>
        )}

        {/* TAKE TASK MODAL */}
        {showTakeTaskModal && (
          <TakeTaskPopup
            onClose={() => setShowTakeTaskModal(false)}
            onConfirm={() => setShowTakeTaskModal(false)}
          />
        )}
      </div>
    </DragDropContext>
  );
}
