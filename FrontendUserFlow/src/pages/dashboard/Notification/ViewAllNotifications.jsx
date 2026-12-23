import { useEffect, useRef } from "react";
import {
  ArrowLeft,
  CheckCheck,
  ListX,
  SlidersHorizontal,
  Mail,
  Trash2,
} from "lucide-react";

export default function ViewAllNotifications({
  filteredNotifications,
  handleMarkAllAsRead,
  handleOpenConfirm,
  openSort,
  setOpenSort,
  sortOptions,
  setSelectedSort,
  handleSingleRead,
  handleMarkAsUnread,
  setIsViewAll,
}) {
  const sortDropdownRef = useRef(null);

  useEffect(() => {
    if (!openSort) return;

    const handleOutsidePointerDown = (event) => {
      if (!sortDropdownRef.current?.contains(event.target)) {
        setOpenSort(false);
      }
    };

    document.addEventListener("pointerdown", handleOutsidePointerDown);
    return () => document.removeEventListener("pointerdown", handleOutsidePointerDown);
  }, [openSort, setOpenSort]);

  return (
    <div className="bg-white dark:bg-[#111827] rounded-[30px] shadow-sm border border-gray-100 dark:border-slate-700 min-h-[88vh] p-3 sm:p-6">
      {/* TOP */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsViewAll(false)}
            className="w-11 h-11 rounded-2xl text-[#475569] dark:text-white border border-gray-200 dark:border-slate-700 flex items-center justify-center hover:bg-gray-50 dark:hover:bg-slate-800"
          >
            <ArrowLeft size={20} />
          </button>
          <div>
            <h1 className="text-[22px] sm:text-[30px] font-bold text-[#111827] dark:text-white">
              All Notifications
            </h1>
            <p className="text-sm text-[#6B7280] dark:text-slate-300 mt-1">
              Here we find all notifications
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleMarkAllAsRead}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#4F46E5] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#4338CA]"
          >
            <CheckCheck size={14} />
            Mark all as read
          </button>
          <button
            onClick={() => handleOpenConfirm("clear")}
            className="text-sm text-[#111827] dark:text-white flex items-center gap-2 hover:text-red-500 dark:hover:text-red-400"
          >
            <ListX size={18} />
            Clear All
          </button>
          <div ref={sortDropdownRef} className="relative">
            <button
              onClick={() => setOpenSort(!openSort)}
              className="text-sm text-[#111827] dark:text-white flex items-center gap-2 hover:text-blue-600 dark:hover:text-blue-400"
            >
              <SlidersHorizontal size={18} />
              Sort By
            </button>
            {openSort && (
              <div className="absolute right-0 mt-2 w-36 bg-white dark:bg-[#111827] rounded-2xl shadow-lg border border-gray-100 dark:border-slate-700 z-20 overflow-hidden">
                {sortOptions.map((opt) => (
                  <button
                    key={opt}
                    onClick={() => {
                      setSelectedSort(opt);
                      setOpenSort(false);
                    }}
                    className="w-full text-left px-4 py-3 hover:bg-gray-50 dark:hover:bg-slate-800 text-sm dark:text-slate-300"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* FULL LIST */}
      <div className="rounded-[24px] border border-gray-100 dark:border-slate-700 overflow-hidden">
        {filteredNotifications.length > 0 ? (
          filteredNotifications.map((item) => (
            <div
              key={item.id}
              className="flex flex-col items-start justify-between gap-3 px-4 py-4 sm:flex-row sm:items-center sm:px-5 sm:py-5 border-b border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-800"
            >
              <div>
                <h3 className="font-semibold text-[#111827] dark:text-white">
                  {item.title}
                </h3>
                <p className="text-sm text-[#6B7280] dark:text-slate-400 mt-1">
                  {item.message}
                </p>
                <p className="text-xs text-gray-400 mt-1">
                  {item.time_ago}
                </p>
              </div>

              {/* ✅ FIXED BUTTONS */}
              <div className="flex w-full items-center justify-end gap-5 text-sm sm:w-auto">
                {item.is_read ? (
                  <button
                    onClick={() => handleMarkAsUnread(item.id)}
                    className="text-xs text-[#111827] dark:text-white hover:text-blue-600 flex items-center gap-1"
                  >
                    <Mail size={14} />
                    Mark as Unread
                  </button>
                ) : (
                  <button
                    onClick={() => handleSingleRead(item.id)}
                    className="text-xs text-[#111827] dark:text-white hover:text-blue-600 flex items-center gap-1"
                  >
                    <Mail size={14} />
                    Mark as Read
                  </button>
                )}
                <button
                  onClick={() => handleOpenConfirm("delete", item.id)}
                  className="text-red-500 hover:text-red-600"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))
        ) : (
          <div className="py-20 text-center text-gray-400">
            No notifications found
          </div>
        )}
      </div>
    </div>
  );
}
